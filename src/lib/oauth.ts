import { createHash, randomBytes, timingSafeEqual } from "crypto";
import { db } from "@/lib/db";
import { getAppUrl } from "@/lib/app-url";
import { generateApiKey, hashApiKey } from "@/lib/api/keys";
import { API_SCOPES, FULL_ACCESS, normalizeScopes } from "@/lib/api/scopes";

/**
 * OAuth 2.1 for the MCP server (Premium), so that liens.app can be added as a
 * connector in claude.ai, ChatGPT and other MCP clients without copying a key.
 *
 * Follows the MCP authorization spec: protected resource metadata (RFC 9728),
 * authorization server metadata (RFC 8414), dynamic client registration
 * (RFC 7591), authorization code + PKCE S256 only, refresh token rotation.
 *
 * An approved connection is stored as an ApiKey row (with oauthClientId), so
 * the API/MCP authentication, the rights and the revocation in Settings → API
 * are the same as for a personal key.
 */

/** Access token lifetime. */
export const ACCESS_TOKEN_TTL_S = 3600;
/** A connection unused for this long must be approved again. */
const REFRESH_TTL_MS = 90 * 24 * 3600 * 1000;
const CODE_TTL_MS = 10 * 60 * 1000;
const REFRESH_PREFIX = "lkr_";

export const OAUTH_SCOPES = ["read", ...API_SCOPES] as const;

export function issuer(): string {
  return getAppUrl();
}

export function mcpResource(): string {
  return `${issuer()}/api/mcp`;
}

export function protectedResourceMetadataUrl(): string {
  return `${issuer()}/.well-known/oauth-protected-resource`;
}

export function protectedResourceMetadata() {
  return {
    resource: mcpResource(),
    authorization_servers: [issuer()],
    scopes_supported: OAUTH_SCOPES,
    bearer_methods_supported: ["header"],
    resource_name: "liens.app",
    resource_documentation: `${issuer()}/docs/api`,
  };
}

export function authorizationServerMetadata() {
  const base = issuer();
  return {
    issuer: base,
    authorization_endpoint: `${base}/oauth/authorize`,
    token_endpoint: `${base}/api/oauth/token`,
    registration_endpoint: `${base}/api/oauth/register`,
    revocation_endpoint: `${base}/api/oauth/revoke`,
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none", "client_secret_post", "client_secret_basic"],
    revocation_endpoint_auth_methods_supported: ["none", "client_secret_post", "client_secret_basic"],
    scopes_supported: OAUTH_SCOPES,
    service_documentation: `${base}/docs/api`,
  };
}

export class OAuthError extends Error {
  constructor(public code: string, message: string, public status = 400) {
    super(message);
  }
}

const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** https anywhere; plain http only back to the user's own machine (desktop clients). */
export function isAllowedRedirectUri(uri: string): boolean {
  try {
    const u = new URL(uri);
    if (u.hash) return false;
    if (u.protocol === "https:") return true;
    return u.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
  } catch {
    return false;
  }
}

// ─── Dynamic client registration ─────────────────────────────────────────────

export async function registerClient(body: unknown) {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const uris = Array.isArray(b.redirect_uris) ? b.redirect_uris.filter((u): u is string => typeof u === "string") : [];
  if (uris.length === 0 || uris.length > 10 || !uris.every(isAllowedRedirectUri)) {
    throw new OAuthError("invalid_redirect_uri", "redirect_uris must be https URLs (or http on localhost)");
  }
  const name = (typeof b.client_name === "string" && b.client_name.trim() ? b.client_name.trim() : "Application").slice(0, 80);
  const method = typeof b.token_endpoint_auth_method === "string" ? b.token_endpoint_auth_method : "none";
  if (!["none", "client_secret_post", "client_secret_basic"].includes(method)) {
    throw new OAuthError("invalid_client_metadata", "Unsupported token_endpoint_auth_method");
  }
  const secret = method === "none" ? null : "lks_" + randomBytes(32).toString("base64url");
  const client = await db.oAuthClient.create({
    data: { name, redirectUris: uris, secretHash: secret ? sha256(secret) : null },
  });
  return {
    client_id: client.id,
    ...(secret ? { client_secret: secret, client_secret_expires_at: 0 } : {}),
    client_id_issued_at: Math.floor(client.createdAt.getTime() / 1000),
    client_name: name,
    redirect_uris: uris,
    grant_types: ["authorization_code", "refresh_token"],
    response_types: ["code"],
    token_endpoint_auth_method: method,
  };
}

export async function findClient(clientId: string | null | undefined) {
  if (!clientId || clientId.length > 64) return null;
  return db.oAuthClient.findUnique({ where: { id: clientId } });
}

/** Checks the client's secret when it has one (public clients rely on PKCE). */
async function authenticateClient(clientId: string | null, secret: string | null) {
  const client = await findClient(clientId);
  if (!client) throw new OAuthError("invalid_client", "Unknown client", 401);
  if (client.secretHash && (!secret || !safeEqual(sha256(secret), client.secretHash))) {
    throw new OAuthError("invalid_client", "Invalid client credentials", 401);
  }
  return client;
}

/** Client credentials from the Authorization: Basic header or the body. */
export function clientCredentials(headers: Headers, params: URLSearchParams): { clientId: string | null; secret: string | null } {
  const auth = headers.get("authorization");
  if (auth?.toLowerCase().startsWith("basic ")) {
    try {
      const [id, secret] = Buffer.from(auth.slice(6), "base64").toString().split(":");
      return { clientId: decodeURIComponent(id ?? ""), secret: decodeURIComponent(secret ?? "") };
    } catch {}
  }
  return { clientId: params.get("client_id"), secret: params.get("client_secret") };
}

// ─── Scopes ──────────────────────────────────────────────────────────────────

/** Rights pre-ticked on the consent screen from the `scope` parameter (all when absent). */
export function requestedScopes(scope: string | null | undefined): string[] {
  const asked = (scope ?? "").split(/\s+/).filter(Boolean);
  if (asked.length === 0) return [...API_SCOPES];
  return API_SCOPES.filter((s) => asked.includes(s));
}

function scopeString(scopes: string[]): string {
  return ["read", ...(scopes.includes(FULL_ACCESS) ? API_SCOPES : scopes)].join(" ");
}

// ─── Authorization code ──────────────────────────────────────────────────────

export async function createAuthorizationCode(input: {
  clientId: string;
  userId: string;
  redirectUri: string;
  codeChallenge: string;
  scopes: string[];
}): Promise<string> {
  const code = randomBytes(32).toString("base64url");
  await db.oAuthCode.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  await db.oAuthCode.create({
    data: {
      codeHash: sha256(code),
      clientId: input.clientId,
      userId: input.userId,
      redirectUri: input.redirectUri,
      codeChallenge: input.codeChallenge,
      scopes: normalizeScopes(input.scopes),
      expiresAt: new Date(Date.now() + CODE_TTL_MS),
    },
  });
  return code;
}

function tokenResponse(accessToken: string, refreshToken: string, scopes: string[]) {
  return {
    access_token: accessToken,
    token_type: "Bearer",
    expires_in: ACCESS_TOKEN_TTL_S,
    refresh_token: refreshToken,
    scope: scopeString(scopes),
  };
}

function newRefreshToken() {
  const token = REFRESH_PREFIX + randomBytes(32).toString("base64url");
  return { token, hash: sha256(token) };
}

export async function exchangeCode(headers: Headers, params: URLSearchParams) {
  const { clientId, secret } = clientCredentials(headers, params);
  const client = await authenticateClient(clientId, secret);
  const code = params.get("code");
  const verifier = params.get("code_verifier");
  if (!code || !verifier) throw new OAuthError("invalid_request", "code and code_verifier are required");

  // Single use: deleted whatever happens next.
  const row = await db.oAuthCode.findUnique({ where: { codeHash: sha256(code) } });
  if (row) await db.oAuthCode.delete({ where: { id: row.id } }).catch(() => {});
  if (!row || row.clientId !== client.id || row.expiresAt < new Date()) {
    throw new OAuthError("invalid_grant", "Invalid or expired authorization code");
  }
  // Required (RFC 6749 §4.1.3): /oauth/authorize always takes a redirect_uri,
  // so the token request must repeat it, byte for byte.
  const redirectUri = params.get("redirect_uri");
  if (!redirectUri) throw new OAuthError("invalid_request", "redirect_uri is required");
  if (redirectUri !== row.redirectUri) {
    throw new OAuthError("invalid_grant", "redirect_uri does not match");
  }
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  if (!safeEqual(challenge, row.codeChallenge)) throw new OAuthError("invalid_grant", "PKCE verification failed");

  const user = await db.user.findUnique({ where: { id: row.userId }, select: { isActive: true } });
  if (!user?.isActive) throw new OAuthError("invalid_grant", "Account unavailable");

  // One connection per app and account: approving again replaces the previous one.
  await db.apiKey.deleteMany({ where: { userId: row.userId, oauthClientId: client.id } });
  const access = generateApiKey();
  const refresh = newRefreshToken();
  await db.apiKey.create({
    data: {
      userId: row.userId,
      name: client.name,
      keyHash: access.hash,
      prefix: access.prefix,
      scopes: row.scopes,
      oauthClientId: client.id,
      expiresAt: new Date(Date.now() + ACCESS_TOKEN_TTL_S * 1000),
      refreshHash: refresh.hash,
    },
  });
  return tokenResponse(access.key, refresh.token, row.scopes);
}

export async function refreshAccessToken(headers: Headers, params: URLSearchParams) {
  const { clientId, secret } = clientCredentials(headers, params);
  const client = await authenticateClient(clientId, secret);
  const token = params.get("refresh_token");
  if (!token?.startsWith(REFRESH_PREFIX)) throw new OAuthError("invalid_grant", "Invalid refresh token");
  const row = await db.apiKey.findFirst({ where: { refreshHash: sha256(token), oauthClientId: client.id } });
  if (!row || !row.expiresAt || row.expiresAt.getTime() + REFRESH_TTL_MS < Date.now()) {
    throw new OAuthError("invalid_grant", "Invalid or expired refresh token");
  }
  // Rotation: the old access and refresh tokens stop working.
  const access = generateApiKey();
  const refresh = newRefreshToken();
  await db.apiKey.update({
    where: { id: row.id },
    data: {
      keyHash: access.hash,
      prefix: access.prefix,
      refreshHash: refresh.hash,
      expiresAt: new Date(Date.now() + ACCESS_TOKEN_TTL_S * 1000),
    },
  });
  return tokenResponse(access.key, refresh.token, row.scopes);
}

/** RFC 7009: always succeeds, even for an unknown token. */
export async function revokeToken(headers: Headers, params: URLSearchParams): Promise<void> {
  const { clientId, secret } = clientCredentials(headers, params);
  const client = await authenticateClient(clientId, secret);
  const token = params.get("token");
  if (!token) return;
  const where = token.startsWith(REFRESH_PREFIX) ? { refreshHash: sha256(token) } : { keyHash: hashApiKey(token) };
  await db.apiKey.deleteMany({ where: { ...where, oauthClientId: client.id } });
}

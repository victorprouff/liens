import { NextResponse } from "next/server";
import { apiKeyFromHeaders, findApiKeyOwner, type ApiKeyOwner } from "@/lib/api/keys";
import { ApiError, type ApiActor } from "@/lib/api/blocks";
import { getPremiumStatus } from "@/lib/premium";
import { clientIpKey, rateLimit } from "@/lib/rate-limit";
import { protectedResourceMetadataUrl } from "@/lib/oauth";

/** Requests per minute and per key (API and MCP together). */
export const API_RATE_LIMIT = 120;

export type ApiAuth = ApiActor & { owner: ApiKeyOwner };

/**
 * Authenticates a request made with a personal API key.
 * Returns the actor, or the error response to send back.
 */
export async function authenticateApiRequest(req: Request): Promise<ApiAuth | NextResponse> {
  const key = apiKeyFromHeaders(req.headers);
  if (!key) {
    return unauthorized("Missing API key. Send it as: Authorization: Bearer lk_…");
  }
  // Against key guessing: few unknown-key attempts per IP.
  const owner = await findApiKeyOwner(key);
  if (!owner) {
    const ip = rateLimit(`api-badkey:${clientIpKey(req.headers)}`, 20, 60_000);
    return ip.allowed ? unauthorized("Invalid, expired or revoked API key") : apiError(429, "Too many requests");
  }
  const limit = rateLimit(`api:${owner.keyId}`, API_RATE_LIMIT, 60_000);
  if (!limit.allowed) {
    const res = apiError(429, `Rate limit reached (${API_RATE_LIMIT} requests per minute)`);
    res.headers.set("Retry-After", String(Math.max(1, Math.ceil((limit.resetAt - Date.now()) / 1000))));
    return res;
  }
  if (!(await getPremiumStatus(owner.userId))) {
    return apiError(403, "The API is a Premium feature: https://liens.app/premium");
  }
  return { userId: owner.userId, keyName: owner.keyName, scopes: owner.scopes, owner };
}

/** 401 that points OAuth clients (claude.ai, ChatGPT…) to the sign-in flow. */
function unauthorized(message: string): NextResponse {
  const res = apiError(401, message);
  res.headers.set("WWW-Authenticate", `Bearer resource_metadata="${protectedResourceMetadataUrl()}"`);
  return res;
}

export function apiError(status: number, message: string): NextResponse {
  return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}

export function apiJson(data: unknown, status = 200): NextResponse {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

/** Reads a JSON body (an empty body counts as {}). */
export async function readJson(req: Request): Promise<unknown> {
  const text = await req.text();
  if (!text.trim()) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError(400, "The body must be valid JSON");
  }
}

/** Runs an API handler: authentication, then errors turned into JSON responses. */
export async function withApi(req: Request, handler: (actor: ApiAuth) => Promise<NextResponse>): Promise<NextResponse> {
  const actor = await authenticateApiRequest(req);
  if (actor instanceof NextResponse) return actor;
  try {
    return await handler(actor);
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.status, err.message);
    console.error("[api]", err);
    return apiError(500, "Internal error");
  }
}

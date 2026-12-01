import { exchangeCode, refreshAccessToken, OAuthError } from "@/lib/oauth";
import { oauthErrorResponse, oauthJson, preflight, readParams } from "@/lib/oauth-http";
import { clientIpKey, rateLimit } from "@/lib/rate-limit";

/** Token endpoint: authorization_code (with PKCE) and refresh_token grants. */
export async function POST(req: Request) {
  try {
    if (!rateLimit(`oauth-token:${clientIpKey(req.headers)}`, 60, 60_000).allowed) {
      throw new OAuthError("too_many_requests", "Too many requests", 429);
    }
    const params = await readParams(req);
    const grant = params.get("grant_type");
    if (grant === "authorization_code") return oauthJson(await exchangeCode(req.headers, params));
    if (grant === "refresh_token") return oauthJson(await refreshAccessToken(req.headers, params));
    throw new OAuthError("unsupported_grant_type", "Use authorization_code or refresh_token");
  } catch (err) {
    return oauthErrorResponse(err);
  }
}

export const OPTIONS = preflight;

import { registerClient, OAuthError } from "@/lib/oauth";
import { oauthErrorResponse, oauthJson, preflight } from "@/lib/oauth-http";
import { clientIpKey, rateLimit } from "@/lib/rate-limit";

/** RFC 7591 — dynamic client registration (open, rate limited per IP). */
export async function POST(req: Request) {
  try {
    if (!rateLimit(`oauth-register:${clientIpKey(req.headers)}`, 10, 3600_000).allowed) {
      throw new OAuthError("too_many_requests", "Too many registrations", 429);
    }
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      throw new OAuthError("invalid_client_metadata", "Body must be JSON");
    }
    return oauthJson(await registerClient(body), 201);
  } catch (err) {
    return oauthErrorResponse(err);
  }
}

export const OPTIONS = preflight;

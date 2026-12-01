import { authorizationServerMetadata } from "@/lib/oauth";
import { oauthJson, preflight } from "@/lib/oauth-http";

/** RFC 8414 — authorization server metadata. */
export function GET() {
  return oauthJson(authorizationServerMetadata());
}

export const OPTIONS = preflight;

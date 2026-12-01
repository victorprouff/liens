import { protectedResourceMetadata } from "@/lib/oauth";
import { oauthJson, preflight } from "@/lib/oauth-http";

/** RFC 9728 — answers at the root and at /.well-known/oauth-protected-resource/api/mcp. */
export function GET() {
  return oauthJson(protectedResourceMetadata());
}

export const OPTIONS = preflight;

import { NextResponse } from "next/server";
import { OAuthError } from "@/lib/oauth";

/**
 * OAuth endpoints are called by servers (claude.ai, ChatGPT) and sometimes by
 * browser-based MCP clients: open CORS, no cookies involved.
 */
export const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type, MCP-Protocol-Version",
  "Cache-Control": "no-store",
};

export function oauthJson(data: unknown, status = 200): NextResponse {
  return NextResponse.json(data, { status, headers: CORS_HEADERS });
}

export function oauthErrorResponse(err: unknown): NextResponse {
  if (err instanceof OAuthError) {
    return oauthJson({ error: err.code, error_description: err.message }, err.status);
  }
  console.error("[oauth]", err);
  return oauthJson({ error: "server_error" }, 500);
}

export function preflight(): NextResponse {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

/** Form-encoded (the OAuth standard) or JSON body, as URLSearchParams. */
export async function readParams(req: Request): Promise<URLSearchParams> {
  const type = req.headers.get("content-type") ?? "";
  const text = await req.text();
  if (type.includes("application/json")) {
    try {
      const obj = JSON.parse(text) as Record<string, unknown>;
      return new URLSearchParams(Object.entries(obj).map(([k, v]) => [k, String(v)]));
    } catch {
      throw new OAuthError("invalid_request", "Invalid JSON body");
    }
  }
  return new URLSearchParams(text);
}

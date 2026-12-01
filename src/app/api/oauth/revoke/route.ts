import { NextResponse } from "next/server";
import { revokeToken } from "@/lib/oauth";
import { CORS_HEADERS, oauthErrorResponse, preflight, readParams } from "@/lib/oauth-http";

/** RFC 7009 — token revocation. */
export async function POST(req: Request) {
  try {
    await revokeToken(req.headers, await readParams(req));
    return new NextResponse(null, { status: 200, headers: CORS_HEADERS });
  } catch (err) {
    return oauthErrorResponse(err);
  }
}

export const OPTIONS = preflight;

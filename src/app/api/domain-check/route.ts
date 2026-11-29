import { NextResponse } from "next/server";
import { headers } from "next/headers";

export const dynamic = "force-dynamic";

/**
 * Answers on any host that reaches the app. The custom domain verification
 * calls https://<domain>/api/domain-check to confirm the domain is routed
 * here with a valid certificate.
 */
export async function GET() {
  const host = (await headers()).get("host")?.split(":")[0].toLowerCase() ?? null;
  return NextResponse.json({ service: "liens.app", host }, { headers: { "Cache-Control": "no-store" } });
}

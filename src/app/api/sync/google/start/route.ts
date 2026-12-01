import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getPremiumStatus } from "@/lib/premium";
import { getAppUrl } from "@/lib/app-url";
import { googleAuthUrl, googleConfig } from "@/lib/sync/google";
import { signState } from "@/lib/sync/crypto";

/** "Connect my Google listing": sends the owner to Google's consent page. */
export async function GET(req: Request) {
  const appUrl = getAppUrl();
  const back = (status: string) => NextResponse.redirect(new URL(`/dashboard/links?sync=${status}`, appUrl));
  const session = await auth();
  if (!session) return NextResponse.redirect(new URL("/login", appUrl));

  const linkId = new URL(req.url).searchParams.get("linkId") ?? "";
  const link = await db.link.findUnique({ where: { id: linkId }, select: { userId: true, type: true } });
  if (!link || link.userId !== session.user.id || link.type !== "hours") return back("error");
  if (!(await getPremiumStatus(session.user.id))) return NextResponse.redirect(new URL("/premium", appUrl));

  const cfg = googleConfig(appUrl);
  if (!cfg) return back("error");
  return NextResponse.redirect(googleAuthUrl(cfg, signState(session.user.id, linkId)));
}

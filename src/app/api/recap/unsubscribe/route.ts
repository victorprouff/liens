import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyUnsubscribe } from "@/lib/monthly-recap";

/**
 * One-click unsubscribe from the monthly recap (link in the email footer,
 * and RFC 8058 List-Unsubscribe-Post from mail clients). The link is signed,
 * so nobody can unsubscribe someone else.
 */
async function unsubscribe(req: Request) {
  const url = new URL(req.url);
  const userId = url.searchParams.get("u") ?? "";
  const signature = url.searchParams.get("s") ?? "";
  if (!userId || !verifyUnsubscribe(userId, signature)) {
    return new NextResponse("Lien invalide.", { status: 400, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  await db.user.updateMany({ where: { id: userId }, data: { monthlyRecap: false } });
  return userId;
}

export async function GET(req: Request) {
  const res = await unsubscribe(req);
  if (res instanceof NextResponse) return res;
  return NextResponse.redirect(new URL("/dashboard/settings?recap=off", req.url));
}

export async function POST(req: Request) {
  const res = await unsubscribe(req);
  if (res instanceof NextResponse) return res;
  return new NextResponse(null, { status: 204 });
}

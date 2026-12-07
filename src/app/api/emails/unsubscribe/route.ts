import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyProductUnsubscribe } from "@/lib/feedback-email";
import { emailTranslator } from "@/lib/email-i18n";

/**
 * One-click opt-out from non-essential emails such as the one-off
 * "what did you miss?" message (link in the email, and RFC 8058
 * List-Unsubscribe-Post from mail clients). Signed, so nobody can opt
 * someone else out. Works without being signed in.
 */
async function unsubscribe(req: Request): Promise<{ ok: false; res: NextResponse } | { ok: true; language: string | null }> {
  const url = new URL(req.url);
  const userId = url.searchParams.get("u") ?? "";
  const signature = url.searchParams.get("s") ?? "";
  if (!userId || !verifyProductUnsubscribe(userId, signature)) {
    return { ok: false, res: new NextResponse("Lien invalide.", { status: 400, headers: { "Content-Type": "text/plain; charset=utf-8" } }) };
  }
  const user = await db.user.findUnique({ where: { id: userId }, select: { language: true } });
  await db.user.updateMany({ where: { id: userId }, data: { noProductEmails: true } });
  return { ok: true, language: user?.language ?? null };
}

export async function GET(req: Request) {
  const r = await unsubscribe(req);
  if (!r.ok) return r.res;
  const { t } = await emailTranslator(r.language, "feedbackEmail");
  return new NextResponse(t("unsubscribed"), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}

export async function POST(req: Request) {
  const r = await unsubscribe(req);
  if (!r.ok) return r.res;
  return new NextResponse(null, { status: 204 });
}

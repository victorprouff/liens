import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getOnboardingSteps } from "@/lib/onboarding";

/** Current "Get started" steps, refreshed by the checklist when the user changes tab. */
export async function GET() {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ steps: await getOnboardingSteps(session.user.id) }, { headers: { "Cache-Control": "no-store" } });
}

import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { needsGuidedStart } from "@/lib/guided-start-status";

export default async function DashboardPage() {
  const session = await auth();
  if (!session) redirect("/login");
  redirect((await needsGuidedStart(session.user.id)) ? "/dashboard/start" : "/dashboard/links");
}

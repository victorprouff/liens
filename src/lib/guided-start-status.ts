import { db } from "@/lib/db";
import { isExampleBlock } from "@/lib/example-blocks";

/** True when the page has at least one block that isn't an untouched example. */
export async function hasOwnBlocks(userId: string): Promise<boolean> {
  const links = await db.link.findMany({
    where: { userId },
    select: { type: true, title: true, url: true, metadata: true, isExample: true },
  });
  return links.some((l) => !isExampleBlock(l));
}

/** Empty page, and the guided start was neither finished nor skipped. */
export async function needsGuidedStart(userId: string): Promise<boolean> {
  const user = await db.user.findUnique({ where: { id: userId }, select: { guidedStartAt: true } });
  return !!user && !user.guidedStartAt && !(await hasOwnBlocks(userId));
}

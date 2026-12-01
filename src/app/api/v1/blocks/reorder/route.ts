import { apiJson, readJson, withApi } from "@/lib/api/http";
import { reorderBlocks } from "@/lib/api/blocks";

/** POST /api/v1/blocks/reorder — { ids: [...] } lists every block in the new order. */
export async function POST(req: Request) {
  return withApi(req, async (actor) => apiJson({ blocks: await reorderBlocks(actor, await readJson(req)) }));
}

import { apiJson, readJson, withApi } from "@/lib/api/http";
import { createBlock, listBlocks } from "@/lib/api/blocks";

/** GET /api/v1/blocks[?type=hours] — the page's blocks, in display order. */
export async function GET(req: Request) {
  const type = new URL(req.url).searchParams.get("type");
  return withApi(req, async (actor) => apiJson({ blocks: await listBlocks(actor, type) }));
}

/** POST /api/v1/blocks — add a block at the end of the page. */
export async function POST(req: Request) {
  return withApi(req, async (actor) => apiJson(await createBlock(actor, await readJson(req)), 201));
}

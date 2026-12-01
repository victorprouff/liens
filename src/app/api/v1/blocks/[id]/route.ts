import { NextResponse } from "next/server";
import { apiJson, readJson, withApi } from "@/lib/api/http";
import { deleteBlock, getBlock, updateBlock } from "@/lib/api/blocks";

type Ctx = { params: Promise<{ id: string }> };

/** GET /api/v1/blocks/:id */
export async function GET(req: Request, { params }: Ctx) {
  const { id } = await params;
  return withApi(req, async (actor) => apiJson(await getBlock(actor, id)));
}

/** PATCH /api/v1/blocks/:id — `data` is merged into the block's current data. */
export async function PATCH(req: Request, { params }: Ctx) {
  const { id } = await params;
  return withApi(req, async (actor) => apiJson(await updateBlock(actor, id, await readJson(req))));
}

/** DELETE /api/v1/blocks/:id */
export async function DELETE(req: Request, { params }: Ctx) {
  const { id } = await params;
  return withApi(req, async (actor) => {
    await deleteBlock(actor, id);
    return new NextResponse(null, { status: 204 });
  });
}

import { apiError, apiJson, readJson, withApi } from "@/lib/api/http";
import { addClosure, removeClosures } from "@/lib/api/blocks";

type Ctx = { params: Promise<{ id: string }> };

/** POST /api/v1/blocks/:id/closures — add an exceptional closure to an opening hours block. */
export async function POST(req: Request, { params }: Ctx) {
  const { id } = await params;
  return withApi(req, async (actor) => apiJson(await addClosure(actor, id, await readJson(req)), 201));
}

/** DELETE /api/v1/blocks/:id/closures?from=YYYY-MM-DD — remove the closures starting that day. */
export async function DELETE(req: Request, { params }: Ctx) {
  const { id } = await params;
  const from = new URL(req.url).searchParams.get("from");
  return withApi(req, async (actor) => {
    if (!from) return apiError(422, "The from query parameter is required");
    return apiJson(await removeClosures(actor, id, from));
  });
}

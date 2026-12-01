import { apiError, apiJson, readJson, withApi } from "@/lib/api/http";
import { addEvent, removeEvents } from "@/lib/api/blocks";

type Ctx = { params: Promise<{ id: string }> };

/** POST /api/v1/blocks/:id/events — add one date to an events block. */
export async function POST(req: Request, { params }: Ctx) {
  const { id } = await params;
  return withApi(req, async (actor) => apiJson(await addEvent(actor, id, await readJson(req)), 201));
}

/** DELETE /api/v1/blocks/:id/events?date=YYYY-MM-DD[&title=…] — remove the matching dates. */
export async function DELETE(req: Request, { params }: Ctx) {
  const { id } = await params;
  const sp = new URL(req.url).searchParams;
  const date = sp.get("date");
  return withApi(req, async (actor) => {
    if (!date) return apiError(422, "The date query parameter is required");
    return apiJson(await removeEvents(actor, id, { date, title: sp.get("title") ?? undefined }));
  });
}

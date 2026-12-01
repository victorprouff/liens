import { apiJson, readJson, withApi } from "@/lib/api/http";
import { getProfile, updateProfile } from "@/lib/api/blocks";

/** GET /api/v1/me — the page's profile (name, tagline, bio, public URL). */
export async function GET(req: Request) {
  return withApi(req, async (actor) => apiJson(await getProfile(actor)));
}

/** PATCH /api/v1/me — change displayName, tagline and/or bio. */
export async function PATCH(req: Request) {
  return withApi(req, async (actor) => apiJson(await updateProfile(actor, await readJson(req))));
}

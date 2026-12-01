import { test } from "node:test";
import assert from "node:assert/strict";
import { fetchHelloAssoEvents, parseHelloAssoSlug } from "../helloasso";
import { SyncError } from "../errors";

// Responses shaped after the official reference (FormLightModel / FormPublicModel):
// https://dev.helloasso.com/reference/get_organizations-organizationslug-forms
const config = { clientId: "id", clientSecret: "secret" };
const opts = { timeZone: "Europe/Paris", today: "2026-12-01", config };

function mockFetch(routes: Record<string, (init?: RequestInit) => { status?: number; body: unknown }>) {
  const calls: string[] = [];
  const fetcher = async (url: string, init?: RequestInit) => {
    calls.push(url);
    const key = Object.keys(routes).find((k) => url.includes(k));
    if (!key) return new Response("not found", { status: 404 });
    const { status = 200, body } = routes[key](init);
    return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  };
  return { fetcher, calls };
}

test("parseHelloAssoSlug accepts page links and bare slugs", () => {
  assert.equal(parseHelloAssoSlug("https://www.helloasso.com/associations/les-amis-du-jazz"), "les-amis-du-jazz");
  assert.equal(parseHelloAssoSlug("helloasso.com/associations/Les-Amis-Du-Jazz/evenements/concert-noel"), "les-amis-du-jazz");
  assert.equal(parseHelloAssoSlug("https://www.helloasso-sandbox.com/associations/test-asso/"), "test-asso");
  assert.equal(parseHelloAssoSlug("les-amis-du-jazz"), "les-amis-du-jazz");
  assert.equal(parseHelloAssoSlug("https://example.com/associations/x"), null);
  assert.equal(parseHelloAssoSlug("https://www.helloasso.com/"), null);
  assert.equal(parseHelloAssoSlug(""), null);
});

test("public events become block events, with place from the public detail", async () => {
  const { fetcher, calls } = mockFetch({
    "/oauth2/token": (init) => {
      assert.match(String(init?.body), /grant_type=client_credentials/);
      return { body: { access_token: "tok", token_type: "bearer", expires_in: 1800 } };
    },
    "/forms/Event/concert-noel/public": () => ({
      body: { formSlug: "concert-noel", formType: "Event", title: "Concert de Noël", state: "Public", startDate: "2026-12-12T20:30:00+01:00", url: "https://www.helloasso.com/associations/les-amis-du-jazz/evenements/concert-noel", place: { name: "Salle des fêtes", city: "Lyon" } },
    }),
    "/forms/Event/loto/public": () => ({ status: 500, body: {} }),
    "/forms?": () => ({
      body: {
        data: [
          { formSlug: "loto", formType: "Event", title: "Grand loto", state: "Public", startDate: "2027-01-10T00:00:00+01:00", url: "https://www.helloasso.com/associations/les-amis-du-jazz/evenements/loto" },
          { formSlug: "concert-noel", formType: "Event", title: "Concert de Noël", state: "Public", startDate: "2026-12-12T19:30:00Z", url: "https://www.helloasso.com/associations/les-amis-du-jazz/evenements/concert-noel" },
          { formSlug: "ag-2025", formType: "Event", title: "AG 2025", state: "Public", startDate: "2025-06-01T18:00:00+02:00" },
          { formSlug: "adhesion", formType: "Membership", title: "Adhésion", state: "Public", startDate: null },
        ],
        pagination: { pageSize: 50, totalCount: 4, pageIndex: 1, totalPages: 1, continuationToken: null },
      },
    }),
  });
  const events = await fetchHelloAssoEvents("les-amis-du-jazz", { ...opts, fetcher });
  assert.deepEqual(events, [
    { date: "2026-12-12", time: "20:30", title: "Concert de Noël", place: "Salle des fêtes", url: "https://www.helloasso.com/associations/les-amis-du-jazz/evenements/concert-noel", soldOut: false },
    { date: "2027-01-10", time: "", title: "Grand loto", place: "", url: "https://www.helloasso.com/associations/les-amis-du-jazz/evenements/loto", soldOut: false },
  ]);
  assert.ok(calls.some((c) => c.includes("formTypes=Event") && c.includes("states=Public")));
  assert.ok(calls.every((c) => c.startsWith("https://api.helloasso.com/")));
});

test("sandbox base URL", async () => {
  const { fetcher, calls } = mockFetch({
    "/oauth2/token": () => ({ body: { access_token: "tok" } }),
    "/forms?": () => ({ body: { data: [], pagination: { totalPages: 1 } } }),
  });
  await fetchHelloAssoEvents("test", { ...opts, config: { ...config, env: "sandbox" }, fetcher });
  assert.ok(calls.every((c) => c.startsWith("https://api.helloasso-sandbox.com/")));
});

test("unknown organisation → not_found; bad credentials → unreachable; no config → not_configured", async () => {
  const notFound = mockFetch({ "/oauth2/token": () => ({ body: { access_token: "tok" } }), "/forms?": () => ({ status: 404, body: {} }) });
  await assert.rejects(fetchHelloAssoEvents("nope", { ...opts, fetcher: notFound.fetcher }), (e: SyncError) => e.code === "not_found");
  const badCreds = mockFetch({ "/oauth2/token": () => ({ status: 400, body: { error: "invalid_client" } }) });
  await assert.rejects(fetchHelloAssoEvents("x", { ...opts, fetcher: badCreds.fetcher }), (e: SyncError) => e.code === "unreachable");
  const saved = { id: process.env.HELLOASSO_CLIENT_ID, s: process.env.HELLOASSO_CLIENT_SECRET };
  delete process.env.HELLOASSO_CLIENT_ID;
  await assert.rejects(fetchHelloAssoEvents("x", { timeZone: "Europe/Paris", today: "2026-12-01", config: null }), (e: SyncError) => e.code === "not_configured");
  if (saved.id) process.env.HELLOASSO_CLIENT_ID = saved.id;
});

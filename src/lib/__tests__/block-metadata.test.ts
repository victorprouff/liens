import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanBlockMetadata, cleanSocialUrl, BlockMetadataError } from "../block-metadata";

const free = { premium: false };
const premium = { premium: true };

test("unknown keys are dropped", () => {
  assert.deepEqual(cleanBlockMetadata("link", { description: " Hi ", featured: true, previewMode: "full", evil: "<script>" }, free), {
    description: "Hi", featured: true, previewMode: "full",
  });
  assert.deepEqual(cleanBlockMetadata("separator", { columns: 4, x: 1 }, free), {});
  assert.deepEqual(cleanBlockMetadata("payment", { anything: true }, free), {});
});

test("social icons keep only web addresses of known networks", () => {
  const out = cleanBlockMetadata("socials", {
    socials: { instagram: "instagram.com/me", x: "javascript:alert(1)", youtube: "data:text/html,hi", unknown: "https://a.b", github: "https://github.com/me" },
    monochrome: "yes",
  }, free);
  assert.deepEqual(out, { socials: { instagram: "https://instagram.com/me", github: "https://github.com/me" } });
  assert.equal(cleanSocialUrl("localhost"), null);
});

test("media block: only its own uploaded file", () => {
  assert.deepEqual(cleanBlockMetadata("media", { fileUrl: "/api/file/media/abc.pdf?t=1", fileType: "image" }, { ...premium, linkId: "abc" }), {
    fileUrl: "/api/file/media/abc.pdf?t=1", fileType: "pdf",
  });
  assert.deepEqual(cleanBlockMetadata("media", { fileUrl: null }, { ...premium, linkId: "abc" }), { fileUrl: null, fileType: null });
  for (const fileUrl of ["https://evil.example/x.pdf", "/api/file/media/other.pdf", "/api/file/media/abc.html"]) {
    assert.throws(() => cleanBlockMetadata("media", { fileUrl }, { ...premium, linkId: "abc" }), BlockMetadataError);
  }
  assert.throws(() => cleanBlockMetadata("media", { fileUrl: "/api/file/media/abc.pdf" }, premium), BlockMetadataError);
});

test("booking inline agenda is Premium", () => {
  assert.deepEqual(cleanBlockMetadata("booking", { display: "embed", mobile: "link" }, free), { display: "button", mobile: "link" });
  assert.deepEqual(cleanBlockMetadata("booking", { display: "embed" }, premium), { display: "embed", mobile: "same" });
});

test("hours: slots checked, closures Premium", () => {
  const day = { closed: false, slots: [{ open: "09:00", close: "18:00" }, { open: "25:00", close: "x" }] };
  const stored = { closures: [{ from: "2026-12-24", to: "2026-12-26", label: "Noël" }] };
  const sent = { hours: Array(7).fill(day), timezone: "Nowhere/City", closures: [{ from: "2027-01-01", to: "2027-01-02", label: "" }] };
  const out = cleanBlockMetadata("hours", sent, { ...free, stored });
  assert.equal((out.hours as unknown[]).length, 7);
  assert.deepEqual((out.hours as { slots: unknown[] }[])[0].slots, [{ open: "09:00", close: "18:00" }]);
  assert.equal(out.timezone, "Europe/Paris");
  assert.deepEqual(out.closures, stored.closures);
  assert.deepEqual(cleanBlockMetadata("hours", sent, { ...premium, stored }).closures, sent.closures);
});

test("sync status is kept only when valid", () => {
  const sync = { provider: "ical", label: "cal", lastSyncAt: null, error: null };
  assert.deepEqual(cleanBlockMetadata("events", { events: [], sync }, premium), { events: [], sync });
  assert.deepEqual(cleanBlockMetadata("events", { events: [], sync: { provider: "evil" } }, premium), { events: [] });
});

test("text and address are sized", () => {
  assert.equal((cleanBlockMetadata("text", { content: "a".repeat(5000) }, free).content as string).length, 2000);
  const out = cleanBlockMetadata("address", { address: { city: "Paris", line1: 3, extra: "x" } }, free);
  assert.deepEqual(Object.keys(out.address as object).sort(), ["city", "country", "line1", "line2", "phone", "postalCode"]);
  assert.equal((out.address as { line1: string }).line1, "");
});

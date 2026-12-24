import { test } from "node:test";
import assert from "node:assert/strict";
import { statsOrigin } from "../track-click";

test("a page on a subdomain reports to the app", () => {
  assert.equal(statsOrigin("bistrot.liens.app", "https://liens.app"), "https://liens.app");
  assert.equal(statsOrigin("bistrot.localhost", "http://localhost:3000"), "http://localhost:3000");
});

test("a custom domain or the app itself reports to itself", () => {
  assert.equal(statsOrigin("menu.monresto.fr", "https://liens.app"), "");
  assert.equal(statsOrigin("fauxliens.app", "https://liens.app"), "");
  assert.equal(statsOrigin("liens.app", "https://liens.app"), "");
});

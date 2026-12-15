import { test } from "node:test";
import assert from "node:assert/strict";
import { safeNext } from "../safe-next";

test("garde les chemins du site", () => {
  assert.equal(safeNext("/dashboard"), "/dashboard");
  assert.equal(safeNext("/oauth/authorize?client_id=a&state=b"), "/oauth/authorize?client_id=a&state=b");
});

test("refuse ce qui mène hors du site", () => {
  for (const v of ["//example.com", "/\\example.com", "/\t/example.com", "/\n/example.com", "/\r/example.com", "https://example.com", "example.com", "", undefined, null]) {
    assert.equal(safeNext(v as string), null, JSON.stringify(v));
  }
});

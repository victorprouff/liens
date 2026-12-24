import { test } from "node:test";
import assert from "node:assert/strict";
import { STAMP_FIELD, TRAP_FIELD, formStamp, looksAutomated } from "../form-guard";

const form = (fields: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
};

test("laisse passer un formulaire rempli normalement", () => {
  assert.equal(looksAutomated(form({ [STAMP_FIELD]: formStamp(0), [TRAP_FIELD]: "" }), 20_000), false);
});

test("bloque les envois automatiques", () => {
  assert.ok(looksAutomated(form({}), 20_000), "sans horodatage");
  assert.ok(looksAutomated(form({ [STAMP_FIELD]: formStamp(0) }), 500), "trop rapide");
  assert.ok(looksAutomated(form({ [STAMP_FIELD]: formStamp(0) }), 2 * 86_400_000), "trop vieux");
  assert.ok(looksAutomated(form({ [STAMP_FIELD]: formStamp(0), [TRAP_FIELD]: "x" }), 20_000), "champ piège rempli");
  assert.ok(looksAutomated(form({ [STAMP_FIELD]: `1.${formStamp(0).split(".")[1]}` }), 20_000), "horodatage modifié");
});

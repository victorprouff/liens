import { test } from "node:test";
import assert from "node:assert/strict";
import { looksLikePdf } from "../pdf";

const pdf = (s: string) => Buffer.from(s, "latin1");

test("accepte un vrai PDF", () => {
  assert.equal(looksLikePdf(pdf("%PDF-1.7\n%âãÏÓ\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n")), true);
  assert.equal(looksLikePdf(pdf("%PDF-2.0\n" + "x".repeat(5000) + "\n%%EOF\r\n\0\0")), true);
});

test("refuse ce qui n'est pas un PDF", () => {
  assert.equal(looksLikePdf(pdf("<html><script>alert(1)</script></html>")), false);
  assert.equal(looksLikePdf(pdf("<svg>%PDF-1.4 %%EOF</svg>")), false);
  assert.equal(looksLikePdf(pdf("%PDF-1.4\nsans fin de fichier ............")), false);
  assert.equal(looksLikePdf(pdf("%PDF-1.4\n%%EOF\n" + "y".repeat(2000))), false);
  assert.equal(looksLikePdf(Buffer.alloc(0)), false);
});

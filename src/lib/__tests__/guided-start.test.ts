import { test } from "node:test";
import assert from "node:assert/strict";
import { MAIN_NETWORKS, socialUrl } from "../guided-start";
import { isExampleBlock, isHiddenFromVisitors } from "../example-blocks";
import { SOCIAL_NETWORKS } from "../socials";

test("un pseudo donne l'adresse du profil", () => {
  assert.equal(socialUrl("instagram", " @marie.dupont "), "https://instagram.com/marie.dupont");
  assert.equal(socialUrl("tiktok", "marie"), "https://tiktok.com/@marie");
  assert.equal(socialUrl("bluesky", "marie"), "https://bsky.app/profile/marie.bsky.social");
  assert.equal(socialUrl("bluesky", "@marie.fr"), "https://bsky.app/profile/marie.fr");
  assert.equal(socialUrl("mastodon", "@marie@piaille.fr"), "https://piaille.fr/@marie");
});

test("un lien collé est gardé, avec ou sans https", () => {
  assert.equal(socialUrl("instagram", "https://www.instagram.com/marie?igsh=1"), "https://www.instagram.com/marie?igsh=1");
  assert.equal(socialUrl("instagram", "instagram.com/marie"), "https://instagram.com/marie");
});

test("WhatsApp demande l'indicatif du pays", () => {
  assert.equal(socialUrl("whatsapp", "+33 6 12 34 56 78"), "https://wa.me/33612345678");
  assert.equal(socialUrl("whatsapp", "0033612345678"), "https://wa.me/33612345678");
  assert.equal(socialUrl("whatsapp", "06 12 34 56 78"), null);
});

test("refuse ce qui n'est ni un pseudo ni un lien", () => {
  for (const v of ["", "   ", "marie dupont", "javascript:alert(1)", "javascript://x.fr/%0aalert(1)", "mastodon"]) {
    assert.equal(socialUrl("mastodon", v), null, v);
  }
  assert.equal(socialUrl("instagram", "marie dupont"), null);
  assert.equal(socialUrl("inconnu", "marie"), null);
});

test("chaque réseau proposé existe et accepte une saisie", () => {
  const ids = new Set(SOCIAL_NETWORKS.map((n) => n.id));
  for (const id of Object.values(MAIN_NETWORKS).flat()) assert.ok(ids.has(id), id);
  for (const id of ids) {
    const input = id === "whatsapp" ? "+33612345678" : id === "mastodon" ? "a@b.fr" : "marie";
    assert.ok(socialUrl(id, input), id);
  }
});

test("reconnaît les blocs d'exemple, même après « Ignorer »", () => {
  assert.ok(isExampleBlock({ type: "hours", isExample: true }));
  assert.ok(isExampleBlock({ type: "link", title: "Instagram", url: "https://instagram.com/username" }));
  assert.ok(isExampleBlock({ type: "link", title: "Mon site web", url: "" }));
  assert.ok(isExampleBlock({ type: "address", metadata: { address: { line1: "12 rue de la Paix", postalCode: "75001" } } }));
});

test("garde les blocs remplis par la personne", () => {
  assert.ok(!isExampleBlock({ type: "link", title: "Mon site web", url: "https://marie.fr" }));
  assert.ok(!isExampleBlock({ type: "address", metadata: { address: { line1: "12 rue de la Paix", postalCode: "75002" } } }));
  assert.ok(!isExampleBlock({ type: "hours", metadata: {} }));
  // Brouillon sans adresse : caché aux visiteurs, mais jamais supprimé avec les exemples.
  assert.ok(!isExampleBlock({ type: "link", title: "Ma boutique", url: "" }));
  assert.ok(isHiddenFromVisitors({ type: "link", title: "Ma boutique", url: "" }));
  assert.ok(!isHiddenFromVisitors({ type: "text", url: null }));
});

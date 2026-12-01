"use server";

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getPremiumStatus } from "@/lib/premium";
import { createAuthorizationCode, findClient } from "@/lib/oauth";

function back(redirectUri: string, params: Record<string, string>, state: string): never {
  const url = new URL(redirectUri);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  if (state) url.searchParams.set("state", state);
  redirect(url.toString());
}

/** Consent screen answer: issue a code (Allow) or send access_denied (Deny). */
export async function authorizeAction(formData: FormData) {
  const session = await auth();
  if (!session) redirect("/login");

  const clientId = String(formData.get("client_id") ?? "");
  const redirectUri = String(formData.get("redirect_uri") ?? "");
  const state = String(formData.get("state") ?? "");
  const codeChallenge = String(formData.get("code_challenge") ?? "");
  const client = await findClient(clientId);
  // Same checks as the page: never redirect to a URI the client didn't register.
  if (!client || !client.redirectUris.includes(redirectUri)) redirect("/dashboard");

  if (formData.get("decision") !== "allow") back(redirectUri, { error: "access_denied" }, state);
  if (!(await getPremiumStatus(session.user.id))) back(redirectUri, { error: "access_denied", error_description: "Premium required" }, state);
  if (!/^[A-Za-z0-9_-]{43,128}$/.test(codeChallenge)) back(redirectUri, { error: "invalid_request" }, state);

  const code = await createAuthorizationCode({
    clientId: client.id,
    userId: session.user.id,
    redirectUri,
    codeChallenge,
    scopes: formData.getAll("scope").map(String),
  });
  back(redirectUri, { code }, state);
}

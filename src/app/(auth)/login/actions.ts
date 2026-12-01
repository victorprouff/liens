"use server";

import { headers } from "next/headers";
import { generateAuthenticationOptions, type PublicKeyCredentialRequestOptionsJSON } from "@simplewebauthn/server";
import { clientIpKey, rateLimit } from "@/lib/rate-limit";
import { createChallenge, relyingParty, USER_VERIFICATION } from "@/lib/webauthn";

/**
 * Options for a passkey sign-in. No account is named: the browser offers the
 * passkeys it holds for liens.app (discoverable credentials), then the
 * "passkey" Auth.js provider checks the answer (lib/auth.ts).
 */
export async function passkeyLoginOptionsAction(): Promise<PublicKeyCredentialRequestOptionsJSON | null> {
  // The login page asks once on load (autofill) and once per button press.
  if (!rateLimit(`passkey:options:${clientIpKey(await headers())}`, 30, 10 * 60_000).allowed) return null;
  const { rpID } = relyingParty();
  const challenge = await createChallenge("authentication", null);
  return generateAuthenticationOptions({ rpID, challenge, userVerification: USER_VERIFICATION });
}

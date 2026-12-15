import {
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
  type AuthenticationResponseJSON,
  type PublicKeyCredentialRequestOptionsJSON,
} from "@simplewebauthn/server";
import { db } from "@/lib/db";
import { consumeChallenge, createChallenge, relyingParty, USER_VERIFICATION } from "@/lib/webauthn";

/**
 * Re-authentication with a passkey for a sensitive action (e.g. changing the
 * email) by someone already signed in. The challenge is tied to the account,
 * so it can't be replayed for a sign-in (those use userId null) and vice versa.
 */
export async function passkeyReauthOptions(userId: string): Promise<PublicKeyCredentialRequestOptionsJSON | null> {
  const passkeys = await db.passkey.findMany({ where: { userId }, select: { credentialId: true, transports: true } });
  if (passkeys.length === 0) return null;
  const { rpID } = relyingParty();
  const challenge = await createChallenge("authentication", userId);
  return generateAuthenticationOptions({
    rpID,
    challenge,
    userVerification: USER_VERIFICATION,
    allowCredentials: passkeys.map((p) => ({ id: p.credentialId, transports: p.transports })),
  });
}

/** True only if the answer was signed by one of this account's passkeys, for a fresh challenge. */
export async function verifyPasskeyReauth(rawResponse: unknown, userId: string): Promise<boolean> {
  if (typeof rawResponse !== "string" || rawResponse.length > 20_000) return false;
  let response: AuthenticationResponseJSON;
  try {
    response = JSON.parse(rawResponse);
  } catch {
    return false;
  }
  if (typeof response?.id !== "string") return false;

  const passkey = await db.passkey.findUnique({ where: { credentialId: response.id } });
  if (!passkey || passkey.userId !== userId) return false;

  const { rpID, origin } = relyingParty();
  try {
    const { verified, authenticationInfo } = await verifyAuthenticationResponse({
      response,
      expectedChallenge: (challenge) => consumeChallenge(challenge, "authentication", userId),
      expectedOrigin: origin,
      expectedRPID: rpID,
      credential: {
        id: passkey.credentialId,
        publicKey: new Uint8Array(passkey.publicKey),
        counter: passkey.counter,
        transports: passkey.transports,
      },
      requireUserVerification: true,
    });
    if (!verified) return false;
    await db.passkey.update({
      where: { id: passkey.id },
      data: { counter: authenticationInfo.newCounter, backedUp: authenticationInfo.credentialBackedUp, lastUsedAt: new Date() },
    });
    return true;
  } catch (err) {
    console.warn("[passkey] re-authentication rejected:", (err as Error).message);
    return false;
  }
}

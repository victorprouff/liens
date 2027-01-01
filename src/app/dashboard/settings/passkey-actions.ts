"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  type PublicKeyCredentialCreationOptionsJSON,
  type RegistrationResponseJSON,
} from "@simplewebauthn/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { checkReauth, type ReauthProof } from "@/lib/reauth";
import {
  consumeChallenge,
  createChallenge,
  MAX_PASSKEYS_PER_USER,
  PASSKEY_NAME_MAX,
  passkeyName,
  relyingParty,
  USER_VERIFICATION,
} from "@/lib/webauthn";
import { sendPasskeyAddedEmail } from "@/lib/security-email";

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

/**
 * Step 1 of adding a passkey: options for navigator.credentials.create().
 * Asks for proof first (lib/reauth.ts). Step 2 needs the challenge created
 * here, so it can't be called on its own.
 */
export async function passkeyRegistrationOptionsAction(proof: ReauthProof): Promise<Result<{ options: PublicKeyCredentialCreationOptionsJSON }>> {
  const session = await auth();
  if (!session) return { ok: false, error: "passkeyError" };
  if (!rateLimit(`passkey:register:${session.user.id}`, 10, 10 * 60_000).allowed) {
    return { ok: false, error: "passkeyRateLimited" };
  }

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, email: true, username: true, passkeys: { select: { credentialId: true, transports: true } } },
  });
  if (!user) return { ok: false, error: "passkeyError" };
  if (user.passkeys.length >= MAX_PASSKEYS_PER_USER) return { ok: false, error: "passkeyTooMany" };
  const reauthError = await checkReauth(user.id, { password: proof?.password, passkeyResponse: proof?.passkeyResponse });
  if (reauthError) return { ok: false, error: reauthError };

  const { rpID, rpName } = relyingParty();
  const challenge = await createChallenge("registration", user.id);
  const options = await generateRegistrationOptions({
    rpName,
    rpID,
    // Stable handle: a password manager replaces its passkey instead of piling up copies.
    userID: new TextEncoder().encode(user.id),
    userName: user.email,
    userDisplayName: user.username,
    challenge,
    attestationType: "none",
    // Already registered on this device / manager: the browser says so instead of duplicating.
    excludeCredentials: user.passkeys.map((p) => ({ id: p.credentialId, transports: p.transports })),
    authenticatorSelection: { residentKey: "required", userVerification: USER_VERIFICATION },
  });
  return { ok: true, options };
}

/** Step 2: checks the browser's answer and stores the passkey. */
export async function passkeyRegistrationVerifyAction(response: RegistrationResponseJSON): Promise<Result> {
  const session = await auth();
  if (!session) return { ok: false, error: "passkeyError" };
  const userId = session.user.id;
  const { rpID, origin } = relyingParty();

  let verification;
  try {
    verification = await verifyRegistrationResponse({
      response,
      expectedChallenge: (challenge) => consumeChallenge(challenge, "registration", userId),
      expectedOrigin: origin,
      expectedRPID: rpID,
      requireUserVerification: true,
    });
  } catch (err) {
    console.warn("[passkey] registration rejected:", (err as Error).message);
    return { ok: false, error: "passkeyError" };
  }
  if (!verification.verified) return { ok: false, error: "passkeyError" };

  const { credential, aaguid, credentialBackedUp } = verification.registrationInfo;
  const existing = await db.passkey.findUnique({ where: { credentialId: credential.id }, select: { id: true } });
  if (existing) return { ok: false, error: "passkeyAlreadyRegistered" };
  if ((await db.passkey.count({ where: { userId } })) >= MAX_PASSKEYS_PER_USER) {
    return { ok: false, error: "passkeyTooMany" };
  }

  const h = await headers();
  const name = passkeyName(aaguid, h.get("user-agent"));
  await db.passkey.create({
    data: {
      userId,
      credentialId: credential.id,
      publicKey: Buffer.from(credential.publicKey),
      counter: credential.counter,
      transports: (response.response.transports ?? []).slice(0, 10),
      aaguid,
      backedUp: credentialBackedUp,
      name,
    },
  });

  // Someone with access to the session could add their own passkey: the owner is told by email.
  const user = await db.user.findUnique({ where: { id: userId }, select: { email: true, language: true } });
  if (user) sendPasskeyAddedEmail({ email: user.email, language: user.language, name });

  revalidatePath("/dashboard/settings");
  return { ok: true };
}

export async function renamePasskeyAction(id: string, name: string): Promise<Result> {
  const session = await auth();
  if (!session) return { ok: false, error: "passkeyError" };
  const clean = String(name ?? "").trim().slice(0, PASSKEY_NAME_MAX);
  if (!clean) return { ok: false, error: "passkeyNameRequired" };
  await db.passkey.updateMany({ where: { id: String(id), userId: session.user.id }, data: { name: clean } });
  revalidatePath("/dashboard/settings");
  return { ok: true };
}

/** Deletes a passkey, unless it is the account's last way to sign in. */
export async function deletePasskeyAction(id: string): Promise<Result<{ credentialId: string }>> {
  const session = await auth();
  if (!session) return { ok: false, error: "passkeyError" };
  const userId = session.user.id;

  const [user, passkey, count] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { passwordHash: true } }),
    db.passkey.findFirst({ where: { id: String(id), userId }, select: { id: true, credentialId: true } }),
    db.passkey.count({ where: { userId } }),
  ]);
  if (!user || !passkey) return { ok: false, error: "passkeyError" };
  if (!user.passwordHash && count <= 1) return { ok: false, error: "passkeyLastMethod" };

  await db.passkey.delete({ where: { id: passkey.id } });
  revalidatePath("/dashboard/settings");
  return { ok: true, credentialId: passkey.credentialId };
}

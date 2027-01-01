"use server";

import { withoutSync } from "@/lib/sync/marker";

import { revalidateProfile, revalidateProfileOf } from "@/lib/public-profile";
import bcrypt from "bcryptjs";
import { removeUserDomainRoute } from "@/lib/custom-domain";
import { isStrongPassword } from "@/lib/password";
import { cancelSubscriptionNow, createPortalUrl, syncCheckoutTransaction } from "@/lib/paddle";
import { redirect } from "next/navigation";
import { z } from "zod";
import { isSafeLinkUrl, MAX_BLOCK_METADATA_CHARS } from "@/lib/url-schema";
import { auth, signIn, signOut } from "@/lib/auth";
import { db } from "@/lib/db";
import { sendMail, adminEmail } from "@/lib/mailer";
import { trackServerEvent } from "@/lib/umami";
import { revalidatePath } from "next/cache";
import type { PublicKeyCredentialRequestOptionsJSON } from "@simplewebauthn/server";
import { rateLimit } from "@/lib/rate-limit";
import { getAppUrl } from "@/lib/app-url";
import { cancelEmailChange, createEmailChangeToken, dropEmailChangeRequests } from "@/lib/email-change";
import { checkReauth, reauthPasskeyOptions } from "@/lib/reauth";
import { sendEmailChangeConfirmEmail } from "@/lib/security-email";
import { parseLegalNotice, toStoredLegalNotice } from "@/lib/legal-notice";
import { BlockMetadataError, cleanBlockMetadata, MAX_BLOCKS_PER_PAGE } from "@/lib/block-metadata";
import { defaultBlockMetadata } from "@/lib/api/blocks";
import { getPremiumStatus } from "@/lib/premium";
import { THEMES, PREMIUM_THEME_IDS, type ThemeId } from "@/lib/themes";
import { isLinktreeImageUrl } from "@/lib/linktree-import";

const LinkImportSchema = z.object({
  type: z.enum(["link", "separator", "text", "hours", "address", "socials", "contact", "announcement", "booking", "menu", "events", "form", "review", "payment"]),
  title: z.string().max(100),
  url: z.string().max(2048).refine((u) => u === "" || isSafeLinkUrl(u)).nullable().optional(),
  position: z.number().int(),
  enabled: z.boolean().default(true),
  showPreview: z.boolean().default(false),
  metadata: z.unknown().optional().refine((m) => m === undefined || JSON.stringify(m).length <= MAX_BLOCK_METADATA_CHARS),
  iconUrl: z.string().max(2048).nullable().optional(),
});

const ImportSchema = z.object({
  version: z.string(),
  profile: z.object({
    displayName: z.string().max(60).nullable().optional(),
    tagline: z.string().max(100).nullable().optional(),
    bio: z.string().max(Number(process.env.BIO_MAX_LENGTH ?? 600)).nullable().optional(),
    theme: z.string().optional(),
    legalNotice: z.unknown().optional(),
    avatarSize: z.number().int().min(40).max(256).optional(),
    avatarZoom: z.number().min(1).max(3).optional(),
    avatarPosX: z.number().min(0).max(100).optional(),
    avatarPosY: z.number().min(0).max(100).optional(),
    avatarUrl: z.string().max(2048).nullable().optional(),
  }).optional(),
  links: z.array(LinkImportSchema).max(MAX_BLOCKS_PER_PAGE).optional(),
});

/** Settings of an imported block, cleaned; the type's defaults when they can't be kept. */
function importedMetadata(type: string, metadata: unknown, premium: boolean): object | undefined {
  if (metadata === undefined || metadata === null) return defaultBlockMetadata(type);
  try {
    return cleanBlockMetadata(type, withoutSync(metadata), { premium });
  } catch (e) {
    if (e instanceof BlockMetadataError) return defaultBlockMetadata(type);
    throw e;
  }
}

export type SettingsState = { error: string } | { success: string } | null;

/** Options for the passkey prompt that confirms a sensitive change (accounts without a password). */
export async function reauthPasskeyOptionsAction(): Promise<PublicKeyCredentialRequestOptionsJSON | null> {
  const session = await auth();
  if (!session) return null;
  return reauthPasskeyOptions(session.user.id);
}

/**
 * Asks to change the account's email. The person proves it is them again
 * (password, or a passkey when the account has no password), then a link is
 * sent to the new address: the current one stays until that link is opened.
 */
export async function changeEmailAction(
  _prev: SettingsState,
  formData: FormData
): Promise<SettingsState> {
  const session = await auth();
  if (!session) redirect("/login");

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!z.email().max(254).safeParse(email).success) return { error: "invalidEmail" };

  if (!rateLimit(`email-change:${session.user.id}`, 5, 60 * 60_000).allowed) return { error: "emailChangeRateLimited" };

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { email: true, language: true },
  });
  if (!user) redirect("/login");
  if (email === user.email) return { error: "emailSame" };

  const reauthError = await checkReauth(session.user.id, {
    password: formData.get("password"),
    passkeyResponse: formData.get("passkeyResponse"),
  });
  if (reauthError) return { error: reauthError };

  const taken = await db.user.findUnique({ where: { email }, select: { id: true } });
  if (taken) return { error: "emailTaken" };

  try {
    const token = await createEmailChangeToken(session.user.id, email);
    await sendEmailChangeConfirmEmail({
      email,
      language: user.language,
      url: `${getAppUrl()}/confirm-email?token=${encodeURIComponent(token)}`,
    });
  } catch (err) {
    console.error("[email-change] email failed:", err);
    await cancelEmailChange(session.user.id);
    return { error: "emailSendFailed" };
  }

  revalidatePath("/dashboard/settings");
  return { success: "emailChangeSent" };
}

export async function cancelEmailChangeAction(): Promise<void> {
  const session = await auth();
  if (!session) redirect("/login");
  await cancelEmailChange(session.user.id);
  revalidatePath("/dashboard/settings");
}

export async function changePasswordAction(
  _prev: SettingsState,
  formData: FormData
): Promise<SettingsState> {
  const session = await auth();
  if (!session) redirect("/login");

  const newPassword = String(formData.get("newPassword") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  if (!isStrongPassword(newPassword)) return { error: "passwordTooShort" };
  if (newPassword !== confirmPassword) return { error: "passwordMismatch" };

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { email: true },
  });
  if (!user) redirect("/login");

  const reauthError = await checkReauth(session.user.id, {
    password: formData.get("currentPassword"),
    passkeyResponse: formData.get("passkeyResponse"),
  });
  if (reauthError) return { error: reauthError === "invalidPassword" ? "invalidCurrentPassword" : reauthError };

  const passwordHash = await bcrypt.hash(newPassword, 10);
  // New session version: every other device is signed out.
  await db.user.update({
    where: { id: session.user.id },
    data: { passwordHash, sessionVersion: { increment: 1 } },
  });
  // Links asked for before the change must not outlive it.
  await dropEmailChangeRequests(session.user.id, user.email);
  await db.verificationToken.deleteMany({ where: { identifier: `password-reset:${session.user.id}` } });
  await db.webAuthnChallenge.deleteMany({ where: { userId: session.user.id } });
  // This browser stays signed in: a fresh sign-in with the new password
  // replaces its session cookie with one carrying the new version.
  try {
    await signIn("credentials", { email: user.email, password: newPassword, redirect: false });
  } catch (err) {
    // Worst case, this session ends at its next check and the user signs in again.
    console.warn("[auth] re-sign-in after password change failed:", (err as Error).message);
  }
  return { success: "passwordUpdated" };
}

export async function importDataAction(
  _prev: SettingsState,
  formData: FormData
): Promise<SettingsState> {
  const session = await auth();
  if (!session) redirect("/login");

  const file = formData.get("file") as File;
  if (!file || file.size === 0) return { error: "importNoFile" };
  if (file.size > 1024 * 1024) return { error: "importFileTooLarge" };

  let raw: unknown;
  try {
    raw = JSON.parse(await file.text());
  } catch {
    return { error: "importInvalidJson" };
  }

  const result = ImportSchema.safeParse(raw);
  if (!result.success) return { error: "importInvalidFormat" };

  const { profile, links } = result.data;
  const premium = await getPremiumStatus(session.user.id);
  // A theme of the list, and a Premium one only on a Premium account.
  const theme = profile?.theme !== undefined && profile.theme in THEMES && (premium || !PREMIUM_THEME_IDS.has(profile.theme as ThemeId))
    ? profile.theme
    : undefined;

  await db.$transaction(async (tx) => {
    if (profile) {
      await tx.user.update({
        where: { id: session.user.id },
        data: {
          ...(profile.displayName !== undefined && { displayName: profile.displayName }),
          ...(profile.tagline !== undefined && { tagline: profile.tagline }),
          ...(profile.bio !== undefined && { bio: profile.bio }),
          ...(theme !== undefined && { theme }),
          ...(profile.avatarSize !== undefined && { avatarSize: profile.avatarSize }),
          ...(profile.avatarUrl !== undefined && { avatarUrl: profile.avatarUrl }),
          ...(profile.avatarZoom !== undefined && { avatarZoom: profile.avatarZoom }),
          ...(profile.avatarPosX !== undefined && { avatarPosX: profile.avatarPosX }),
          ...(profile.avatarPosY !== undefined && { avatarPosY: profile.avatarPosY }),
          ...(profile.legalNotice !== undefined && { legalNotice: toStoredLegalNotice(parseLegalNotice(profile.legalNotice)) ?? {} }),
        },
      });
    }

    if (links !== undefined) {
      await tx.link.deleteMany({ where: { userId: session.user.id } });
      if (links.length > 0) {
        await tx.link.createMany({
          data: links.map((link, i) => ({
            userId: session.user.id,
            type: link.type,
            title: link.title,
            url: link.url ?? null,
            position: link.position ?? i,
            enabled: link.enabled,
            showPreview: link.showPreview,
            // Cleaned like a dashboard change; a sync isn't carried over by an import.
            metadata: importedMetadata(link.type, link.metadata, premium),
            // Only the Linktree images an import from Linktree stores.
            iconUrl: isLinktreeImageUrl(link.iconUrl) ? link.iconUrl : null,
          })),
        });
      }
    }
  });

  await revalidateProfileOf(session.user.id);
  return { success: "importSuccess" };
}

export async function deleteAccountAction() {
  const session = await auth();
  if (!session) redirect("/login");

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { email: true, username: true, createdAt: true, language: true, paddleSubscriptionId: true, subscriptionStatus: true },
  });
  if (!user) redirect("/login");

  // Stop billing before the account disappears.
  if (user.subscriptionStatus !== "canceled") await cancelSubscriptionNow(user.paddleSubscriptionId);

  await removeUserDomainRoute(session.user.id);

  await db.$transaction([
    db.deletedUser.create({
      data: { joinedAt: user.createdAt, language: user.language },
    }),
    db.user.delete({ where: { id: session.user.id } }),
  ]);
  revalidateProfile(user.username);

  if (adminEmail) {
    sendMail({
      to: adminEmail,
      subject: "Compte supprimé — liens.app",
      text: `Un compte vient d'être supprimé (auto-suppression) :\n\nEmail : ${user.email}\nPseudo : ${user.username}`,
    }).catch(() => {});
  }

  await signOut({ redirectTo: "/login" });
}

export async function openBillingPortalAction() {
  const session = await auth();
  if (!session) redirect("/login");

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { paddleCustomerId: true, paddleSubscriptionId: true },
  });
  if (!user?.paddleCustomerId) redirect("/dashboard/settings/subscription");

  let url: string;
  try {
    url = await createPortalUrl(user.paddleCustomerId, user.paddleSubscriptionId);
  } catch (err) {
    console.error("[paddle] portal session failed:", err);
    redirect("/dashboard/settings/subscription?portal=error");
  }
  redirect(url);
}

/** Called by the checkout right after payment, so Premium is active without waiting for the webhook. */
export async function syncCheckoutAction(transactionId: string): Promise<{ premium: boolean }> {
  const session = await auth();
  if (!session) return { premium: false };
  try {
    const premium = await syncCheckoutTransaction(String(transactionId), session.user.id);
    if (premium) await trackServerEvent("checkout-completed", "/dashboard/settings");
    return { premium };
  } catch (err) {
    console.error("[paddle] checkout sync failed:", err);
    return { premium: false };
  }
}

/** Funnel step recorded server-side, so the dashboard loads no tracker. */
export async function trackCheckoutOpenAction(plan: "monthly" | "yearly"): Promise<void> {
  const session = await auth();
  if (!session) return;
  await trackServerEvent("checkout-open", "/dashboard/settings", { plan: plan === "yearly" ? "yearly" : "monthly" });
}

export async function setMonthlyRecapAction(enabled: boolean): Promise<void> {
  const session = await auth();
  if (!session) redirect("/login");
  await db.user.update({ where: { id: session.user.id }, data: { monthlyRecap: enabled } });
}

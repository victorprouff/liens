"use server";

import { revalidateProfile } from "@/lib/public-profile";
import bcrypt from "bcryptjs";
import { cookies, headers } from "next/headers";
import { rateLimit, clientIpKey } from "@/lib/rate-limit";
import { db } from "@/lib/db";
import { uniqueUsername } from "@/lib/username";
import { RESERVED_USERNAMES } from "@/lib/reserved-usernames";
import { sendMail, adminEmail } from "@/lib/mailer";
import { DEFAULT_HOURS } from "@/lib/hours";
import { isStrongPassword } from "@/lib/password";
import { sendWelcomeEmail } from "@/lib/welcome-email";
import { trackServerEvent } from "@/lib/umami";

export type RegisterState = { error: string } | { success: true } | null;

const USERNAME_RE = /^[a-z0-9_]{3,30}$/;

export async function registerAction(
  _prev: RegisterState,
  formData: FormData
): Promise<RegisterState> {
  const email = (formData.get("email") as string).trim().toLowerCase();
  const password = formData.get("password") as string;
  const confirm = formData.get("confirmPassword") as string;
  const rawUsername = ((formData.get("username") as string) ?? "").trim().toLowerCase();

  // Against mass account creation: a few sign-ups per network per hour.
  if (!rateLimit(`register:${clientIpKey(await headers())}`, 5, 60 * 60_000).allowed) {
    return { error: "errorRateLimited" };
  }

  if (!isStrongPassword(password)) return { error: "errorPasswordTooShort" };
  if (password !== confirm) return { error: "errorPasswordMismatch" };

  if (!USERNAME_RE.test(rawUsername)) return { error: "errorUsernameInvalid" };
  if (RESERVED_USERNAMES.has(rawUsername)) return { error: "errorUsernameInvalid" };

  const isMultiTenant = process.env.MULTI_TENANT === "true";
  if (!isMultiTenant && (await db.user.count()) > 0) {
    return { error: "errorRegistrationClosed" };
  }

  const [existing, usernameTaken] = await Promise.all([
    db.user.findUnique({ where: { email } }),
    db.user.findUnique({ where: { username: rawUsername } }),
  ]);
  if (existing) return { error: "errorEmailTaken" };
  if (usernameTaken) return { error: "errorUsernameTaken" };

  const cookieStore = await cookies();
  const language = cookieStore.get("NEXT_LOCALE")?.value ?? "fr";

  const [username, passwordHash] = await Promise.all([
    rawUsername || uniqueUsername(email),
    bcrypt.hash(password, 10),
  ]);

  const user = await db.user.create({ data: { email, username, passwordHash, language } });
  // The address may have been visited before (cached "not found" page).
  revalidateProfile(username);

  await db.link.createMany({
    data: [
      { userId: user.id, type: "link",    title: "Mon site web",   url: "",                               position: 0, isExample: true, enabled: true },
      { userId: user.id, type: "link",    title: "Instagram",      url: "https://instagram.com/username", position: 1, isExample: true, enabled: true },
      { userId: user.id, type: "link",    title: "Me contacter",   url: "",                               position: 2, isExample: true, enabled: true },
      { userId: user.id, type: "hours",   title: "Nos horaires",   url: null,                             position: 3, isExample: true, enabled: true, metadata: { hours: DEFAULT_HOURS } as object },
      { userId: user.id, type: "address", title: "Notre adresse",  url: null,                             position: 4, isExample: true, enabled: true, metadata: { address: { line1: "12 rue de la Paix", line2: "", postalCode: "75001", city: "Paris", country: "France", phone: "" } } as object },
    ],
  });

  sendWelcomeEmail({ email, username, language });
  await trackServerEvent("signup", "/register", { method: "password" });

  if (adminEmail) {
    sendMail({
      to: adminEmail,
      subject: "Nouveau compte créé — liens.app",
      text: `Un nouveau compte vient d'être créé :\n\nEmail : ${email}\nPseudo : ${username}`,
    }).catch(() => {});
  }

  return { success: true };
}

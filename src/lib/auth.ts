import { revalidateProfile } from "@/lib/public-profile";
import NextAuth from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import Email from "next-auth/providers/nodemailer";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { uniqueUsername } from "@/lib/username";
import { sendVerificationRequest } from "@/lib/magic-link-email";
import { rateLimit, clientIpKey } from "@/lib/rate-limit";
import { sendWelcomeEmail } from "@/lib/welcome-email";
import { trackServerEvent } from "@/lib/umami";
import { cookies } from "next/headers";

const isMultiTenant = process.env.MULTI_TENANT === "true";

/** How often a session re-checks that its account is still active. */
const SESSION_RECHECK_MS = 5 * 60_000;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const adapter: any = {
  ...PrismaAdapter(db),
  async createUser(user: { email: string; emailVerified: Date | null }) {
    if (!isMultiTenant) {
      // Self-hosted: allow only the first account (initial setup), block after that
      const count = await db.user.count();
      if (count > 0) throw new Error("Registration is closed in self-hosted mode.");
    }
    const username = await uniqueUsername(user.email);
    const language = await cookies().then((c) => c.get("NEXT_LOCALE")?.value ?? null).catch(() => null);
    const created = await db.user.create({
      data: { email: user.email, emailVerified: user.emailVerified, username, language },
    });
    revalidateProfile(username);
    sendWelcomeEmail({ email: created.email, username, language });
    await trackServerEvent("signup", "/verify", { method: "magic-link" });
    return created;
  },
};

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter,
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
    verifyRequest: "/verify",
    error: "/login",
  },
  providers: [
    Email({
      server: {
        host: process.env.EMAIL_SERVER_HOST,
        port: Number(process.env.EMAIL_SERVER_PORT),
        auth: {
          user: process.env.EMAIL_SERVER_USER,
          pass: process.env.EMAIL_SERVER_PASSWORD,
        },
      },
      from: process.env.EMAIL_FROM,
      sendVerificationRequest,
    }),
    Credentials({
      credentials: {
        email: { type: "email" },
        password: { type: "password" },
      },
      async authorize(credentials, request) {
        if (!credentials?.email || !credentials?.password) return null;

        const ipKey = clientIpKey(new Headers(request?.headers));
        const byIp = rateLimit(`creds:ip:${ipKey}`, 10, 10 * 60_000);
        const byEmail = rateLimit(`creds:email:${credentials.email}`, 5, 10 * 60_000);
        if (!byIp.allowed || !byEmail.allowed) return null;

        const user = await db.user.findUnique({
          where: { email: credentials.email as string },
        });

        if (!user?.passwordHash || !user.isActive) return null;

        const valid = await bcrypt.compare(
          credentials.password as string,
          user.passwordHash
        );

        return valid ? user : null;
      },
    }),
  ],
  callbacks: {
    // A deactivated account can no longer sign in (password or magic link).
    async signIn({ user }) {
      const where = user?.id ? { id: user.id } : user?.email ? { email: user.email } : null;
      if (!where) return true;
      const existing = await db.user.findUnique({ where, select: { isActive: true } });
      return !existing || existing.isActive;
    },
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.username = (user as { username?: string }).username ?? "";
        token.checkedAt = Date.now();
        return token;
      }
      // Sessions are stateless (JWT): every few minutes, make sure the account
      // still exists and is active, so a deleted or deactivated account loses
      // access without waiting for the cookie to expire.
      const checkedAt = typeof token.checkedAt === "number" ? token.checkedAt : 0;
      if (token.id && Date.now() - checkedAt > SESSION_RECHECK_MS) {
        const current = await db.user.findUnique({ where: { id: token.id as string }, select: { isActive: true } });
        if (!current?.isActive) return null;
        token.checkedAt = Date.now();
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = (token.id as string) ?? token.sub ?? "";
        session.user.username = (token.username as string) ?? "";
      }
      return session;
    },
  },
});

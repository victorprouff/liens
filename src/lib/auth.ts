import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { verifyAuthenticationResponse, type AuthenticationResponseJSON } from "@simplewebauthn/server";
import { db } from "@/lib/db";
import { rateLimit, clientIpKey } from "@/lib/rate-limit";
import { consumeChallenge, relyingParty } from "@/lib/webauthn";

/**
 * How often a session re-checks that its account is still active and that the
 * password hasn't changed since sign-in.
 */
const SESSION_RECHECK_MS = 5 * 60_000;

/**
 * Sign-in with a passkey: the browser's signed answer to a challenge from
 * passkeyLoginOptionsAction. Returns the account, or null.
 */
async function authorizePasskey(rawResponse: unknown, headers: Headers) {
  if (typeof rawResponse !== "string" || rawResponse.length > 20_000) return null;
  if (!rateLimit(`passkey:login:${clientIpKey(headers)}`, 20, 10 * 60_000).allowed) return null;

  let response: AuthenticationResponseJSON;
  try {
    response = JSON.parse(rawResponse);
  } catch {
    return null;
  }
  if (typeof response?.id !== "string") return null;

  const passkey = await db.passkey.findUnique({ where: { credentialId: response.id }, include: { user: true } });
  if (!passkey || !passkey.user.isActive) return null;

  const { rpID, origin } = relyingParty();
  try {
    const { verified, authenticationInfo } = await verifyAuthenticationResponse({
      response,
      expectedChallenge: (challenge) => consumeChallenge(challenge, "authentication", null),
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
    if (!verified) return null;
    await db.passkey.update({
      where: { id: passkey.id },
      data: { counter: authenticationInfo.newCounter, backedUp: authenticationInfo.credentialBackedUp, lastUsedAt: new Date() },
    });
  } catch (err) {
    console.warn("[passkey] sign-in rejected:", (err as Error).message);
    return null;
  }
  return passkey.user;
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  providers: [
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
    Credentials({
      id: "passkey",
      name: "Passkey",
      credentials: { response: { type: "text" } },
      authorize: (credentials, request) => authorizePasskey(credentials?.response, new Headers(request?.headers)),
    }),
  ],
  callbacks: {
    // A deactivated account can no longer sign in (password or passkey).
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
        token.sv = (user as { sessionVersion?: number }).sessionVersion ?? 0;
        token.checkedAt = Date.now();
        return token;
      }
      // Sessions are stateless (JWT): every few minutes, make sure the account
      // still exists and is active, so a deleted or deactivated account loses
      // access without waiting for the cookie to expire. A password change or
      // reset bumps sessionVersion, which signs out every older session.
      const checkedAt = typeof token.checkedAt === "number" ? token.checkedAt : 0;
      if (token.id && Date.now() - checkedAt > SESSION_RECHECK_MS) {
        const current = await db.user.findUnique({
          where: { id: token.id as string },
          select: { isActive: true, sessionVersion: true },
        });
        if (!current?.isActive) return null;
        // Sessions opened before this field existed carry no version: same as 0.
        const version = typeof token.sv === "number" ? token.sv : 0;
        if (version !== current.sessionVersion) return null;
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

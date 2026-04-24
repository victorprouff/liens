import NextAuth from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import Email from "next-auth/providers/nodemailer";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";

const isMultiTenant = process.env.MULTI_TENANT === "true";

async function uniqueUsername(email: string): Promise<string> {
  const base =
    email.split("@")[0].toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 20) ||
    "user";
  let username = base;
  for (let i = 1; await db.user.findUnique({ where: { username } }); i++) {
    username = `${base}${i}`;
  }
  return username;
}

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
    return db.user.create({
      data: { email: user.email, emailVerified: user.emailVerified, username },
    });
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
    }),
    Credentials({
      credentials: {
        email: { type: "email" },
        password: { type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;

        const user = await db.user.findUnique({
          where: { email: credentials.email as string },
        });

        if (!user?.passwordHash) return null;

        const valid = await bcrypt.compare(
          credentials.password as string,
          user.passwordHash
        );

        return valid ? user : null;
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.username = (user as { username?: string }).username ?? "";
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

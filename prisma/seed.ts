import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();

async function main() {
  const user = await db.user.upsert({
    where: { email: "demo@liens.app" },
    update: {},
    create: {
      email: "demo@liens.app",
      username: "demo",
      displayName: "Demo User",
      bio: "Ceci est un compte de démonstration.",
      passwordHash: await bcrypt.hash("demo1234", 10),
      theme: "default",
      isAdmin: true,
      links: {
        create: [
          { title: "Mon site", url: "https://exemple.fr", position: 0 },
          { title: "GitHub", url: "https://github.com", position: 1 },
          { title: "Twitter / X", url: "https://x.com", position: 2 },
        ],
      },
    },
  });

  console.log(`Seed: utilisateur créé → ${user.username}`);
}

main()
  .catch(console.error)
  .finally(() => db.$disconnect());

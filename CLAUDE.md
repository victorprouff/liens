# liens.app — Guide développeur

Application de page de liens (type Linktree) — Next.js 15, Auth.js v5, Prisma, PostgreSQL, Tailwind CSS.

## Lancer en local

```bash
cp .env.example .env        # remplir AUTH_SECRET (openssl rand -base64 32)
docker compose -f docker-compose.dev.yml up -d   # PostgreSQL (5433) + Mailpit
npm install
npm run db:push && npm run db:seed
npm run dev
# App    → http://localhost:3000
# Emails → http://localhost:8025 (Mailpit)
```

Compte démo : `demo@liens.app` / `demo1234`

## Stack

| Couche | Techno |
|--------|--------|
| Framework | Next.js 15 (App Router, Turbopack) |
| Auth | Auth.js v5 — passkeys (SimpleWebAuthn, `src/lib/webauthn.ts`) + credentials ; mot de passe oublié par email |
| ORM | Prisma 7 + PostgreSQL 16 (driver adapter `@prisma/adapter-pg`) |
| UI | Tailwind CSS + dnd-kit (drag & drop) |
| Validation | Zod |
| Deploy | Docker multi-stage (standalone) |

## Structure

```
src/
├── app/
│   ├── (auth)/login|register|forgot-password|reset-password
│   ├── dashboard/links|appearance|analytics
│   ├── api/links|profile|track|auth
│   └── [username]/             # page publique
├── components/auth|dashboard|profile
└── lib/auth.ts|db.ts|themes.ts|utils.ts
```

## Commandes utiles

```bash
npm run db:studio    # Prisma Studio
npm run db:migrate   # migrations (prod)
npm run build        # build production
```

## Thèmes

6 thèmes dans `src/lib/themes.ts` : `default`, `dark`, `sunset`, `forest`, `ocean`, `minimal`.

## Variables d'environnement

Voir `.env.example`. En dev, `EMAIL_SERVER_HOST=localhost:1025` pointe sur Mailpit.

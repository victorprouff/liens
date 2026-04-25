# liens.app

Alternative open source et éthique à Linktree. Une page de liens simple, rapide, sans tracking tiers et self-hostable.

## Fonctionnalités

- **Page de liens publique** sur `username.liens.app` (SaaS) ou `votre-domaine.com/username` (self-hosted)
- **Authentification** par magic link (email) ou email / mot de passe
- **Dashboard** : ajout, suppression et réorganisation des blocs par drag & drop
- **Preview live** mobile et bureau dans l'interface d'édition (liens et apparence)
- **Personnalisation** : nom, titre professionnel, bio en Markdown, avatar (upload ou URL), 6 thèmes visuels
- **Blocs riches** : liens, séparateurs, horaires d'ouverture, previews vidéo et audio embarquées
- **Analytics** : nombre de clics par lien
- **Upload d'avatar** : stockage local, volume Docker persistant
- **Self-hostable** : déploiement en une commande avec Docker Compose

## Stack

| Couche | Technologie |
|--------|-------------|
| Framework | Next.js 15 (App Router) |
| Auth | Auth.js v5 — magic link + credentials |
| ORM | Prisma 6 + PostgreSQL 16 |
| UI | Tailwind CSS + dnd-kit |
| Validation | Zod |
| Déploiement | Docker multi-stage (standalone) |

## Types de blocs

| Type | Description |
|------|-------------|
| **Lien** | Bouton cliquable avec tracking des clics |
| **Séparateur** | Ligne de section avec texte optionnel |
| **Horaires** | Tableau d'ouverture par jour, badge Ouvert/Fermé en temps réel, créneaux multiples |
| **Preview vidéo** | YouTube / Vimeo — miniature → lecteur embarqué au clic |
| **Preview audio** | Spotify / Deezer — pochette → lecteur 352px au clic · Qobuz — pochette + lien |

## Démarrage rapide (self-hosted)

### Prérequis

- Docker et Docker Compose
- Un serveur avec un nom de domaine (optionnel pour les tests en local)

### Installation

```bash
git clone https://github.com/victorprouff/liens
cd liens

# Copier et remplir les variables d'environnement
cp .env.example .env
```

Éditer `.env` :

```env
DATABASE_URL="postgresql://liens:MOT_DE_PASSE@db:5432/liens"
AUTH_SECRET="$(openssl rand -base64 32)"
AUTH_URL="https://votre-domaine.com"
EMAIL_SERVER_HOST="votre-serveur-smtp"
EMAIL_SERVER_PORT="587"
EMAIL_SERVER_USER="user@votre-domaine.com"
EMAIL_SERVER_PASSWORD="mot-de-passe-smtp"
EMAIL_FROM="noreply@votre-domaine.com"
NEXT_PUBLIC_APP_URL="https://votre-domaine.com"
MULTI_TENANT="false"
```

```bash
# Lancer l'application
docker compose up -d

# Créer les tables (premier démarrage)
docker compose exec app npx prisma db push
```

L'application est disponible sur le port `3000`. En self-hosted, créez votre compte via le magic link lors de la première connexion — l'inscription est automatiquement fermée ensuite.

## Développement local

```bash
# Dépendances
npm install

# Infrastructure locale (PostgreSQL + Mailpit)
docker compose -f docker-compose.dev.yml up -d

# Variables d'environnement
cp .env.example .env
# Remplir AUTH_SECRET : openssl rand -base64 32

# Base de données + données de démo
npm run db:push
npm run db:seed

# Serveur de développement
npm run dev
```

| Service | URL |
|---------|-----|
| Application | http://localhost:3000 |
| Emails (Mailpit) | http://localhost:8025 |
| Prisma Studio | `npm run db:studio` |

Compte de démonstration : `demo@liens.app` / `demo1234`

## Variables d'environnement

| Variable | Description | Défaut |
|----------|-------------|--------|
| `DATABASE_URL` | URL de connexion PostgreSQL | — |
| `AUTH_SECRET` | Clé secrète Auth.js (`openssl rand -base64 32`) | — |
| `AUTH_URL` | URL publique de l'application | — |
| `EMAIL_SERVER_HOST` | Hôte SMTP | — |
| `EMAIL_SERVER_PORT` | Port SMTP | `587` |
| `EMAIL_SERVER_USER` | Utilisateur SMTP | — |
| `EMAIL_SERVER_PASSWORD` | Mot de passe SMTP | — |
| `EMAIL_FROM` | Adresse d'expédition | — |
| `NEXT_PUBLIC_APP_URL` | URL publique (utilisée dans les liens et le routing subdomain) | — |
| `MULTI_TENANT` | `true` = SaaS (inscriptions ouvertes, routing subdomain) / `false` = self-hosted | `false` |
| `BIO_MAX_LENGTH` | Longueur maximale de la bio en caractères | `600` |
| `UPLOAD_DIR` | Dossier de stockage des avatars uploadés | `./uploads` |
| `AVATAR_MAX_SIZE_MB` | Taille maximale des avatars en Mo | `2` |

## Mode SaaS (MULTI_TENANT)

Avec `MULTI_TENANT=true` :

- Les inscriptions sont ouvertes à tous
- Les pages publiques sont servies sur `username.liens.app`
- Un wildcard DNS `*.liens.app → serveur` est requis
- `NEXT_PUBLIC_APP_URL` doit pointer vers le domaine racine (ex : `https://liens.app`)

Avec `MULTI_TENANT=false` (self-hosted) :

- Seul le premier compte peut être créé (propriétaire de l'instance)
- Les pages publiques sont servies sur `votre-domaine.com/username`

## Thèmes

6 thèmes disponibles : **Default**, **Dark**, **Sunset**, **Forest**, **Ocean**, **Minimal**.

## Roadmap

**V2**
- Domaine personnalisé avec certificat SSL automatique
- Analytics enrichis (provenance, device, courbes temporelles)
- Thèmes avancés et personnalisation des couleurs
- Liens programmés (actif / inactif selon des dates)
- Suppression du branding "liens.app"

**V3**
- Collecte d'emails intégrée
- Pages multilingues
- Génération statique des pages publiques

## Licence

MIT

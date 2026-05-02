# liens.app

Alternative open source et éthique à Linktree. Une page de liens simple, rapide, sans tracking tiers et self-hostable.

## Fonctionnalités

- **Page d'accueil** de présentation avec carousel de cas d'usages, aperçu des thèmes et mode sombre (SaaS uniquement — redirige en self-hosted)
- **Page de liens publique** sur `username.liens.app` (SaaS) ou `votre-domaine.com/username` (self-hosted)
- **Authentification** par magic link (email), email / mot de passe, ou inscription classique via `/register`
- **Dashboard** : 6 types de blocs, drag & drop, preview live mobile/bureau
- **Personnalisation** : nom, titre professionnel, bio en Markdown, avatar (upload JPG/PNG/WebP/GIF/SVG ou URL), 6 thèmes visuels
- **Blocs riches** : liens, séparateurs, horaires, adresse, réseaux sociaux, previews vidéo et audio
- **Favicon automatique** : icônes SVG inline pour 25+ services connus, proxy HTML pour les autres — zéro appel à un tiers
- **Multilingue** : interface en français, anglais, espagnol, allemand et italien — détection automatique via le navigateur
- **Analytics** : nombre de clics par lien
- **Self-hostable** : déploiement en une commande avec Docker Compose
- **Éthique** : aucun tracker, aucune police Google, cartes OpenStreetMap

## Stack

| Couche | Technologie |
|--------|-------------|
| Framework | Next.js 15 (App Router) |
| Auth | Auth.js v5 — magic link + credentials |
| ORM | Prisma 6 + PostgreSQL 16 |
| UI | Tailwind CSS + dnd-kit |
| Validation | Zod |
| i18n | next-intl (fr / en / es / de / it) |
| Déploiement | Docker + Docker Compose |

## Types de blocs

| Type | Description |
|------|-------------|
| **Lien** | Bouton cliquable avec favicon automatique et tracking des clics |
| **Séparateur** | Ligne de section avec texte optionnel |
| **Horaires** | Tableau d'ouverture par jour, badge Ouvert/Fermé en temps réel, multi-créneaux (max 3/jour) |
| **Adresse** | Adresse formatée + lien OpenStreetMap auto-généré + téléphone cliquable |
| **Réseaux sociaux** | Rangée d'icônes — 16 plateformes, mode couleur ou noir & blanc |
| **Preview vidéo** | YouTube / Vimeo — 3 modes : désactivé · miniature 48×48 · lecteur embarqué plein |
| **Preview audio** | Spotify / Deezer / Qobuz — 3 modes : désactivé · miniature 48×48 · pochette + lecteur |

### Réseaux sociaux supportés

YouTube · Instagram · TikTok · Facebook · X · Snapchat · Bluesky · Mastodon · LinkedIn · GitHub · Discord · Twitch · Threads · Pinterest · WhatsApp · Telegram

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
POSTGRES_PASSWORD="$(openssl rand -hex 24)"
AUTH_SECRET="$(openssl rand -base64 32)"
AUTH_URL="https://votre-domaine.com"
EMAIL_SERVER_HOST="votre-serveur-smtp"
EMAIL_SERVER_PORT="587"
EMAIL_SERVER_USER="user@votre-domaine.com"
EMAIL_SERVER_PASSWORD="mot-de-passe-smtp"
EMAIL_FROM="noreply@votre-domaine.com"
NEXT_PUBLIC_APP_URL="https://votre-domaine.com"
UPLOAD_DIR="/app/uploads"
MULTI_TENANT="false"
```

> `POSTGRES_PASSWORD` doit être généré avec `openssl rand -hex 24` (caractères hexadécimaux uniquement — évite les caractères spéciaux qui casseraient l'URL de connexion PostgreSQL).

```bash
# Lancer l'application (migrations appliquées automatiquement au démarrage)
docker compose up -d
```

L'application est disponible sur le port `3000`. En self-hosted, créez votre compte via `/register` ou le magic link lors de la première connexion — l'inscription est automatiquement fermée ensuite.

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
| `POSTGRES_PASSWORD` | Mot de passe PostgreSQL (`openssl rand -hex 24`) | — |
| `AUTH_SECRET` | Clé secrète Auth.js (`openssl rand -base64 32`) | — |
| `AUTH_URL` | URL publique de l'application | — |
| `EMAIL_SERVER_HOST` | Hôte SMTP | — |
| `EMAIL_SERVER_PORT` | Port SMTP | `587` |
| `EMAIL_SERVER_USER` | Utilisateur SMTP | — |
| `EMAIL_SERVER_PASSWORD` | Mot de passe SMTP | — |
| `EMAIL_FROM` | Adresse d'expédition | — |
| `NEXT_PUBLIC_APP_URL` | URL publique (routing subdomain + liens) | — |
| `MULTI_TENANT` | `true` = SaaS / `false` = self-hosted | `false` |
| `BIO_MAX_LENGTH` | Longueur maximale de la bio | `600` |
| `UPLOAD_DIR` | Dossier de stockage des avatars uploadés (à définir explicitement en prod) | `./uploads` |
| `AVATAR_MAX_SIZE_MB` | Taille maximale des avatars en Mo (JPG, PNG, WebP, GIF, SVG) | `2` |

## Mode SaaS (MULTI_TENANT)

Avec `MULTI_TENANT=true` :
- Inscriptions ouvertes à tous
- Pages publiques sur `username.liens.app`
- Wildcard DNS `*.liens.app → serveur` requis
- `NEXT_PUBLIC_APP_URL` doit pointer vers le domaine racine

Avec `MULTI_TENANT=false` (self-hosted) :
- Seul le premier compte peut être créé (propriétaire de l'instance)
- Pages publiques sur `votre-domaine.com/username`
- La page d'accueil redirige vers `/login` (visiteur) ou `/dashboard` (connecté)
- Le lien "Créer un compte" et la page `/register` sont masqués/inaccessibles une fois le premier compte créé

## Thèmes

6 thèmes disponibles : **Default**, **Dark**, **Sunset**, **Forest**, **Ocean**, **Minimal**.

## Administration (self-hosted)

Une page `/dashboard/admin` est disponible pour les comptes marqués `isAdmin = true` en base de données.

| Fonctionnalité | Description |
|---|---|
| **Stats** | Total utilisateurs, inscrits ce mois, comptes premium |
| **Recherche** | Par nom d'utilisateur, email, date d'inscription, statut |
| **Toggle Premium** | Active / retire le statut premium sur un compte |
| **Toggle Admin** | Délègue ou retire les droits d'administration |
| **Suspendre / Réactiver** | Masque la page publique sans supprimer le compte |
| **Supprimer** | Suppression définitive du compte et de ses données |

Le premier compte admin doit être défini manuellement (Prisma Studio ou seed) :

```bash
npm run db:studio   # modifier isAdmin = true sur votre compte
```

## Roadmap

**V2**
- Domaine personnalisé avec certificat SSL automatique
- Analytics enrichis (provenance, device, courbes temporelles)
- Thèmes avancés et personnalisation des couleurs
- Liens programmés (actif / inactif selon des dates)
- Suppression du branding "liens.app"

**V3**
- Collecte d'emails intégrée
- Génération statique des pages publiques

## Licence

[AGPL-3.0](LICENSE) — le code source de toute instance déployée (y compris en SaaS) doit rester accessible.

# liens.app

An open source, privacy-respecting alternative to Linktree. A simple, fast, self-hostable links page — no third-party tracking.

## Features

- **Landing page** with username claim input, use case carousel, theme preview and dark mode (SaaS only — redirects in self-hosted mode)
- **Public links page** at `username.liens.app` (SaaS) or `your-domain.com/username` (self-hosted)
- **Authentication** with passkeys (Face ID, Touch ID, fingerprint, Windows Hello, Bitwarden / 1Password…, including browser autofill) or email / password, with a "forgot password" email; classic sign-up at `/register` with username pre-selection
- **Account settings**: change email, change/set password, export data (JSON), import data, delete account (GDPR right to erasure + portability)
- **Feedback system**: users submit bug reports and feature requests with threaded conversation — admin replies from the interface, emails sent both ways
- **Guided start**: 3 questions after sign-up (who the page is for, links, look) create the page, then show where to share it
- **Dashboard**: 7 block types, drag & drop, live mobile/desktop preview
- **Customisation**: display name, tagline, Markdown bio, avatar (upload JPG/PNG/WebP/GIF/SVG, auto-compressed to WebP ≤512px, or URL), 9 visual themes (default: Sunset)
- **Rich blocks**: links, separators, opening hours, address, social networks, video and audio previews
- **Automatic favicon**: inline SVG icons for 25+ known services, HTML proxy for others — zero third-party calls
- **Multilingual**: UI in French, English, Spanish, German and Italian — auto-detected from the browser
- **Analytics**: page visits (QR code scans, Instagram, Google… for Premium), clicks per link, click rate
- **Onboarding**: "Get started" checklist on the Links page until the page is complete
- **Link previews**: generated preview image per page (photo, name, links, theme colours) for WhatsApp, iMessage, social networks
- **Share page**: copy your page URL and download a QR code (SVG for print, PNG for screens) — for tables, shop windows, flyers
- **Local SEO**: public pages with an address or opening hours block publish schema.org `LocalBusiness` data (address, phone, opening hours)
- **Custom 404 page**: branded error page with a joke and a redirect button (dashboard or home depending on auth state)
- **Self-hostable**: one-command deployment with Docker Compose
- **Privacy-first**: no trackers, no Google Fonts, OpenStreetMap for maps

## Stack

| Layer | Technology |
|-------|------------|
| Framework | Next.js 15 (App Router) |
| Auth | Auth.js v5 — passkeys (SimpleWebAuthn) + credentials |
| ORM | Prisma 7 + PostgreSQL 16 |
| UI | Tailwind CSS + dnd-kit |
| Validation | Zod |
| i18n | next-intl (fr / en / es / de / it) |
| Deployment | Docker + Docker Compose |

## Block types

| Type | Description |
|------|-------------|
| **Link** | Clickable button with automatic favicon and click tracking |
| **Separator** | Section divider with optional label |
| **Opening hours** | Day-by-day schedule, real-time Open/Closed badge in the business's time zone, multiple slots (up to 3/day, past midnight allowed), exceptional closures *(★ premium)* |
| **Address** | Formatted address + auto-generated OpenStreetMap link + clickable phone number |
| **Social networks** | Icon row — 16 platforms, colour or black & white mode |
| **Video preview** | YouTube / Vimeo — 3 modes: disabled · 48×48 thumbnail · full embedded player |
| **Audio preview** | Spotify / Deezer / Qobuz — 3 modes: disabled · 48×48 thumbnail · cover + player |
| **Save contact** | Button that downloads a contact card (vCard) with photo, phone, email and address |
| **Announcement** *(★ premium)* | Highlighted message (theme colours or alert banner), optionally shown only between two dates |
| **File / Menu** *(★ premium)* | Upload an image or PDF (restaurant menu, price list…) — images open in a full-screen lightbox modal, PDFs open in a new tab. Max 10 MB (image) / 15 MB (PDF). |

### Supported social networks

YouTube · Instagram · TikTok · Facebook · X · Snapchat · Bluesky · Mastodon · LinkedIn · GitHub · Discord · Twitch · Threads · Pinterest · WhatsApp · Telegram

## Quick start (self-hosted)

### Prerequisites

- Docker and Docker Compose
- A server with a domain name (optional for local testing)

### Installation

```bash
git clone https://github.com/victorprouff/liens
cd liens

# Copy and fill in environment variables
cp .env.example .env
```

Edit `.env`:

```env
POSTGRES_PASSWORD="$(openssl rand -hex 24)"
AUTH_SECRET="$(openssl rand -base64 32)"
AUTH_URL="https://your-domain.com"
EMAIL_SERVER_HOST="your-smtp-server"
EMAIL_SERVER_PORT="587"
EMAIL_SERVER_USER="user@your-domain.com"
EMAIL_SERVER_PASSWORD="smtp-password"
EMAIL_FROM="noreply@your-domain.com"
APP_URL="https://your-domain.com"
UPLOAD_DIR="/app/uploads"
MULTI_TENANT="false"
```

> `POSTGRES_PASSWORD` must be generated with `openssl rand -hex 24` (hexadecimal characters only — avoids special characters that would break the PostgreSQL connection URL).

```bash
# Start the application (migrations applied automatically on startup)
docker compose up -d
```

The application is available on port `3000`. In self-hosted mode, create your account via `/register` on first launch — registration is automatically closed afterwards.

## Local development

```bash
# Dependencies
npm install

# Local infrastructure (PostgreSQL + Mailpit)
docker compose -f docker-compose.dev.yml up -d

# Environment variables
cp .env.example .env
# Fill in AUTH_SECRET: openssl rand -base64 32

# Database + demo data
npm run db:push
npm run db:seed

# Development server
npm run dev
```

| Service | URL |
|---------|-----|
| Application | http://localhost:3000 |
| Emails (Mailpit) | http://localhost:8025 |
| Prisma Studio | `npm run db:studio` |

Demo account: `demo@liens.app` / `demo1234`

## Environment variables

| Variable | Description | Default |
|----------|-------------|---------|
| `POSTGRES_PASSWORD` | PostgreSQL password (`openssl rand -hex 24`) | — |
| `AUTH_SECRET` | Auth.js secret key (`openssl rand -base64 32`) | — |
| `AUTH_URL` | Public application URL | — |
| `EMAIL_SERVER_HOST` | SMTP host | — |
| `EMAIL_SERVER_PORT` | SMTP port | `587` |
| `EMAIL_SERVER_USER` | SMTP username | — |
| `EMAIL_SERVER_PASSWORD` | SMTP password | — |
| `EMAIL_FROM` | Sender address | — |
| `APP_URL` | Public URL (subdomain routing + links), read at runtime | — |
| `MULTI_TENANT` | `true` = SaaS / `false` = self-hosted | `false` |
| `BIO_MAX_LENGTH` | Maximum bio length | `600` |
| `UPLOAD_DIR` | Avatar upload directory (set explicitly in production) | `./uploads` |
| `AVATAR_MAX_SIZE_MB` | ~~Maximum avatar size~~ — unused, input limit is hardcoded (10 MB avatar / 15 MB background). Uploads are auto-compressed to WebP. | — |
| `CONTACT_EMAIL` | Contact email shown on the `/privacy` page (required for GDPR compliance) | — |
| `UMAMI_URL` | Umami instance URL (or its script URL). If set, the marketing pages (home, Premium, legal, signup) are measured; the dashboard and public pages never are. The tracker and events are proxied through `/api/stats` (IP truncated). Read at runtime. `NEXT_PUBLIC_UMAMI_URL` still works as a fallback | — |
| `UMAMI_WEBSITE_ID` | Umami website ID — required alongside `UMAMI_URL` | — |
| `LEGAL_PUBLISHER_NAME` / `LEGAL_PUBLISHER_DETAILS` / `LEGAL_PUBLISHER_ADDRESS` | Publisher shown on the `/legal` page (company name, legal form / registration, address) | — |
| `LEGAL_PUBLICATION_DIRECTOR` | Publication director shown on `/legal` | — |
| `LEGAL_HOST_NAME` / `LEGAL_HOST_ADDRESS` | Hosting provider shown on `/legal` | — |
| `PAYMENTS_ENABLED` | `true` to turn on the Paddle checkout (SaaS only) — until then `/premium` shows a "coming soon" call to action | `false` |
| `PADDLE_ENV` | `sandbox` or `production`. In sandbox, only admins see the checkout | `sandbox` |
| `PADDLE_CLIENT_TOKEN` | Paddle client-side token (Paddle.js) | — |
| `PADDLE_PRICE_MONTHLY` / `PADDLE_PRICE_YEARLY` | Paddle price IDs (`pri_…`) | — |
| `PADDLE_API_KEY` | Paddle API key (customer portal, cancellation on account deletion) | — |
| `PADDLE_WEBHOOK_SECRET` | Secret key of the Paddle notification destination | — |
| `ADMIN_NOTIFY_EMAIL` | Email address for admin notifications (account creation, account deletion, new feedback, user replies) — falls back to `CONTACT_EMAIL` | — |


### Dev / staging environment

`docker-compose.staging.yml` is the stack for the `develop` branch: the same app and database as `docker-compose.yml`, plus [Mailpit](https://mailpit.axllent.org/), which catches every email the app sends (web UI on port 8025). Use a separate database, Paddle sandbox credentials and `APP_URL` set to the dev domain.

## SaaS mode (MULTI_TENANT)

With `MULTI_TENANT=true`:
- Open registration for everyone
- Public pages at `username.liens.app`
- Wildcard DNS `*.liens.app → server` required (in addition to `@` and `www` A records)
- `APP_URL` must point to the root domain
- Profile URLs in the dashboard, sitemap and OpenGraph metadata automatically use the subdomain format

> **Note for `.app` domains:** if DNSSEC is enabled on your registrar without DS records published to the registry, all DNS queries will return `SERVFAIL`. Disable DNSSEC or configure it properly before pointing your domain to the server.

With `MULTI_TENANT=false` (self-hosted):
- Only the first account can be created (instance owner)
- Public pages at `your-domain.com/username`
- The landing page redirects to `/login` (visitor) or `/dashboard` (logged in)
- The "Create an account" link and `/register` page are hidden/inaccessible once the first account exists

### Custom domains (Premium)

Premium users can serve their page on their own domain (Share tab). They create a `CNAME` to `liens.app` (or an `A` record to the server for an apex domain) plus a `TXT _liens.<domain>` record proving ownership. Once the DNS checks out, the app writes a Traefik route for the domain into Traefik's dynamic configuration folder; Traefik picks it up and issues a Let's Encrypt certificate (HTTP-01). When the page answers over HTTPS, the domain becomes active and `username.liens.app` redirects to it (permanent redirect, `?src=qr` kept).

Server setup: `docker-compose.yml` already holds defaults for a Dokploy Compose deployment, so nothing needs to be set there. It mounts `/etc/dokploy/traefik/dynamic` on `/traefik-dynamic` and tells Traefik to reach the app at `http://<compose project>-app-1:3000` on `dokploy-network`. Overrides:

| Variable | Default |
|----------|---------|
| `TRAEFIK_DYNAMIC_DIR` | `/etc/dokploy/traefik/dynamic` (host folder; set `traefik_routes` to use an unused volume when self-hosting without Traefik) |
| `CUSTOM_DOMAINS_TRAEFIK_DIR` | `/traefik-dynamic` (inside the container) |
| `CUSTOM_DOMAINS_UPSTREAM` | `http://${COMPOSE_PROJECT_NAME}-app-1:3000` |
| `CUSTOM_DOMAINS_CERT_RESOLVER` | `letsencrypt` |
| `CUSTOM_DOMAINS_ENTRYPOINTS` | `web,websecure` |
| `CUSTOM_DOMAINS_TARGET` | `APP_URL` hostname (CNAME target shown to users) |

Custom domains are only active with `MULTI_TENANT=true`.

Route files are named `liens-domain-<domain>.yml` and removed when the domain or the account is deleted. Without `CUSTOM_DOMAINS_TRAEFIK_DIR`, no route is written and the domain activates as soon as it answers over HTTPS (TLS handled elsewhere, e.g. a CDN).

## Themes

### Free themes

| Theme | Style |
|-------|-------|
| **Default** | Light gray background, white cards |
| **Dark** | Slate gradient, frosted-glass cards |
| **Sunset** *(default)* | Warm orange-to-pink gradient, translucent cards |
| **Forest** | Soft green-to-emerald gradient, translucent cards |
| **Ocean** | Sky-to-cyan gradient, translucent cards |
| **Chocolat** | Dark chocolate — deep stone-to-amber gradient, amber-tinted cards |
| **Chocolat Noir** | Intense near-black with subtle warm accents |
| **Chocolat au Lait** | Creamy beige gradient, translucent cards, warm tones |
| **Minimal** | Clean zinc background, white cards, black/white button inversion |

### Premium themes

| Theme | Style |
|-------|-------|
| **Nuit** | Deep violet-to-indigo gradient, frosted-glass cards |
| **Rose** | Soft rose-to-pink gradient, translucent cards |
| **Aurora** | Teal-to-emerald-to-purple gradient, frosted-glass cards |
| **Sable** | Warm amber-to-yellow gradient, translucent cards |
| **Écarlate** | Deep red-to-rose gradient, frosted-glass cards |
| **Custom** *(★)* | Full control — background colour, background image (upload or URL, auto-compressed to WebP), text colour, button colour, custom CSS. Header section displayed in a frosted-glass card when a background image is set. |

## Administration (self-hosted)

A `/dashboard/admin` page is available for accounts marked `isAdmin = true` in the database.

| Feature | Description |
|---------|-------------|
| **Stats** | Active users, registered this month, premium accounts, deleted accounts (total + this month) |
| **Languages** | Language breakdown of registered users |
| **Search** | By username, email, registration date, status |
| **Toggle Premium** | Enable / remove premium status on an account |
| **Toggle Admin** | Grant or revoke administration rights |
| **Suspend / Reactivate** | Hides the public page without deleting the account |
| **Delete** | Permanently delete an account and all its data |

The first admin account must be set manually (Prisma Studio or seed):

```bash
npm run db:studio   # set isAdmin = true on your account
```

## Business model

liens.app uses an **open-core SaaS model**:

- **Self-hosted**: all features, including all premium features, forever free.
- **SaaS (liens.app)**: free tier with core features; premium subscription unlocks advanced features.

The premium plan funds the project. Self-hosters get everything as a thank-you for running their own infrastructure.

## Premium features

### Already implemented
- [x] `isPremium` flag on User model, togglable from admin panel
- [x] "Made with liens.app" branding hidden on public pages for premium users

### Infrastructure (required before feature rollout)
- [ ] Feature-flag helper (`isPremiumUser()`) to gate features in Server Actions and API routes
- [x] Upgrade CTA in the dashboard for free users (banner / locked UI hints)
- [x] Payment integration (Paddle Billing, Merchant of Record) — checkout, webhooks, customer portal

### Paddle setup

1. Create a product (tax category *SaaS*) with a monthly and a yearly price.
2. Create a client-side token and an API key (Developer tools → Authentication).
3. Add a notification destination to `https://<your-domain>/api/paddle/webhook` with the `subscription.*` events, and copy its secret key.
4. Fill the `PADDLE_*` variables (read at runtime: no rebuild needed, a restart is enough), set `PAYMENTS_ENABLED=true`, and test with `PADDLE_ENV=sandbox` (checkout visible to admins only) before switching to `production`.

Webhooks keep `User.isPremium` in sync: `active`, `trialing` and `past_due` give Premium; `paused` and `canceled` remove it (a premium theme falls back to the default one). Deleting an account cancels its subscription immediately.
- [x] Pricing page (`/premium`), terms of sale (`/terms`) and legal notice (`/legal`)

### Phase 1 — Personalisation ✅ Complete
- [x] **Additional premium themes** — 5 exclusive themes (Nuit, Rose, Aurora, Sable, Écarlate)
- [x] **Custom colours** — background colour, text colour, and button colour pickers
- [x] **Custom CSS** — free-form CSS injection for full control
- [x] **Background image** — URL-based background image with automatic frosted-glass header overlay

### Phase 2 — Content & blocks ✅ Complete
- [x] **File / Menu block** — attach a PDF or image (restaurant menus, price lists, …). Images open in a full-screen lightbox; PDFs open in a new tab. Non-premium users see the block grayed out in their dashboard and it is hidden on the public page.
- [x] **Event block** — list events (concerts, shows) with date, venue, description and ticket link, optionally synced from an iCal feed or HelloAsso
- [x] **Scheduled links** — set a start and/or end date for any link (promotions, launches, …)

### Phase 3 — Growth & analytics ✅ Complete
- [x] **Advanced analytics** — visit sources (QR scans, social apps, sites), device breakdown, visitors' country, click time series, weekday × hour grid, CSV export
- [x] **Remove branding** — the "liens.app" footer is hidden by default on Premium pages, with a toggle in Appearance to keep it
- [x] **Custom domain** — use `links.yourdomain.com` instead of `liens.app/username`

### Phase 4 — Later
- [x] **Contact form** — visitors send a message from the page, read in the dashboard (CSV export)
- [x] **Fast public pages** — public pages are cached and refreshed as soon as the owner changes something (replaces the planned static generation)

Dropped: a newsletter-style email collection (consent, unsubscribe and export to a mailing tool are too much to manage for a non-technical audience; the contact form covers the main need).

## Roadmap (free / self-hosted)

- More block types, based on community feedback

Visitors' country comes from the [DB-IP](https://db-ip.com) "IP to Country Lite" database (CC BY 4.0), read locally: no outside request, and the IP address is never stored.

## Licence

[AGPL-3.0](LICENSE) — the source code of any deployed instance (including SaaS) must remain publicly accessible.

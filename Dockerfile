# Multi-stage build: the final image only holds the standalone server
# (output: "standalone" in next.config.ts), its static files and the Prisma
# CLI used at start-up, instead of every dependency (dev ones included).

# ── 1. Dependencies ──────────────────────────────────────────────────────────
FROM node:22-alpine AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app
COPY package*.json .npmrc ./
RUN npm ci

# ── 2. Build ─────────────────────────────────────────────────────────────────
FROM node:22-alpine AS builder
RUN apk add --no-cache libc6-compat
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npx prisma generate && npx next build

# ── 3. Prisma CLI (schema sync at start-up), installed on its own ────────────
FROM node:22-alpine AS prisma-cli
COPY package.json /tmp/package.json
WORKDIR /prisma-cli
# Empty folder: only the Prisma CLI (same version as package.json) is installed.
RUN npm install --no-save --no-package-lock --no-audit --no-fund \
      "prisma@$(node -p "require('/tmp/package.json').devDependencies.prisma")"

# ── 4. Runtime ───────────────────────────────────────────────────────────────
FROM node:22-alpine AS runner
# su-exec: drops root after the permission fixes of entrypoint.sh.
# acl: setfacl, to let the app write into the Traefik folder shared with Dokploy.
RUN apk add --no-cache libc6-compat su-exec acl
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME="0.0.0.0"

# The app runs as "liens" (uid/gid 10001, unlikely to match a host account).
# The container starts as root only to fix the permissions of the volumes
# (see entrypoint.sh), then the Prisma CLI and Node run as "liens".
RUN addgroup -S -g 10001 liens && adduser -S -D -u 10001 -G liens -h /home/liens liens
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/prisma.config.ts ./prisma.config.ts
# Country database read from disk by lib/geo.ts: copied explicitly in case
# Next's file tracing stops picking it up.
COPY --from=builder /app/node_modules/@ip-location-db/dbip-country-mmdb/dbip-country.mmdb ./node_modules/@ip-location-db/dbip-country-mmdb/dbip-country.mmdb
COPY --from=prisma-cli /prisma-cli/node_modules /prisma-cli/node_modules
COPY entrypoint.sh ./entrypoint.sh
# Code stays owned by root (read-only for the app); only the Next cache and
# the uploads folder are writable. A fresh "uploads" volume inherits this owner.
RUN mkdir -p /app/.next/cache /app/uploads \
 && chown liens:liens /app/.next/cache /app/uploads

EXPOSE 3000
CMD ["sh", "./entrypoint.sh"]

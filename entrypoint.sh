#!/bin/sh
set -e

APP_USER=liens

if [ "$(id -u)" = "0" ]; then
  # 1. Uploads: volumes created by older images (run as root) hold files owned
  #    by root. Given to the app user once; later starts find nothing to change.
  if [ -d /app/uploads ] && [ -n "$(find /app/uploads ! -user "$APP_USER" -print -quit)" ]; then
    echo "entrypoint: attribution de /app/uploads à $APP_USER"
    chown -R "$APP_USER:$APP_USER" /app/uploads
  fi

  # 2. Traefik routes (custom domains): the folder is shared with Dokploy and
  #    Traefik, so its owner is left alone; an ACL only adds write access for
  #    the app user (uid 10001).
  #    (setfacl is idempotent; busybox "test -w" ignores ACLs, so no test.)
  dir="${CUSTOM_DOMAINS_TRAEFIK_DIR:-}"
  if [ -n "$dir" ] && [ -d "$dir" ] && [ "$(stat -c %U "$dir")" != "$APP_USER" ]; then
    if ! setfacl -m "u:$APP_USER:rwx" "$dir"; then
      echo "entrypoint: ATTENTION, impossible de donner à $APP_USER (uid 10001) le droit d'écriture sur $dir : les routes des domaines personnalisés ne pourront pas être écrites." >&2
    fi
  fi

  # 3. Restart this script as the app user: Prisma and Node never run as root.
  exec su-exec "$APP_USER:$APP_USER" sh "$0" "$@"
fi

# Sync the database schema (same as before: prisma db push at every start).
NODE_PATH=/prisma-cli/node_modules node /prisma-cli/node_modules/prisma/build/index.js db push
exec node server.js

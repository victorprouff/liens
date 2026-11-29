#!/bin/sh
set -e
# Sync the database schema (same as before: prisma db push at every start).
NODE_PATH=/prisma-cli/node_modules node /prisma-cli/node_modules/prisma/build/index.js db push
exec node server.js

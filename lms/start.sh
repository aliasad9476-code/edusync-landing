#!/bin/sh
set -eu
cd "$(dirname "$0")"
if [ ! -f node_modules/mysql2/package.json ]; then npm ci; fi
if [ ! -f .env ]; then node scripts/setup.js; fi
node scripts/doctor.js
exec node server/index.js

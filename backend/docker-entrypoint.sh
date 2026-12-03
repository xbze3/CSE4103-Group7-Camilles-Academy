#!/bin/sh
# Brings the database schema up to date, then runs the given command (the API by default).
# Migrations are safe to run on every start: Knex only applies the ones not yet applied.
set -e
echo "Applying database migrations..."
npx knex migrate:latest
exec "$@"

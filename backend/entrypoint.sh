#!/bin/sh
set -e

if [ "${RUN_DB_MIGRATIONS:-true}" = "true" ]; then
  echo "Running database migrations..."
  flask --app wsgi:app db upgrade || {
    echo "Migration upgrade failed; attempting schema initialization if needed..."
    exit 1
  }
fi

if [ "${RUN_DB_SEED:-true}" = "true" ]; then
  echo "Ensuring initial business catalog seed data..."
  python -m app.seed
fi

exec "$@"

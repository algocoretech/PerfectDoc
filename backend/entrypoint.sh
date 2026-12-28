#!/bin/sh
set -e

if [ "${RUN_DB_MIGRATIONS:-true}" = "true" ]; then
  echo "Running Alembic database migrations..."
  if ! flask --app wsgi:app db upgrade; then
    echo "ERROR: Alembic database migration failed. Aborting backend startup to protect schema integrity." >&2
    exit 1
  fi
  echo "Active Alembic revision:"
  flask --app wsgi:app db current
fi

if [ "${RUN_DB_SEED:-true}" = "true" ]; then
  echo "Ensuring initial business catalog seed data..."
  if ! python -m app.seed; then
    echo "ERROR: Database seed failed. Aborting backend startup." >&2
    exit 1
  fi
fi

exec "$@"

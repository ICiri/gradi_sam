#!/usr/bin/env bash
# Minimal substitute for "docker compose" (plugin not installed on this host).
# Manages the two dev containers: Postgres 16 and Mailpit.
set -euo pipefail

PG_NAME=rentbuild-db
MAIL_NAME=rentbuild-mail

case "${1:-up}" in
  up)
    docker start "$PG_NAME" >/dev/null 2>&1 || docker run -d --name "$PG_NAME" \
      -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=rentbuild \
      -p 127.0.0.1:5433:5432 \
      -v rentbuild_pgdata:/var/lib/postgresql/data \
      postgres:16 >/dev/null
    docker start "$MAIL_NAME" >/dev/null 2>&1 || docker run -d --name "$MAIL_NAME" \
      -p 127.0.0.1:1025:1025 -p 127.0.0.1:8025:8025 \
      axllent/mailpit >/dev/null
    printf 'waiting for postgres'
    until docker exec "$PG_NAME" pg_isready -U postgres -d rentbuild >/dev/null 2>&1; do
      printf .; sleep 0.5
    done
    echo ' ready'
    echo "postgres: localhost:5433 (user postgres, db rentbuild)"
    echo "mailpit:  http://localhost:8025 (smtp localhost:1025)"
    ;;
  down)
    docker rm -f "$PG_NAME" "$MAIL_NAME"
    ;;
  ps)
    docker ps --filter "name=rentbuild-"
    ;;
  logs)
    docker logs -f "${2:-$PG_NAME}"
    ;;
  psql)
    docker exec -it "$PG_NAME" psql -U postgres -d rentbuild
    ;;
  *)
    echo "usage: $0 up|down|ps|logs|psql"
    exit 1
    ;;
esac

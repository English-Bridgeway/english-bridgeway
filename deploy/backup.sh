#!/usr/bin/env bash
# Database backup: deploy/backup.sh [label]   (runs before every deploy, and daily from cron, see docs/DEPLOY.md)
# Writes backups/db-<time>-<label>.sql.gz (only readable by this user) and keeps the newest $KEEP.
# Restore: gunzip -c backups/<file>.sql.gz | docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
set -Eeuo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
KEEP="${KEEP:-14}"
LABEL="${1:-daily}"
umask 077
mkdir -p backups
out="backups/db-$(date -u +%Y%m%dT%H%M%SZ)-${LABEL}.sql.gz"
docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --no-owner' | gzip > "$out.tmp"
# An empty dump means pg_dump failed; don't let it replace a good backup.
[ "$(gzip -dc "$out.tmp" | head -c 100 | wc -c)" -gt 0 ] || { rm -f "$out.tmp"; echo "Backup failed" >&2; exit 1; }
mv "$out.tmp" "$out"
ls -1t backups/db-*.sql.gz | tail -n +"$((KEEP + 1))" | xargs -r rm -f
echo "Saved $out ($(du -h "$out" | cut -f1))"

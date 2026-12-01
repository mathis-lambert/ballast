#!/bin/sh
# Periodic backups: PostgreSQL dump (custom format) + stored files (PDFs, receipts, logo).
# Daily snapshots are kept BACKUP_KEEP_DAYS days; the first snapshot of each month is also
# copied to monthly/ and never deleted, to cover the 10-year retention of invoices.
# PGHOST (default "db", the compose service) points it at another PostgreSQL server.
set -eu

INTERVAL="${BACKUP_INTERVAL_SECONDS:-86400}"
KEEP_DAYS="${BACKUP_KEEP_DAYS:-30}"
DAILY=/backups/daily
MONTHLY=/backups/monthly

mkdir -p "$DAILY" "$MONTHLY"

backup_once() {
  ts="$(date -u +%Y%m%dT%H%M%SZ)"
  dir="$DAILY/$ts"
  mkdir -p "$dir"
  pg_dump --host="${PGHOST:-db}" --username="$POSTGRES_USER" --dbname="$POSTGRES_DB" --format=custom --no-owner --file="$dir/database.dump"
  tar -C /data -czf "$dir/files.tar.gz" .
  (cd "$dir" && sha256sum database.dump files.tar.gz > SHA256SUMS)
  month="$(date -u +%Y-%m)"
  if [ ! -d "$MONTHLY/$month" ]; then cp -r "$dir" "$MONTHLY/$month"; fi
  # Prune old daily snapshots only (names are timestamps under /backups/daily).
  find "$DAILY" -mindepth 1 -maxdepth 1 -type d -name '20*T*Z' -mtime +"$KEEP_DAYS" -exec rm -r -- {} +
  echo "[backup] $ts ok"
}

if [ "${1:-}" = "once" ]; then
  backup_once
  exit 0
fi
# A restart doesn't take an extra snapshot: wait until the newest one is INTERVAL old.
newest="$(ls -1d "$DAILY"/20*T*Z 2>/dev/null | tail -1)"
if [ -n "$newest" ]; then
  age=$(( $(date +%s) - $(stat -c %Y "$newest") ))
  [ "$age" -lt "$INTERVAL" ] && sleep $(( INTERVAL - age ))
fi
while true; do
  backup_once || echo "[backup] FAILED at $(date -u)" >&2
  sleep "$INTERVAL"
done

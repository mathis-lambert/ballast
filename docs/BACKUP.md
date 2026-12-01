# Backup and restore

Everything that matters lives in two places:

- the PostgreSQL database (volume `pgdata`): invoices, snapshots, payments, settings, audit log;
- the files volume (`files`, mounted at `/data`): archived invoice PDFs, receipts, logo.

## Automatic backups

The `backup` service writes to `BACKUP_DIR` (default `./backups`) every `BACKUP_INTERVAL_SECONDS` (default 24 h):

```text
backups/
  daily/20261130T222930Z/     kept BACKUP_KEEP_DAYS days (default 30)
    database.dump             pg_dump custom format
    files.tar.gz              the /data volume
    SHA256SUMS
  monthly/2026-11/            first snapshot of each month, never deleted
```

Monthly snapshots cover the 10-year retention of invoices. **Copy `backups/` off the server** (another disk, another machine or object storage), for example nightly:

```bash
rclone sync ./backups remote:ballast-backups      # or restic, borg, rsync…
```

Run a backup by hand (before an upgrade, for instance):

```bash
docker compose exec backup /bin/sh /backup.sh once
```

Check a snapshot's integrity:

```bash
cd backups/daily/<timestamp> && sha256sum -c SHA256SUMS
```

## Restore

On the same or a new server, with the same `.env`:

```bash
# 1. Start only the database (empty volume on a new server)
docker compose up -d db

# 2. Restore the database into a fresh one
docker compose exec -T db dropdb -U ballast --if-exists ballast
docker compose exec -T db createdb -U ballast ballast
docker compose exec -T db pg_restore -U ballast -d ballast --no-owner < backups/daily/<timestamp>/database.dump

# 3. Restore the files volume
docker compose run --rm --no-deps -v "$PWD/backups/daily/<timestamp>:/restore:ro" --entrypoint sh app \
  -c 'cd /data && tar -xzf /restore/files.tar.gz'

# 4. Start everything
docker compose up -d
```

The integrity triggers are part of the dump: a restored database refuses changes to issued invoices exactly like the original. After restoring, open an issued invoice and download its PDF: it is served from the archive, and its SHA-256 is shown on the invoice page.

Tested on 30 November 2026: dump and restore of a database with an issued invoice, its audit log and its triggers; checksum verification of both archives.

## Without the backup service

```bash
docker compose exec -T db pg_dump -U ballast -Fc ballast > ballast.dump
docker run --rm -v ballast_files:/data:ro -v "$PWD":/out alpine tar -C /data -czf /out/files.tar.gz .
```

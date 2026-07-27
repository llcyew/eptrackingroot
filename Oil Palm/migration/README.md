# Supabase Migration

This folder contains migration-prep artifacts for moving the local SQLite data into Supabase/Postgres.

## Files

- `supabase/001_schema.sql` creates the initial Postgres schema.
- `scripts/prepare-supabase-migration.sh` snapshots a SQLite database, exports CSV files, and writes an audit report.
- `output/` is generated locally and should be treated as sensitive because it contains exported application data.

## Current Source Choice

Use the newest full backup as the first migration source:

```bash
./migration/scripts/prepare-supabase-migration.sh ../OilPalm-Backups/full-backup-2026-05-28T18-00-00-002Z/backend-db/inventory.db
```

The active `backend/inventory.db` is readable, but the newest backup contains later activity and more rows in several tables.

## No-Loss Rule

Do not cut over hosting until Supabase row counts match the generated `table_counts.csv`, uploaded files are accounted for, and app screens have been spot-checked.

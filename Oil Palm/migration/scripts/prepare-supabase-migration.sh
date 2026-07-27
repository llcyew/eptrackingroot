#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
DEFAULT_SOURCE_DB="$ROOT_DIR/../OilPalm-Backups/full-backup-2026-05-28T18-00-00-002Z/backend-db/inventory.db"
SOURCE_DB="${1:-$DEFAULT_SOURCE_DB}"

if [[ ! -f "$SOURCE_DB" ]]; then
  echo "Source database not found: $SOURCE_DB" >&2
  exit 1
fi

STAMP="$(date +%Y%m%d-%H%M%S)"
OUT_DIR="$ROOT_DIR/migration/output/$STAMP"
CSV_DIR="$OUT_DIR/csv"
mkdir -p "$CSV_DIR"

SNAPSHOT_DB="$OUT_DIR/sqlite_source.db"
cp "$SOURCE_DB" "$SNAPSHOT_DB"

TABLES=(
  users
  inventory
  uploads
  modules
  logs
  user_permissions
  stock_movements
  seedling_batches
  estates
  blocks
  plots
  planting_records
  planting_allocations
  seedling_transactions
  seedling_orders
  seedling_stock
  master_registry
)

INTEGRITY="$(sqlite3 "$SNAPSHOT_DB" "PRAGMA integrity_check;")"
if [[ "$INTEGRITY" != "ok" ]]; then
  echo "SQLite integrity check failed: $INTEGRITY" >&2
  exit 1
fi

sqlite3 "$SNAPSHOT_DB" ".schema" > "$OUT_DIR/sqlite_schema.sql"
shasum "$SNAPSHOT_DB" > "$OUT_DIR/source_db.sha1"

{
  echo "table,row_count,max_id,latest_created_at,latest_updated_at"
  for table in "${TABLES[@]}"; do
    exists="$(sqlite3 "$SNAPSHOT_DB" "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='$table';")"
    if [[ "$exists" != "1" ]]; then
      echo "$table,MISSING,,,";
      continue
    fi

    has_created="$(sqlite3 "$SNAPSHOT_DB" "SELECT COUNT(*) FROM pragma_table_info('$table') WHERE name='created_at';")"
    has_updated="$(sqlite3 "$SNAPSHOT_DB" "SELECT COUNT(*) FROM pragma_table_info('$table') WHERE name='updated_at' OR name='last_updated';")"
    row_count="$(sqlite3 "$SNAPSHOT_DB" "SELECT COUNT(*) FROM \"$table\";")"
    max_id="$(sqlite3 "$SNAPSHOT_DB" "SELECT COALESCE(MAX(id), 0) FROM \"$table\";")"

    latest_created=""
    latest_updated=""
    if [[ "$has_created" != "0" ]]; then
      latest_created="$(sqlite3 "$SNAPSHOT_DB" "SELECT COALESCE(MAX(created_at), '') FROM \"$table\";")"
    fi

    if [[ "$has_updated" != "0" ]]; then
      if sqlite3 "$SNAPSHOT_DB" "SELECT COUNT(*) FROM pragma_table_info('$table') WHERE name='updated_at';" | grep -q '^1$'; then
        latest_updated="$(sqlite3 "$SNAPSHOT_DB" "SELECT COALESCE(MAX(updated_at), '') FROM \"$table\";")"
      elif sqlite3 "$SNAPSHOT_DB" "SELECT COUNT(*) FROM pragma_table_info('$table') WHERE name='last_updated';" | grep -q '^1$'; then
        latest_updated="$(sqlite3 "$SNAPSHOT_DB" "SELECT COALESCE(MAX(last_updated), '') FROM \"$table\";")"
      fi
    fi

    echo "$table,$row_count,$max_id,$latest_created,$latest_updated"
  done
} > "$OUT_DIR/table_counts.csv"

for table in "${TABLES[@]}"; do
  exists="$(sqlite3 "$SNAPSHOT_DB" "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='$table';")"
  if [[ "$exists" == "1" ]]; then
    sqlite3 "$SNAPSHOT_DB" <<SQL
.headers on
.mode csv
.once "$CSV_DIR/$table.csv"
SELECT * FROM "$table";
SQL
  fi
done

if [[ -d "$ROOT_DIR/backend/uploads" ]]; then
  find "$ROOT_DIR/backend/uploads" -maxdepth 1 -type f -print | sort > "$OUT_DIR/uploads_manifest.txt"
  shasum "$ROOT_DIR"/backend/uploads/* > "$OUT_DIR/uploads.sha1" 2>/dev/null || true
fi

cat > "$OUT_DIR/AUDIT.md" <<EOF
# Supabase Migration Audit

Generated: $STAMP

## Source
- SQLite DB: $SOURCE_DB
- Snapshot DB: $SNAPSHOT_DB
- Integrity check: $INTEGRITY
- SHA1: $(cut -d ' ' -f 1 "$OUT_DIR/source_db.sha1")

## Output
- CSV exports: $CSV_DIR
- Table counts: $OUT_DIR/table_counts.csv
- SQLite schema: $OUT_DIR/sqlite_schema.sql
- Upload manifest: $OUT_DIR/uploads_manifest.txt

## Next Verification Gate
After importing to Supabase, compare every table in \`table_counts.csv\` against Supabase row counts before switching the app.
EOF

echo "Migration prep complete:"
echo "$OUT_DIR"

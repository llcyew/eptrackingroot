#!/usr/bin/env python3
import sqlite3
import sys
from pathlib import Path


TABLES = [
    ("users", ["id", "username", "password_hash", "role", "created_at", "approved"]),
    ("inventory", ["id", "product_name", "category", "brand", "quantity", "unit", "supplier", "purchase_date", "location", "notes", "created_at"]),
    ("modules", ["id", "name", "enabled"]),
    ("estates", ["id", "name", "notes", "created_at", "updated_at"]),
    ("blocks", ["id", "estate_id", "name", "notes", "created_at", "updated_at"]),
    ("plots", ["id", "block_id", "name", "notes", "created_at", "updated_at"]),
    ("seedling_batches", ["id", "batch_number", "variety", "delivery_date", "total_quantity", "remaining_quantity", "notes", "status", "created_at", "updated_at"]),
    ("seedling_stock", ["id", "variety", "quantity_in_stock", "last_updated"]),
    ("uploads", ["id", "product_id", "file_path", "file_type", "created_at"]),
    ("user_permissions", ["id", "user_id", "module_key", "can_view", "can_edit", "can_remove"]),
    ("stock_movements", ["id", "product_id", "type", "quantity", "purchase_date", "invoice_number", "proof_image_path", "supplier", "from_location", "to_location", "car_plate", "driver_name", "user_id", "created_at", "updated_at"]),
    ("planting_records", ["id", "plot_id", "date", "quantity", "user_id", "created_at", "updated_at"]),
    ("planting_allocations", ["id", "planting_record_id", "batch_id", "quantity_used", "created_at"]),
    ("seedling_orders", ["id", "variety", "ordered_quantity", "received_quantity", "received_date", "status", "over_supply", "under_supply", "notes", "created_at", "updated_at"]),
    ("seedling_transactions", ["id", "batch_id", "transaction_type", "quantity_change", "previous_total", "new_total", "previous_remaining", "new_remaining", "user_id", "notes", "anomaly_detected", "created_at"]),
    ("master_registry", ["id", "type", "value", "created_at"]),
    ("logs", ["id", "user_id", "action", "details", "created_at"]),
]

BOOLEAN_COLUMNS = {("modules", "enabled")}


def quote_ident(name):
    return '"' + name.replace('"', '""') + '"'


def quote_value(table, column, value):
    if value is None:
        return "null"
    if (table, column) in BOOLEAN_COLUMNS:
        return "true" if bool(value) else "false"
    if isinstance(value, (int, float)):
        return str(value)
    text = str(value)
    return "'" + text.replace("'", "''") + "'"


def table_exists(conn, table):
    row = conn.execute(
        "select count(*) from sqlite_master where type='table' and name=?",
        (table,),
    ).fetchone()
    return row[0] == 1


def table_columns(conn, table):
    return [row[1] for row in conn.execute(f"pragma table_info({quote_ident(table)})")]


def main():
    if len(sys.argv) != 3:
        print("usage: sqlite-to-postgres-data.py <source.sqlite> <output.sql>", file=sys.stderr)
        return 1

    source = Path(sys.argv[1])
    output = Path(sys.argv[2])
    if not source.exists():
        print(f"source database not found: {source}", file=sys.stderr)
        return 1

    conn = sqlite3.connect(source)
    conn.row_factory = sqlite3.Row

    lines = [
        "-- Generated from SQLite for Supabase/Postgres import.",
        "-- Run after migration/supabase/001_schema.sql.",
        "begin;",
        "set constraints all deferred;",
        "",
    ]

    for table, desired_columns in TABLES:
        if not table_exists(conn, table):
            continue

        existing = set(table_columns(conn, table))
        columns = [column for column in desired_columns if column in existing]
        if not columns:
            continue

        rows = conn.execute(
            f"select {', '.join(quote_ident(c) for c in columns)} from {quote_ident(table)} order by id"
        ).fetchall()
        if not rows:
            lines.append(f"-- {table}: 0 rows")
            lines.append("")
            continue

        column_sql = ", ".join(quote_ident(c) for c in columns)
        lines.append(f"-- {table}: {len(rows)} rows")

        for row in rows:
            values = ", ".join(quote_value(table, column, row[column]) for column in columns)
            lines.append(f"insert into {quote_ident(table)} ({column_sql}) values ({values});")

        lines.append("")

    lines.extend([
        "\\i migration/supabase/002_reset_sequences.sql",
        "commit;",
        "",
    ])

    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text("\n".join(lines), encoding="utf-8")
    print(output)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

# Import and Verify

Use the generated export folder:

`/Users/snoweyew/Desktop/EP Inventory Tracking/Oil Palm/migration/output/20260628-135542`

## Import Order

Import in this order so foreign keys are satisfied:

1. `users`
2. `inventory`
3. `modules`
4. `estates`
5. `blocks`
6. `plots`
7. `seedling_batches`
8. `seedling_stock`
9. `uploads`
10. `user_permissions`
11. `stock_movements`
12. `planting_records`
13. `planting_allocations`
14. `seedling_orders`
15. `seedling_transactions`
16. `master_registry`
17. `logs`

The zero-row files `planting_allocations.csv` and `seedling_orders.csv` do not need to be imported.

## SQL Steps

1. Run `001_schema.sql` in Supabase SQL Editor.
2. Run `migration/output/20260628-135542/004_data_for_sql_editor.sql` in Supabase SQL Editor.
3. Run `003_verify_counts.sql`.
4. Do not switch the app until every row in `003_verify_counts.sql` returns `OK`.

Alternative: import the CSV files from `migration/output/20260628-135542/csv`, then run `002_reset_sequences.sql`, then run `003_verify_counts.sql`.

## psql Import Notes

If using `psql`, use `\copy` with explicit column lists because the Postgres schema has a few nullable forward-compatible columns that old SQLite CSVs do not include.

Example:

```sql
\copy users(id, username, password_hash, role, created_at, approved) from '/Users/snoweyew/Desktop/EP Inventory Tracking/Oil Palm/migration/output/20260628-135542/csv/users.csv' with (format csv, header true);
\copy inventory(id, product_name, category, brand, quantity, unit, supplier, purchase_date, location, notes, created_at) from '/Users/snoweyew/Desktop/EP Inventory Tracking/Oil Palm/migration/output/20260628-135542/csv/inventory.csv' with (format csv, header true);
\copy modules(id, name, enabled) from '/Users/snoweyew/Desktop/EP Inventory Tracking/Oil Palm/migration/output/20260628-135542/csv/modules.csv' with (format csv, header true);
\copy estates(id, name, notes, created_at, updated_at) from '/Users/snoweyew/Desktop/EP Inventory Tracking/Oil Palm/migration/output/20260628-135542/csv/estates.csv' with (format csv, header true);
\copy blocks(id, estate_id, name, notes, created_at, updated_at) from '/Users/snoweyew/Desktop/EP Inventory Tracking/Oil Palm/migration/output/20260628-135542/csv/blocks.csv' with (format csv, header true);
\copy plots(id, block_id, name, notes, created_at, updated_at) from '/Users/snoweyew/Desktop/EP Inventory Tracking/Oil Palm/migration/output/20260628-135542/csv/plots.csv' with (format csv, header true);
\copy seedling_batches(id, batch_number, variety, delivery_date, total_quantity, remaining_quantity, notes, status, created_at, updated_at) from '/Users/snoweyew/Desktop/EP Inventory Tracking/Oil Palm/migration/output/20260628-135542/csv/seedling_batches.csv' with (format csv, header true);
\copy seedling_stock(id, variety, quantity_in_stock, last_updated) from '/Users/snoweyew/Desktop/EP Inventory Tracking/Oil Palm/migration/output/20260628-135542/csv/seedling_stock.csv' with (format csv, header true);
\copy uploads(id, product_id, file_path, file_type, created_at) from '/Users/snoweyew/Desktop/EP Inventory Tracking/Oil Palm/migration/output/20260628-135542/csv/uploads.csv' with (format csv, header true);
\copy user_permissions(id, user_id, module_key, can_view, can_edit, can_remove) from '/Users/snoweyew/Desktop/EP Inventory Tracking/Oil Palm/migration/output/20260628-135542/csv/user_permissions.csv' with (format csv, header true);
\copy stock_movements(id, product_id, type, quantity, purchase_date, invoice_number, proof_image_path, supplier, from_location, to_location, car_plate, driver_name, user_id, created_at, updated_at) from '/Users/snoweyew/Desktop/EP Inventory Tracking/Oil Palm/migration/output/20260628-135542/csv/stock_movements.csv' with (format csv, header true);
\copy planting_records(id, plot_id, date, quantity, user_id, created_at, updated_at) from '/Users/snoweyew/Desktop/EP Inventory Tracking/Oil Palm/migration/output/20260628-135542/csv/planting_records.csv' with (format csv, header true);
\copy seedling_transactions(id, batch_id, transaction_type, quantity_change, previous_total, new_total, previous_remaining, new_remaining, user_id, notes, anomaly_detected, created_at) from '/Users/snoweyew/Desktop/EP Inventory Tracking/Oil Palm/migration/output/20260628-135542/csv/seedling_transactions.csv' with (format csv, header true);
\copy master_registry(id, type, value, created_at) from '/Users/snoweyew/Desktop/EP Inventory Tracking/Oil Palm/migration/output/20260628-135542/csv/master_registry.csv' with (format csv, header true);
\copy logs(id, user_id, action, details, created_at) from '/Users/snoweyew/Desktop/EP Inventory Tracking/Oil Palm/migration/output/20260628-135542/csv/logs.csv' with (format csv, header true);
```

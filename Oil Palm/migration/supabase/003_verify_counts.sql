-- Expected counts from migration/output/20260628-135542/table_counts.csv.
-- Run after importing CSV data. Every status should be OK.

with expected(table_name, expected_count, expected_max_id) as (
  values
    ('users', 4, 7),
    ('inventory', 2, 5),
    ('uploads', 2, 5),
    ('modules', 7, 79),
    ('logs', 204, 244),
    ('user_permissions', 20, 1364),
    ('stock_movements', 7, 13),
    ('seedling_batches', 1, 1),
    ('estates', 1, 1),
    ('blocks', 1, 1),
    ('plots', 1, 1),
    ('planting_records', 26, 32),
    ('planting_allocations', 0, 0),
    ('seedling_transactions', 55, 64),
    ('seedling_orders', 0, 0),
    ('seedling_stock', 1, 1),
    ('master_registry', 25, 45)
),
actual(table_name, actual_count, actual_max_id) as (
  values
    ('users', (select count(*) from users), coalesce((select max(id) from users), 0)),
    ('inventory', (select count(*) from inventory), coalesce((select max(id) from inventory), 0)),
    ('uploads', (select count(*) from uploads), coalesce((select max(id) from uploads), 0)),
    ('modules', (select count(*) from modules), coalesce((select max(id) from modules), 0)),
    ('logs', (select count(*) from logs), coalesce((select max(id) from logs), 0)),
    ('user_permissions', (select count(*) from user_permissions), coalesce((select max(id) from user_permissions), 0)),
    ('stock_movements', (select count(*) from stock_movements), coalesce((select max(id) from stock_movements), 0)),
    ('seedling_batches', (select count(*) from seedling_batches), coalesce((select max(id) from seedling_batches), 0)),
    ('estates', (select count(*) from estates), coalesce((select max(id) from estates), 0)),
    ('blocks', (select count(*) from blocks), coalesce((select max(id) from blocks), 0)),
    ('plots', (select count(*) from plots), coalesce((select max(id) from plots), 0)),
    ('planting_records', (select count(*) from planting_records), coalesce((select max(id) from planting_records), 0)),
    ('planting_allocations', (select count(*) from planting_allocations), coalesce((select max(id) from planting_allocations), 0)),
    ('seedling_transactions', (select count(*) from seedling_transactions), coalesce((select max(id) from seedling_transactions), 0)),
    ('seedling_orders', (select count(*) from seedling_orders), coalesce((select max(id) from seedling_orders), 0)),
    ('seedling_stock', (select count(*) from seedling_stock), coalesce((select max(id) from seedling_stock), 0)),
    ('master_registry', (select count(*) from master_registry), coalesce((select max(id) from master_registry), 0))
)
select
  expected.table_name,
  expected.expected_count,
  actual.actual_count,
  expected.expected_max_id,
  actual.actual_max_id,
  case
    when expected.expected_count = actual.actual_count and expected.expected_max_id = actual.actual_max_id then 'OK'
    else 'MISMATCH'
  end as status
from expected
join actual using (table_name)
order by expected.table_name;

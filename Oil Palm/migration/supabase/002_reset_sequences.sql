-- Run after importing CSV data with preserved id values.

select setval(pg_get_serial_sequence('users', 'id'), coalesce((select max(id) from users), 1), true);
select setval(pg_get_serial_sequence('inventory', 'id'), coalesce((select max(id) from inventory), 1), true);
select setval(pg_get_serial_sequence('uploads', 'id'), coalesce((select max(id) from uploads), 1), true);
select setval(pg_get_serial_sequence('modules', 'id'), coalesce((select max(id) from modules), 1), true);
select setval(pg_get_serial_sequence('logs', 'id'), coalesce((select max(id) from logs), 1), true);
select setval(pg_get_serial_sequence('user_permissions', 'id'), coalesce((select max(id) from user_permissions), 1), true);
select setval(pg_get_serial_sequence('stock_movements', 'id'), coalesce((select max(id) from stock_movements), 1), true);
select setval(pg_get_serial_sequence('seedling_batches', 'id'), coalesce((select max(id) from seedling_batches), 1), true);
select setval(pg_get_serial_sequence('estates', 'id'), coalesce((select max(id) from estates), 1), true);
select setval(pg_get_serial_sequence('blocks', 'id'), coalesce((select max(id) from blocks), 1), true);
select setval(pg_get_serial_sequence('plots', 'id'), coalesce((select max(id) from plots), 1), true);
select setval(pg_get_serial_sequence('planting_records', 'id'), coalesce((select max(id) from planting_records), 1), true);
select setval(pg_get_serial_sequence('planting_allocations', 'id'), coalesce((select max(id) from planting_allocations), 1), true);
select setval(pg_get_serial_sequence('seedling_transactions', 'id'), coalesce((select max(id) from seedling_transactions), 1), true);
select setval(pg_get_serial_sequence('seedling_orders', 'id'), coalesce((select max(id) from seedling_orders), 1), true);
select setval(pg_get_serial_sequence('seedling_stock', 'id'), coalesce((select max(id) from seedling_stock), 1), true);
select setval(pg_get_serial_sequence('master_registry', 'id'), coalesce((select max(id) from master_registry), 1), true);

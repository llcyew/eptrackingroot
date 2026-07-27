const fs = require('fs');
const path = require('path');
const db = require('../config/db');

function usingPostgres() {
  return (process.env.DB_PROVIDER || (process.env.DATABASE_URL ? 'postgres' : 'sqlite')).toLowerCase() === 'postgres';
}

function dbFilePath() {
  return path.resolve(__dirname, '..', process.env.DB_PATH || 'inventory.db');
}

function shouldKeepDatabaseUntouched() {
  // Default is strict: updates must not mutate an existing DB automatically.
  return process.env.DB_STRICT_UNTOUCHED !== 'false';
}

function ensureColumn(tableName, columnName, columnDefinition) {
  const columns = db.prepare(`PRAGMA table_info(${tableName})`).all();
  const exists = columns.some((c) => c.name === columnName);
  if (!exists) {
    db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${columnDefinition}`);
  }
}

function ensureMasterRegistrySupportsLocation() {
  const table = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'master_registry'").get();
  if (!table?.sql) return;
  if (table.sql.includes("'location'") && table.sql.includes("'supplier'") && table.sql.includes("'seedling_supplier'")) return;

  db.exec(`
    CREATE TABLE IF NOT EXISTS master_registry_new (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT CHECK(type IN ('car_plate', 'driver', 'fertiliser', 'pesticide', 'location', 'supplier', 'seedling_supplier')) NOT NULL,
      value TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(type, value)
    );

    INSERT OR IGNORE INTO master_registry_new (id, type, value, created_at)
    SELECT id, type, value, created_at FROM master_registry;

    DROP TABLE master_registry;
    ALTER TABLE master_registry_new RENAME TO master_registry;
  `);
}

function ensureStockMovementsSupportsBuy() {
  const table = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'stock_movements'").get();
  if (!table?.sql) return;
  if (table.sql.includes("'BUY'") && table.sql.includes('purchase_date') && table.sql.includes('invoice_number') && table.sql.includes('proof_image_path') && table.sql.includes('supplier')) return;

  db.exec(`
    CREATE TABLE IF NOT EXISTS stock_movements_new (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      type TEXT CHECK(type IN ('BUY', 'IN', 'OUT', 'TRANSFER')) NOT NULL,
      quantity REAL NOT NULL,
      purchase_date DATE,
      invoice_number TEXT,
      proof_image_path TEXT,
      supplier TEXT,
      from_location TEXT,
      to_location TEXT,
      car_plate TEXT,
      driver_name TEXT,
      user_id INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (product_id) REFERENCES inventory(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    INSERT OR IGNORE INTO stock_movements_new (
      id, product_id, type, quantity, purchase_date, invoice_number, proof_image_path, supplier, from_location, to_location, car_plate, driver_name, user_id, created_at
    )
    SELECT
      id, product_id, type, quantity, NULL, NULL, NULL, NULL, from_location, to_location, car_plate, driver_name, user_id, created_at
    FROM stock_movements;

    DROP TABLE stock_movements;
    ALTER TABLE stock_movements_new RENAME TO stock_movements;
  `);
}

function ensureSeedlingAndFieldTables() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS seedling_batches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      batch_number TEXT UNIQUE NOT NULL,
      variety TEXT NOT NULL,
      delivery_date DATE NOT NULL,
      total_quantity REAL NOT NULL DEFAULT 0,
      remaining_quantity REAL NOT NULL DEFAULT 0,
      notes TEXT,
      status TEXT NOT NULL DEFAULT 'AVAILABLE',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS seedling_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      variety TEXT NOT NULL,
      ordered_quantity REAL NOT NULL,
      received_quantity REAL,
      received_date DATE,
      status TEXT NOT NULL DEFAULT 'PENDING',
      over_supply INTEGER DEFAULT 0,
      under_supply INTEGER DEFAULT 0,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS seedling_stock (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      variety TEXT UNIQUE NOT NULL,
      quantity_in_stock REAL NOT NULL DEFAULT 0,
      last_updated DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS estates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS blocks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      estate_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(estate_id, name),
      FOREIGN KEY (estate_id) REFERENCES estates(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS plots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      block_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(block_id, name),
      FOREIGN KEY (block_id) REFERENCES blocks(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS planting_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      plot_id INTEGER NOT NULL,
      variety TEXT NOT NULL,
      date DATE NOT NULL,
      quantity REAL NOT NULL,
      user_id INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (plot_id) REFERENCES plots(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS seedling_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      batch_id INTEGER,
      transaction_type TEXT CHECK(transaction_type IN ('IN', 'OUT', 'CREATE_BATCH', 'RESTOCK', 'PLANT', 'STATUS_CHANGE', 'MANUAL_ADJUST')) NOT NULL,
      variety TEXT,
      quantity REAL,
      quantity_change REAL,
      order_id INTEGER,
      plot_id INTEGER,
      ordered_quantity REAL,
      received_quantity REAL,
      over_supply INTEGER DEFAULT 0,
      under_supply INTEGER DEFAULT 0,
      previous_total REAL,
      new_total REAL,
      previous_remaining REAL,
      new_remaining REAL,
      user_id INTEGER,
      notes TEXT,
      anomaly_detected TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (batch_id) REFERENCES seedling_batches(id) ON DELETE CASCADE,
      FOREIGN KEY (order_id) REFERENCES seedling_orders(id) ON DELETE CASCADE,
      FOREIGN KEY (plot_id) REFERENCES planting_records(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);
}

function initDB() {
  if (usingPostgres()) {
    console.log('[db] Postgres mode enabled. Skipping SQLite schema bootstrap.');
    return;
  }

  const strictUntouched = shouldKeepDatabaseUntouched();
  const existingDb = fs.existsSync(dbFilePath());

  if (strictUntouched && existingDb) {
    console.log('[db] Strict untouched mode enabled. Skipping automatic schema/data migrations on existing DB.');
    return;
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT CHECK(role IN ('admin', 'staff')) NOT NULL DEFAULT 'staff',
      approved INTEGER NOT NULL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS inventory (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_name TEXT NOT NULL,
      category TEXT NOT NULL,
      brand TEXT,
      quantity REAL NOT NULL DEFAULT 0,
      unit TEXT NOT NULL,
      supplier TEXT,
      purchase_date DATE,
      location TEXT,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS stock_movements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      type TEXT CHECK(type IN ('IN', 'OUT', 'TRANSFER')) NOT NULL,
      quantity REAL NOT NULL,
      purchase_date DATE,
      invoice_number TEXT,
        proof_image_path TEXT,
      supplier TEXT,
      from_location TEXT,
      to_location TEXT,
      car_plate TEXT,
      driver_name TEXT,
      user_id INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (product_id) REFERENCES inventory(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS uploads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER,
      file_path TEXT NOT NULL,
      file_type TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (product_id) REFERENCES inventory(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS modules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL,
      enabled BOOLEAN DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      action TEXT NOT NULL,
      details TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS master_registry (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT CHECK(type IN ('car_plate', 'driver', 'fertiliser', 'pesticide', 'location', 'supplier', 'seedling_supplier')) NOT NULL,
      value TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(type, value)
    );

    CREATE TABLE IF NOT EXISTS user_permissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      module_key TEXT NOT NULL,
      can_view INTEGER NOT NULL DEFAULT 0,
      can_edit INTEGER NOT NULL DEFAULT 0,
      can_remove INTEGER NOT NULL DEFAULT 0,
      UNIQUE(user_id, module_key),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  ensureColumn('stock_movements', 'car_plate', 'TEXT');
  ensureColumn('stock_movements', 'driver_name', 'TEXT');
  ensureColumn('stock_movements', 'purchase_date', 'DATE');
  ensureColumn('stock_movements', 'invoice_number', 'TEXT');
  ensureColumn('stock_movements', 'supplier', 'TEXT');
  ensureColumn('stock_movements', 'updated_at', 'DATETIME');
  ensureColumn('users', 'approved', 'INTEGER NOT NULL DEFAULT 0');
  ensureMasterRegistrySupportsLocation();
  ensureStockMovementsSupportsBuy();
  ensureSeedlingAndFieldTables();

  db.exec('UPDATE stock_movements SET updated_at = created_at WHERE updated_at IS NULL');

  const moduleNames = ['Inventory Management', 'Stock Movements', 'Seedling Tracking', 'Field Management', 'Analytics Dashboard', 'System Logs', 'Image Uploads'];
  const insertModule = db.prepare('INSERT OR IGNORE INTO modules (name, enabled) VALUES (?, 1)');
  moduleNames.forEach((name) => insertModule.run(name));

  // Keep admin accounts usable while forcing approval flow for staff accounts.
  db.prepare('UPDATE users SET approved = 1 WHERE role = ?').run('admin');
  db.prepare('UPDATE users SET approved = 0 WHERE approved IS NULL').run();

  const modules = ['inventory', 'stock_movement', 'register_master', 'seedling_tracking', 'field_management'];
  const users = db.prepare('SELECT id, role FROM users').all();
  const upsertPermission = db.prepare(`
    INSERT OR IGNORE INTO user_permissions (user_id, module_key, can_view, can_edit, can_remove)
    VALUES (?, ?, ?, ?, ?)
  `);

  users.forEach((user) => {
    modules.forEach((moduleKey) => {
      if (user.role === 'admin') {
        upsertPermission.run(user.id, moduleKey, 1, 1, 1);
      } else {
        upsertPermission.run(user.id, moduleKey, 1, 0, 0);
      }
    });
  });
}

module.exports = { initDB };

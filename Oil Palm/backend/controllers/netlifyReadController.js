const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  throw new Error('CRITICAL: JWT_SECRET environment variable is required. Set it in .env file.');
}

const enabled = process.env.NETLIFY_FUNCTION === 'true' && (
  process.env.DB_PROVIDER === 'postgres' ||
  process.env.DATABASE_URL ||
  process.env.SUPABASE_DB_URL ||
  process.env.POSTGRES_URL
);

function createPool() {
  const connectionString = process.env.DATABASE_URL || process.env.SUPABASE_DB_URL || process.env.POSTGRES_URL;
  return new Pool({
    connectionString,
    ssl: process.env.PGSSL === 'false' ? false : { rejectUnauthorized: false },
    max: 1,
    connectionTimeoutMillis: Number(process.env.PG_CONNECTION_TIMEOUT_MS || 5000),
    idleTimeoutMillis: Number(process.env.PG_IDLE_TIMEOUT_MS || 1000),
    allowExitOnIdle: true
  });
}

async function query(sql, params = []) {
  const pool = createPool();
  try {
    return await pool.query(sql, params);
  } finally {
    await pool.end().catch(() => {});
  }
}

async function withPool(fn) {
  const pool = createPool();
  try {
    return await fn(pool);
  } finally {
    await pool.end().catch(() => {});
  }
}

function permissionsFromRows(rows) {
  const permissions = {};
  rows.forEach((row) => {
    permissions[row.module_key] = {
      view: !!row.can_view,
      edit: !!row.can_edit,
      remove: !!row.can_remove
    };
  });
  return permissions;
}

function handler(fn) {
  return async (req, res, next) => {
    try {
      await fn(req, res);
    } catch (err) {
      next(err);
    }
  };
}

const me = handler(async (req, res) => {
  const userResult = await query(
    'SELECT id, username, role, approved FROM users WHERE id = $1',
    [req.user.id]
  );
  const user = userResult.rows[0];
  if (!user) return res.status(404).json({ message: 'User not found' });

  const permissionResult = await query(`
    SELECT module_key, can_view, can_edit, can_remove
    FROM user_permissions
    WHERE user_id = $1
    ORDER BY module_key ASC
  `, [user.id]);

  return res.json({ ...user, permissions: permissionsFromRows(permissionResult.rows) });
});

const login = handler(async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ message: 'Missing credentials' });

  const pool = createPool();
  try {
    const userResult = await pool.query('SELECT * FROM users WHERE username = $1', [username]);
    const user = userResult.rows[0];
    if (!user) return res.status(401).json({ message: 'Invalid credentials' });
    if (!user.approved) return res.status(403).json({ message: 'Account pending admin approval' });

    const isMatch = bcrypt.compareSync(password, user.password_hash);
    if (!isMatch) return res.status(401).json({ message: 'Invalid credentials' });

    const token = jwt.sign(
      { id: user.id, username: user.username, role: user.role },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    const permissionResult = await pool.query(`
      SELECT module_key, can_view, can_edit, can_remove
      FROM user_permissions
      WHERE user_id = $1
      ORDER BY module_key ASC
    `, [user.id]);

    await pool.query(
      'INSERT INTO logs (user_id, action, details) VALUES ($1, $2, $3)',
      [user.id, 'USER_LOGIN', `User ${username} logged in.`]
    );

    return res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
        permissions: permissionsFromRows(permissionResult.rows)
      }
    });
  } finally {
    await pool.end().catch(() => {});
  }
});

const getModules = handler(async (_req, res) => {
  const result = await query('SELECT * FROM modules ORDER BY id ASC');
  res.json(result.rows);
});

const getInventory = handler(async (_req, res) => {
  const result = await query(`
    SELECT i.*, (
      SELECT u.file_path
      FROM uploads u
      WHERE u.product_id = i.id
      ORDER BY u.created_at DESC, u.id DESC
      LIMIT 1
    ) AS image_path
    FROM inventory i
    ORDER BY i.created_at DESC
  `);
  res.json(result.rows);
});

const getStockHistory = handler(async (_req, res) => {
  const result = await query(`
    SELECT sm.*, sm.purchase_date AS history_timestamp, i.product_name, u.username as staff_name
    FROM stock_movements sm
    JOIN inventory i ON sm.product_id = i.id
    LEFT JOIN users u ON sm.user_id = u.id
    ORDER BY sm.purchase_date DESC, sm.created_at DESC
  `);
  res.json(result.rows);
});

const getSeedlingStats = handler(async (_req, res) => {
  const [stockStats, orderStats, plantingStats] = await Promise.all([
    query(`
      SELECT
        COUNT(*) AS variety_count,
        COALESCE(SUM(quantity_in_stock), 0) AS total_in_stock
      FROM seedling_stock
    `),
    query(`
      SELECT
        COUNT(*) AS total_orders,
        SUM(CASE WHEN status = 'PENDING' THEN 1 ELSE 0 END) AS pending_orders,
        SUM(CASE WHEN over_supply = 1 THEN 1 ELSE 0 END) AS over_supplied_orders,
        SUM(CASE WHEN under_supply = 1 THEN 1 ELSE 0 END) AS under_supplied_orders
      FROM seedling_orders
    `),
    query('SELECT COUNT(*) AS planting_count FROM planting_records')
  ]);

  res.json({
    ...stockStats.rows[0],
    ...orderStats.rows[0],
    planting_count: plantingStats.rows[0]?.planting_count || 0
  });
});

const getFieldStats = handler(async (_req, res) => {
  const result = await query(`
    SELECT
      (SELECT COUNT(*) FROM estates) AS estate_count,
      (SELECT COUNT(*) FROM blocks) AS block_count,
      (SELECT COUNT(*) FROM plots) AS plot_count,
      (SELECT COUNT(*) FROM planting_records) AS planting_count
  `);
  res.json(result.rows[0]);
});

const getFieldHierarchy = handler(async (_req, res) => {
  const data = await withPool(async (pool) => {
    const [estates, blocks, plots] = await Promise.all([
      pool.query('SELECT * FROM estates ORDER BY name ASC'),
      pool.query(`
        SELECT b.*, e.name AS estate_name
        FROM blocks b
        JOIN estates e ON e.id = b.estate_id
        ORDER BY e.name ASC, b.name ASC
      `),
      pool.query(`
        SELECT p.*, b.name AS block_name, e.name AS estate_name
        FROM plots p
        JOIN blocks b ON b.id = p.block_id
        JOIN estates e ON e.id = b.estate_id
        ORDER BY e.name ASC, b.name ASC, p.name ASC
      `)
    ]);

    return {
      estates: estates.rows,
      blocks: blocks.rows,
      plots: plots.rows
    };
  });

  res.json(data);
});

const getFieldOverview = handler(async (_req, res) => {
  const data = await withPool(async (pool) => {
    const [estates, blocks, plots, stats] = await Promise.all([
      pool.query('SELECT * FROM estates ORDER BY name ASC'),
      pool.query(`
        SELECT b.*, e.name AS estate_name
        FROM blocks b
        JOIN estates e ON e.id = b.estate_id
        ORDER BY e.name ASC, b.name ASC
      `),
      pool.query(`
        SELECT p.*, b.name AS block_name, e.name AS estate_name, b.estate_id
        FROM plots p
        JOIN blocks b ON b.id = p.block_id
        JOIN estates e ON e.id = b.estate_id
        ORDER BY e.name ASC, b.name ASC, p.name ASC
      `),
      pool.query(`
        SELECT
          (SELECT COUNT(*) FROM estates) AS estate_count,
          (SELECT COUNT(*) FROM blocks) AS block_count,
          (SELECT COUNT(*) FROM plots) AS plot_count,
          (SELECT COUNT(*) FROM planting_records) AS planting_count
      `)
    ]);

    return {
      hierarchy: {
        estates: estates.rows,
        blocks: blocks.rows,
        plots: plots.rows
      },
      stats: stats.rows[0]
    };
  });

  res.json(data);
});

const getFieldEstates = handler(async (_req, res) => {
  const result = await query('SELECT * FROM estates ORDER BY name ASC');
  res.json(result.rows);
});

const getFieldBlocks = handler(async (_req, res) => {
  const result = await query(`
    SELECT b.*, e.name AS estate_name
    FROM blocks b
    JOIN estates e ON e.id = b.estate_id
    ORDER BY e.name ASC, b.name ASC
  `);
  res.json(result.rows);
});

const getSeedlingStock = handler(async (_req, res) => {
  const result = await query('SELECT * FROM seedling_stock ORDER BY variety ASC');
  res.json(result.rows);
});

const getFieldPlots = handler(async (_req, res) => {
  const result = await query(`
    SELECT p.*, b.name AS block_name, e.name AS estate_name, b.estate_id
    FROM plots p
    JOIN blocks b ON b.id = p.block_id
    JOIN estates e ON e.id = b.estate_id
    ORDER BY e.name ASC, b.name ASC, p.name ASC
  `);
  res.json(result.rows);
});

const getRegisters = handler(async (req, res) => {
  const validTypes = new Set(['car_plate', 'driver', 'fertiliser', 'pesticide', 'location', 'supplier', 'seedling_supplier']);
  const { type } = req.query;
  if (type && !validTypes.has(type)) {
    return res.status(400).json({ message: 'Invalid register type' });
  }

  if (type) {
    const result = await query('SELECT * FROM master_registry WHERE type = $1 ORDER BY value ASC', [type]);
    return res.json(result.rows);
  }

  const result = await query('SELECT * FROM master_registry ORDER BY type ASC, value ASC');
  res.json(result.rows);
});

const getSeedlingTransactions = handler(async (req, res) => {
  const params = [];
  let where = 'WHERE 1=1';
  if (req.query.type) {
    params.push(req.query.type);
    where += ` AND st.transaction_type = $${params.length}`;
  }

  const result = await query(`
    SELECT
      st.*,
      u.username,
      p.id AS actual_plot_id,
      p.name AS plot_name,
      b.name AS block_name,
      e.name AS estate_name
    FROM seedling_transactions st
    LEFT JOIN users u ON st.user_id = u.id
    LEFT JOIN planting_records pr ON st.plot_id = pr.id
    LEFT JOIN plots p ON pr.plot_id = p.id
    LEFT JOIN blocks b ON p.block_id = b.id
    LEFT JOIN estates e ON b.estate_id = e.id
    ${where}
    ORDER BY st.created_at DESC
  `, params);

  res.json(result.rows);
});

const getSeedlingAnomalies = handler(async (_req, res) => {
  const result = await query(`
    SELECT
      id,
      ordered_quantity,
      received_quantity,
      over_supply,
      under_supply,
      status,
      created_at
    FROM seedling_orders
    WHERE over_supply = 1 OR under_supply = 1
    ORDER BY created_at DESC
  `);

  const anomalies = result.rows;
  res.json({
    total_anomalies: anomalies.length,
    over_supplied: anomalies.filter((a) => a.over_supply).length,
    under_supplied: anomalies.filter((a) => a.under_supply).length,
    anomalies
  });
});

const getSeedlingOverview = handler(async (_req, res) => {
  const data = await withPool(async (pool) => {
    const [
      stockStats,
      orderStats,
      plantingStats,
      stock,
      plots,
      suppliers,
      transactions,
      anomaliesResult
    ] = await Promise.all([
      pool.query(`
        SELECT
          COUNT(*) AS variety_count,
          COALESCE(SUM(quantity_in_stock), 0) AS total_in_stock
        FROM seedling_stock
      `),
      pool.query(`
        SELECT
          COUNT(*) AS total_orders,
          SUM(CASE WHEN status = 'PENDING' THEN 1 ELSE 0 END) AS pending_orders,
          SUM(CASE WHEN over_supply = 1 THEN 1 ELSE 0 END) AS over_supplied_orders,
          SUM(CASE WHEN under_supply = 1 THEN 1 ELSE 0 END) AS under_supplied_orders
        FROM seedling_orders
      `),
      pool.query('SELECT COUNT(*) AS planting_count FROM planting_records'),
      pool.query('SELECT * FROM seedling_stock ORDER BY variety ASC'),
      pool.query(`
        SELECT p.*, b.name AS block_name, e.name AS estate_name, b.estate_id
        FROM plots p
        JOIN blocks b ON b.id = p.block_id
        JOIN estates e ON e.id = b.estate_id
        ORDER BY e.name ASC, b.name ASC, p.name ASC
      `),
      pool.query("SELECT * FROM master_registry WHERE type = 'seedling_supplier' ORDER BY value ASC"),
      pool.query(`
        SELECT
          st.*,
          u.username,
          p.id AS actual_plot_id,
          p.name AS plot_name,
          b.name AS block_name,
          e.name AS estate_name
        FROM seedling_transactions st
        LEFT JOIN users u ON st.user_id = u.id
        LEFT JOIN planting_records pr ON st.plot_id = pr.id
        LEFT JOIN plots p ON pr.plot_id = p.id
        LEFT JOIN blocks b ON p.block_id = b.id
        LEFT JOIN estates e ON b.estate_id = e.id
        ORDER BY st.created_at DESC
      `),
      pool.query(`
        SELECT
          id,
          ordered_quantity,
          received_quantity,
          over_supply,
          under_supply,
          status,
          created_at
        FROM seedling_orders
        WHERE over_supply = 1 OR under_supply = 1
        ORDER BY created_at DESC
      `)
    ]);

    const anomalies = anomaliesResult.rows;
    return {
      stats: {
        ...stockStats.rows[0],
        ...orderStats.rows[0],
        planting_count: plantingStats.rows[0]?.planting_count || 0
      },
      stock: stock.rows,
      plots: plots.rows,
      seedlingSuppliers: suppliers.rows,
      transactions: transactions.rows,
      anomalies: {
        total_anomalies: anomalies.length,
        over_supplied: anomalies.filter((a) => a.over_supply).length,
        under_supplied: anomalies.filter((a) => a.under_supply).length,
        anomalies
      }
    };
  });

  res.json(data);
});

module.exports = {
  enabled,
  login,
  me,
  getModules,
  getInventory,
  getStockHistory,
  getSeedlingStats,
  getFieldStats,
  getFieldHierarchy,
  getFieldOverview,
  getFieldEstates,
  getFieldBlocks,
  getSeedlingStock,
  getFieldPlots,
  getRegisters,
  getSeedlingTransactions,
  getSeedlingAnomalies,
  getSeedlingOverview
};

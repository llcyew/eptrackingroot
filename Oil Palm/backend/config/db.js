const path = require('path');
const deasync = require('deasync');
const { Pool } = require('pg');
require('dotenv').config();

function resolveMode() {
  return (process.env.DB_PROVIDER || (process.env.DATABASE_URL ? 'postgres' : 'sqlite')).toLowerCase();
}

function resolveDbPath() {
  return path.resolve(__dirname, '..', process.env.DB_PATH || 'inventory.db');
}

function waitFor(promise) {
  let done = false;
  let result;
  let error;
  const timeoutMs = Number(process.env.DB_QUERY_TIMEOUT_MS || 10000);
  const startedAt = Date.now();

  promise.then((value) => {
    result = value;
    done = true;
  }).catch((err) => {
    error = err;
    done = true;
  });

  deasync.loopWhile(() => {
    if (!done && Date.now() - startedAt > timeoutMs) {
      error = new Error(`Database query timed out after ${timeoutMs}ms`);
      done = true;
    }
    return !done;
  });

  if (error) throw error;
  return result;
}

function normalizeParams(params) {
  if (!Array.isArray(params)) return [];
  return params.map((value) => (value === undefined ? null : value));
}

function splitSqlStatements(sql) {
  return String(sql)
    .split(';')
    .map((statement) => statement.trim())
    .filter(Boolean);
}

function toPostgresSql(sql) {
  return String(sql)
    .replace(/PRAGMA table_info\(([^)]+)\)/gi, (_match, rawTableName) => {
      const tableName = String(rawTableName).trim().replace(/^["'`]|["'`]$/g, '');
      return `SELECT column_name AS name, data_type AS type, is_nullable AS notnull FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = '${tableName.replace(/'/g, "''")}' ORDER BY ordinal_position`;
    })
    .replace(/\bINTEGER PRIMARY KEY AUTOINCREMENT\b/gi, 'BIGSERIAL PRIMARY KEY')
    .replace(/\bAUTOINCREMENT\b/gi, '')
    .replace(/\bDATETIME\b/gi, 'TIMESTAMP')
    .replace(/INSERT OR IGNORE INTO/gi, 'INSERT INTO')
    .replace(/sqlite_master/gi, 'information_schema.tables')
    .replace(/\?/g, '§PG_PARAM§');
}

function buildQuery(sql, params) {
  const transformedSql = toPostgresSql(sql);
  let paramIndex = 0;
  const sqlWithDollarParams = transformedSql.replace(/§PG_PARAM§/g, () => `$${++paramIndex}`);
  return {
    sql: sqlWithDollarParams,
    params: normalizeParams(params)
  };
}

let activeClient = null;

function runQuery(pool, sql, params) {
  if (activeClient) {
    return waitFor(activeClient.query(sql, params));
  }

  if (process.env.NETLIFY_FUNCTION === 'true') {
    const freshPool = createPgPool();
    try {
      return waitFor(freshPool.query(sql, params));
    } finally {
      try {
        waitFor(freshPool.end());
      } catch (_err) {
        // The query result matters more than cleanup in a short-lived function.
      }
    }
  }

  return waitFor(pool.query(sql, params));
}

function createPgPool() {
  const connectionString = process.env.DATABASE_URL || process.env.SUPABASE_DB_URL || process.env.POSTGRES_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL or SUPABASE_DB_URL is required for postgres mode');
  }

  return new Pool({
    connectionString,
    ssl: process.env.PGSSL === 'false' ? false : { rejectUnauthorized: false },
    max: Number(process.env.PG_POOL_MAX || 1),
    connectionTimeoutMillis: Number(process.env.PG_CONNECTION_TIMEOUT_MS || 5000),
    idleTimeoutMillis: Number(process.env.PG_IDLE_TIMEOUT_MS || 1000),
    allowExitOnIdle: true
  });
}

function createPostgresConnection() {
  const pool = createPgPool();

  return {
    prepare(sql) {
      return {
        all(...params) {
          const query = buildQuery(sql, params);
          const result = runQuery(pool, query.sql, query.params);
          return result.rows;
        },
        get(...params) {
          const rows = this.all(...params);
          return rows[0];
        },
        run(...params) {
          const query = buildQuery(sql, params);
          const normalizedSql = query.sql.trim();
          const isMutation = /^(insert|update|delete)/i.test(normalizedSql);
          const wantsIgnore = /INSERT OR IGNORE INTO/i.test(sql);
          const execSql = isMutation
            ? `${normalizedSql}${wantsIgnore ? ' ON CONFLICT DO NOTHING' : ''}${/\bRETURNING\b/i.test(normalizedSql) ? '' : ' RETURNING id'}`
            : normalizedSql;
          const result = runQuery(pool, execSql, query.params);
          const firstRow = result.rows[0] || {};
          const insertedId = firstRow.id ?? null;
          const changes = typeof result.rowCount === 'number' ? result.rowCount : result.rows.length;
          return { changes, lastInsertRowid: insertedId, lastInsertRowID: insertedId, insertId: insertedId };
        }
      };
    },
    exec(sql) {
      splitSqlStatements(sql).forEach((statement) => {
        waitFor(pool.query(statement));
      });
    },
    transaction(fn) {
      return (...args) => {
        const client = waitFor(pool.connect());
        try {
          waitFor(client.query('BEGIN'));
          const previousClient = activeClient;
          activeClient = client;
          let result;
          try {
            result = fn(...args);
          } finally {
            activeClient = previousClient;
          }
          waitFor(client.query('COMMIT'));
          return result;
        } catch (err) {
          try {
            waitFor(client.query('ROLLBACK'));
          } catch (_rollbackErr) {
            // Ignore rollback failures if the transaction has already aborted.
          }
          throw err;
        } finally {
          client.release();
        }
      };
    },
    close() {
      return waitFor(pool.end());
    }
  };
}

function createSqliteCompatibilityConnection() {
  const Database = require('better-sqlite3');
  return new Database(resolveDbPath(), {
    verbose: process.env.NODE_ENV === 'development' ? console.log : undefined
  });
}

const isPostgresMode = resolveMode() === 'postgres';
let connection = isPostgresMode ? createPostgresConnection() : createSqliteCompatibilityConnection();

function reopenConnection() {
  const nextConnection = isPostgresMode ? createPostgresConnection() : createSqliteCompatibilityConnection();
  const previousConnection = connection;
  connection = nextConnection;

  if (previousConnection) {
    try {
      previousConnection.close();
    } catch (_err) {
      // Ignore close failures during reconnect; the new connection is already active.
    }
  }

  return dbProxy;
}

const dbProxy = new Proxy({}, {
  get(_target, prop) {
    if (prop === 'reconnect') return reopenConnection;
    if (prop === 'close') return () => connection.close();

    const value = connection[prop];
    if (typeof value === 'function') {
      return value.bind(connection);
    }

    return value;
  },
  set(_target, prop, value) {
    connection[prop] = value;
    return true;
  },
  has(_target, prop) {
    return prop in connection || prop === 'reconnect';
  },
  ownKeys() {
    return Reflect.ownKeys(connection);
  },
  getOwnPropertyDescriptor(_target, prop) {
    const descriptor = Object.getOwnPropertyDescriptor(connection, prop);
    if (!descriptor) return undefined;
    return { ...descriptor, configurable: true };
  }
});

module.exports = dbProxy;

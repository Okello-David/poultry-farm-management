const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');
const { runMigrations } = require('./migrations');

const dbPath = process.env.DB_PATH || path.join(__dirname, '..', 'poultry_farm.db');

let db = null;

// Replaces sql.js, which was SQLite compiled to WebAssembly holding the entire
// database in memory and re-serializing the whole file on every single write —
// synchronously, on the request thread, at O(database size) per insert.
//
// better-sqlite3 talks to a real SQLite file, so writes are incremental, real
// transactions exist, and foreign keys can actually be enforced. The
// prepare().get/all/run surface is deliberately unchanged, so no call site moved.
function openDatabase() {
  const directory = path.dirname(dbPath);
  if (!fs.existsSync(directory)) {
    fs.mkdirSync(directory, { recursive: true });
  }

  const connection = new Database(dbPath);

  // Foreign keys are OFF by default in SQLite. Every FOREIGN KEY declared in the
  // schema was documentation until this line — orphaned and unowned rows were
  // fully representable.
  connection.pragma('foreign_keys = ON');

  // WAL lets readers proceed during a write and survives a crash without
  // corrupting the file. NORMAL synchronous is the standard companion: durable
  // against process crashes, and against power loss to within the last commit.
  connection.pragma('journal_mode = WAL');
  connection.pragma('synchronous = NORMAL');

  // Wait rather than immediately failing if another connection holds the write
  // lock (the backup script opens the same file).
  connection.pragma('busy_timeout = 5000');

  return connection;
}

// Kept async: server.js awaits it, and callers should not care that opening is
// now synchronous.
async function initDB() {
  db = openDatabase();

  const applied = runMigrations(db);
  for (const migration of applied) {
    console.log(`[db] applied migration ${migration.id}: ${migration.name}`);
  }

  return dbWrapper;
}

function closeDB() {
  if (db) {
    db.close();
    db = null;
  }
}

// better-sqlite3 rejects `undefined` as a bind value. Callers building optional
// filters routinely produce it, so normalize once here rather than at every
// call site.
const normalizeParams = (params) =>
  params.map(value => (value === undefined ? null : value));

// Errors are deliberately not swallowed. The original wrapper returned []/{}/0
// on failure, which turned a misspelled column into a silent zero on the
// dashboard instead of a visible 500 — several money bugs hid behind it.
const wrapError = (sql, e) => {
  const error = new Error(`Database query failed: ${e.message}`);
  error.name = 'DatabaseError';
  error.sql = sql;
  error.cause = e;
  return error;
};

// Prepared statements are cached per SQL string. better-sqlite3 keeps them valid
// for the life of the connection, and the application issues the same handful of
// queries repeatedly.
const statementCache = new Map();

const getStatement = (sql) => {
  let statement = statementCache.get(sql);
  if (!statement) {
    statement = db.prepare(sql);
    statementCache.set(sql, statement);
  }
  return statement;
};

const dbWrapper = {
  prepare: (sql) => ({
    all: (...params) => {
      try {
        return getStatement(sql).all(...normalizeParams(params));
      } catch (e) {
        throw wrapError(sql, e);
      }
    },

    // Returns undefined when no row matches — which is what every
    // `if (!record) return 404` check in the routes relies on.
    get: (...params) => {
      try {
        return getStatement(sql).get(...normalizeParams(params));
      } catch (e) {
        throw wrapError(sql, e);
      }
    },

    // Returns { changes, lastInsertRowid }, the same shape as before.
    run: (...params) => {
      try {
        const info = getStatement(sql).run(...normalizeParams(params));
        return {
          changes: info.changes,
          // BigInt above 2^53; coerced so arithmetic and JSON stay predictable.
          lastInsertRowid: typeof info.lastInsertRowid === 'bigint'
            ? Number(info.lastInsertRowid)
            : info.lastInsertRowid
        };
      } catch (e) {
        throw wrapError(sql, e);
      }
    }
  }),

  // Multi-statement DDL. Not parameterized — callers must not pass user input.
  exec: (sql) => {
    try {
      return db.exec(sql);
    } catch (e) {
      throw wrapError(sql, e);
    }
  },

  // Runs fn inside a transaction, rolling back if it throws. Nested calls join
  // the outer transaction via SAVEPOINT. sql.js could not do this at all, so
  // multi-step writes were never atomic.
  transaction: (fn) => db.transaction(fn),

  pragma: (statement) => db.pragma(statement)
};

module.exports = dbWrapper;
module.exports.initDB = initDB;
module.exports.closeDB = closeDB;

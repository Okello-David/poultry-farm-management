const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');
const { runMigrations } = require('./migrations');

let db = null;

// Replaces sql.js, which was SQLite compiled to WebAssembly holding the entire
// database in memory and re-serializing the whole file on every single write —
// synchronously, on the request thread, at O(database size) per insert.
//
// better-sqlite3 talks to a real SQLite file, so writes are incremental, real
// transactions exist, and foreign keys can actually be enforced. The
// prepare().get/all/run surface is deliberately unchanged, so no call site moved.
function openDatabase() {
  // Resolved here rather than at module load so tests can point DB_PATH at a
  // temp file after requiring this module. config.js already resolves the same
  // value, so reading it there keeps one source instead of two.
  const dbPath = require('../config').DB_PATH;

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
  // Prepared statements belong to the connection that created them. Clearing on
  // both open and close is what lets one process open more than one database in
  // sequence — which the test suites do, and which silently returned results
  // from the previous connection before.
  statementCache.clear();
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
  statementCache.clear();
}

// better-sqlite3 rejects `undefined` and `true`/`false` as bind values — it
// accepts only numbers, strings, bigints, buffers and null. Callers building
// optional filters routinely produce `undefined`, and any checkbox in the UI
// produces a boolean, so both are normalized once here rather than at every
// call site. Without the boolean case, a `is_capital` checkbox is a guaranteed
// 500.
const normalizeParams = (params) =>
  params.map(value => {
    if (value === undefined) return null;
    if (typeof value === 'boolean') return value ? 1 : 0;
    return value;
  });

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

  // The same thing, but safe to call while the module is still loading.
  //
  // `transaction()` above dereferences the connection immediately, so a
  // repository writing `createForUser: db.transaction(...)` at module scope
  // crashed on `require` — the connection is null until initDB() runs. Every
  // other repository method calls db.prepare inside a function body and is
  // lazy by accident; this makes it lazy on purpose.
  //
  // Use this for any multi-step write defined at module scope.
  lazyTransaction: (fn) => {
    let wrapped = null;
    return (...args) => {
      if (!db) throw new Error('Database not initialised — call initDB() first');
      if (!wrapped) wrapped = db.transaction(fn);
      return wrapped(...args);
    };
  },

  pragma: (statement) => db.pragma(statement)
};

module.exports = dbWrapper;
module.exports.initDB = initDB;
module.exports.closeDB = closeDB;

const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');

const dbPath = process.env.DB_PATH || path.join(__dirname, '..', 'poultry_farm.db');

let db = null;

async function initDB() {
  const SQL = await initSqlJs();
  
  let data = null;
  if (fs.existsSync(dbPath)) {
    data = fs.readFileSync(dbPath);
  }
  
  db = new SQL.Database(data);
  
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);

  try {
    db.run('ALTER TABLE users ADD COLUMN name TEXT');
  } catch (e) {
    // Column already exists
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS birds (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      batch_id INTEGER,
      record_date TEXT NOT NULL,
      total_birds INTEGER NOT NULL DEFAULT 0,
      birds_added INTEGER DEFAULT 0,
      birds_dead INTEGER DEFAULT 0,
      birds_sick INTEGER DEFAULT 0,
      notes TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (batch_id) REFERENCES batches(id)
    );
  `);

  try {
    db.run('ALTER TABLE birds ADD COLUMN batch_id INTEGER');
    db.run('ALTER TABLE birds ADD COLUMN FOREIGN KEY (batch_id) REFERENCES batches(id)');
  } catch (e) {
    // Column already exists
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS feed (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      batch_id INTEGER,
      feed_type TEXT NOT NULL,
      quantity_kg REAL NOT NULL,
      cost REAL NOT NULL,
      feed_date TEXT NOT NULL,
      supplier TEXT,
      notes TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (batch_id) REFERENCES batches(id)
    );
  `);

  try {
    db.run('ALTER TABLE feed ADD COLUMN batch_id INTEGER');
  } catch (e) {
    // Column already exists
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS treatments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      batch_id INTEGER,
      name TEXT NOT NULL,
      cost REAL DEFAULT 0,
      treatment_date TEXT NOT NULL,
      notes TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (batch_id) REFERENCES batches(id)
    );
  `);

  try {
    db.run('ALTER TABLE treatments ADD COLUMN batch_id INTEGER');
  } catch (e) {
    // Column already exists
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS egg_production (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      batch_id INTEGER,
      eggs_collected INTEGER DEFAULT 0,
      eggs_sold INTEGER DEFAULT 0,
      broken_eggs INTEGER DEFAULT 0,
      trays_count INTEGER DEFAULT 0,
      extra_eggs INTEGER DEFAULT 0,
      price_per_egg REAL DEFAULT 0,
      total_revenue REAL DEFAULT 0,
      production_date TEXT NOT NULL,
      notes TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (batch_id) REFERENCES batches(id)
    );
  `);

  try {
    db.run('ALTER TABLE egg_production ADD COLUMN batch_id INTEGER');
  } catch (e) {
  }
  try {
    db.run('ALTER TABLE egg_production ADD COLUMN extra_eggs INTEGER DEFAULT 0');
  } catch (e) {
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS bird_sales (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      batch_id INTEGER,
      number_sold INTEGER NOT NULL,
      price_per_bird REAL NOT NULL,
      total_revenue REAL DEFAULT 0,
      sale_date TEXT NOT NULL,
      buyer_name TEXT,
      notes TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (batch_id) REFERENCES batches(id)
    );
  `);

  try {
    db.run('ALTER TABLE bird_sales ADD COLUMN batch_id INTEGER');
  } catch (e) {
    // Column already exists
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS husks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      batch_id INTEGER,
      quantity REAL NOT NULL,
      cost REAL NOT NULL,
      husks_date TEXT NOT NULL,
      notes TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (batch_id) REFERENCES batches(id)
    );
  `);

  try {
    db.run('ALTER TABLE husks ADD COLUMN batch_id INTEGER');
  } catch (e) {
    // Column already exists
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      batch_id INTEGER,
      expense_type TEXT NOT NULL,
      description TEXT,
      amount REAL NOT NULL,
      expense_date TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (batch_id) REFERENCES batches(id)
    );
  `);

  try {
    db.run('ALTER TABLE expenses ADD COLUMN batch_id INTEGER');
  } catch (e) {
    // Column already exists
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS batches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);

  saveDB();
  
  return dbWrapper;
}

function saveDB() {
  if (db) {
    const data = db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(dbPath, buffer);
  }
}

const dbWrapper = {
  prepare: (sql) => ({
    all: (...params) => {
      try {
        const stmt = db.prepare(sql);
        if (params.length > 0) stmt.bind(params);
        const results = [];
        while (stmt.step()) {
          const columns = stmt.getColumnNames();
          const row = stmt.get();
          const obj = {};
          columns.forEach((col, i) => obj[col] = row[i]);
          results.push(obj);
        }
        stmt.free();
        return results;
      } catch (e) {
        console.error('SQL all error:', e.message, sql);
        return [];
      }
    },
    get: (...params) => {
      try {
        const stmt = db.prepare(sql);
        if (params.length > 0 && params[0] !== undefined) stmt.bind(params);
        if (!stmt.step()) {
          stmt.free();
          return {};
        }
        const columns = stmt.getColumnNames();
        const row = stmt.get();
        stmt.free();
        const obj = {};
        columns.forEach((col, i) => obj[col] = row[i]);
        return obj;
      } catch (e) {
        console.error('SQL get error:', e.message, sql);
        return {};
      }
    },
    run: (...params) => {
      try {
        const stmt = db.prepare(sql);
        if (params.length > 0) stmt.bind(params);
        stmt.step();
        stmt.free();
        saveDB();
        const info = db.exec('SELECT last_insert_rowid() as id, changes() as changes');
        return {
          lastInsertRowid: info[0]?.values[0]?.[0] || 0,
          changes: info[0]?.values[0]?.[1] || 0
        };
      } catch (e) {
        console.error('SQL run error:', e.message, sql);
        return { lastInsertRowid: 0, changes: 0 };
      }
    }
  })
};

module.exports = dbWrapper;
module.exports.initDB = initDB;
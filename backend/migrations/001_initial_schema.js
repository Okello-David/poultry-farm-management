// The schema as it existed before migrations were introduced.
//
// Written with IF NOT EXISTS and tolerant ALTERs so it is safe to run against a
// database that already has these tables from the pre-migration era. Fresh
// databases get the whole schema from this one migration.

const TABLES = [
  `CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  )`,

  `CREATE TABLE IF NOT EXISTS batches (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  )`,

  `CREATE TABLE IF NOT EXISTS birds (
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
  )`,

  `CREATE TABLE IF NOT EXISTS feed (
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
  )`,

  `CREATE TABLE IF NOT EXISTS treatments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    batch_id INTEGER,
    name TEXT NOT NULL,
    cost REAL DEFAULT 0,
    treatment_date TEXT NOT NULL,
    notes TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (batch_id) REFERENCES batches(id)
  )`,

  `CREATE TABLE IF NOT EXISTS egg_production (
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
  )`,

  `CREATE TABLE IF NOT EXISTS bird_sales (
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
  )`,

  `CREATE TABLE IF NOT EXISTS husks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    batch_id INTEGER,
    quantity REAL NOT NULL,
    cost REAL NOT NULL,
    husks_date TEXT NOT NULL,
    notes TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (batch_id) REFERENCES batches(id)
  )`,

  `CREATE TABLE IF NOT EXISTS expenses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    batch_id INTEGER,
    expense_type TEXT NOT NULL,
    description TEXT,
    amount REAL NOT NULL,
    expense_date TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (batch_id) REFERENCES batches(id)
  )`
];

// Columns added after the original tables shipped. Databases created before
// those changes need them; newer ones already have them, and SQLite reports a
// duplicate column as an error, so each is attempted independently.
const BACKFILL_COLUMNS = [
  ['users', 'name TEXT'],
  ['birds', 'batch_id INTEGER'],
  ['feed', 'batch_id INTEGER'],
  ['treatments', 'batch_id INTEGER'],
  ['egg_production', 'batch_id INTEGER'],
  ['egg_production', 'extra_eggs INTEGER DEFAULT 0'],
  ['bird_sales', 'batch_id INTEGER'],
  ['husks', 'batch_id INTEGER'],
  ['expenses', 'batch_id INTEGER']
];

module.exports = {
  id: 1,
  name: 'initial_schema',
  up(db) {
    for (const sql of TABLES) {
      db.exec(sql);
    }

    for (const [table, definition] of BACKFILL_COLUMNS) {
      try {
        db.exec(`ALTER TABLE ${table} ADD COLUMN ${definition}`);
      } catch (error) {
        // Only "duplicate column name" is expected here. Anything else is a
        // real problem, but this migration must stay runnable against the
        // pre-migration databases where these columns may or may not exist.
        if (!/duplicate column/i.test(error.message)) throw error;
      }
    }
  }
};

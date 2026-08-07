const test = require('node:test');
const assert = require('node:assert');
const Database = require('better-sqlite3');

const { runMigrations } = require('../models/migrations');

// Migrations are driven against an in-memory database rather than through
// initDB, so these tests touch no files and cannot damage a real one. The
// runner takes a raw better-sqlite3 connection, which is exactly what this is.
const freshDb = () => {
  const db = new Database(':memory:');
  db.pragma('foreign_keys = ON');
  return db;
};

const tableNames = (db) =>
  db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
    .all().map(row => row.name);

const EXPECTED_TABLES = [
  'users', 'farms', 'farm_members', 'farm_settings',
  'breeds', 'breed_standards', 'contacts', 'cost_categories',
  'batches', 'bird_events', 'health_observations', 'egg_collections',
  'sales', 'costs', 'alerts', 'audit_log', 'schema_migrations'
];

// The seven tables the restructure replaced. Their absence is the point of
// migration 003; if any survives, something re-created it.
const REMOVED_TABLES = [
  'birds', 'feed', 'treatments', 'husks', 'expenses',
  'egg_production', 'bird_sales'
];

test('a fresh database gets the full target schema', async (t) => {
  const db = freshDb();
  const applied = runMigrations(db);

  await t.test('applies every migration once', () => {
    assert.strictEqual(applied.length, 4);
    assert.deepStrictEqual(applied.map(m => m.id), [1, 2, 3, 4]);
  });

  await t.test('creates every table the application expects', () => {
    const tables = tableNames(db);
    for (const name of EXPECTED_TABLES) {
      assert.ok(tables.includes(name), `missing table: ${name}`);
    }
  });

  await t.test('drops the tables the restructure replaced', () => {
    const tables = tableNames(db);
    for (const name of REMOVED_TABLES) {
      assert.ok(!tables.includes(name), `table should have been dropped: ${name}`);
    }
  });

  await t.test('creates the tenant-first indexes', () => {
    const indexes = db.prepare(
      "SELECT name FROM sqlite_master WHERE type = 'index' AND name LIKE 'idx_%'"
    ).all().map(row => row.name);

    assert.strictEqual(indexes.length, 13);
    // The shape every list and aggregate query uses.
    assert.ok(indexes.includes('idx_costs_scope'));
    assert.ok(indexes.includes('idx_sales_scope'));
    assert.ok(indexes.includes('idx_egg_collections_scope'));
  });

  await t.test('drops the index that duplicated the UNIQUE on users.email', () => {
    const indexes = db.prepare(
      "SELECT name FROM sqlite_master WHERE type = 'index'"
    ).all().map(row => row.name);
    assert.ok(!indexes.includes('idx_users_email'));
  });

  await t.test('sales.total is a generated column, not application-maintained', () => {
    const sql = db.prepare(
      "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'sales'"
    ).get().sql;
    assert.match(sql, /GENERATED ALWAYS/);
  });

  await t.test('leaves no referential damage', () => {
    assert.strictEqual(db.pragma('foreign_key_check').length, 0);
  });

  db.close();
});

test('reference data is seeded once', async (t) => {
  const db = freshDb();
  runMigrations(db);

  const count = (table) => db.prepare(`SELECT COUNT(*) as c FROM ${table}`).get().c;

  await t.test('cost categories cover every kind', () => {
    assert.strictEqual(count('cost_categories'), 12);
    const kinds = db.prepare('SELECT DISTINCT kind FROM cost_categories').all()
      .map(row => row.kind).sort();
    assert.deepStrictEqual(kinds, [
      'bedding', 'equipment', 'feed', 'labour', 'other',
      'transport', 'treatment', 'utilities'
    ]);
  });

  await t.test('breeds come with performance curves', () => {
    assert.strictEqual(count('breeds'), 5);
    assert.ok(count('breed_standards') > 0);

    // Every breed needs a curve, or benchmark comparison silently returns null
    // and four of the recommendation rules never fire.
    const withoutStandards = db.prepare(`
      SELECT b.name FROM breeds b
      LEFT JOIN breed_standards s ON s.breed_id = b.id
      WHERE s.breed_id IS NULL
    `).all();
    assert.deepStrictEqual(withoutStandards, []);
  });

  await t.test('seeded rows are system-wide, not owned by a farm', () => {
    assert.strictEqual(
      db.prepare('SELECT COUNT(*) as c FROM cost_categories WHERE farm_id IS NOT NULL').get().c,
      0
    );
  });

  db.close();
});

test('the runner is idempotent', async (t) => {
  const db = freshDb();
  runMigrations(db);

  await t.test('a second run applies nothing', () => {
    assert.strictEqual(runMigrations(db).length, 0);
  });

  await t.test('each migration is recorded exactly once', () => {
    const rows = db.prepare('SELECT id FROM schema_migrations ORDER BY id').all();
    assert.deepStrictEqual(rows.map(r => r.id), [1, 2, 3, 4]);
  });

  await t.test('the seed does not double up', () => {
    runMigrations(db);
    assert.strictEqual(db.prepare('SELECT COUNT(*) as c FROM cost_categories').get().c, 12);
  });

  db.close();
});

// This is the path the real poultry_farm.db would take. Accounts have to
// survive it — records deliberately do not.
test('upgrading a pre-restructure database keeps its accounts', async (t) => {
  const db = freshDb();
  const migrations = require('../migrations');

  // Apply only 001 and 002, the state a deployed database was in.
  db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
    id INTEGER PRIMARY KEY, name TEXT NOT NULL,
    applied_at TEXT DEFAULT CURRENT_TIMESTAMP)`);
  const record = db.prepare('INSERT INTO schema_migrations (id, name) VALUES (?, ?)');
  for (const migration of migrations.filter(m => m.id <= 2)) {
    migration.up(db);
    record.run(migration.id, migration.name);
  }

  db.prepare('INSERT INTO users (name, email, password) VALUES (?, ?, ?)')
    .run('Micheal', 'm@farm.ug', 'hashed');
  db.prepare('INSERT INTO birds (batch_id, record_date, total_birds) VALUES (?, ?, ?)')
    .run(null, '2026-01-01', 400);

  runMigrations(db);

  await t.test('the account survives with its password intact', () => {
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get('m@farm.ug');
    assert.ok(user);
    assert.strictEqual(user.password, 'hashed');
  });

  await t.test('the user is made owner of exactly one farm', () => {
    const farms = db.prepare('SELECT * FROM farms').all();
    assert.strictEqual(farms.length, 1);
    assert.strictEqual(farms[0].name, "Micheal's Farm");

    const membership = db.prepare('SELECT * FROM farm_members').all();
    assert.strictEqual(membership.length, 1);
    assert.strictEqual(membership[0].role, 'owner');
  });

  await t.test('the farm gets its settings row', () => {
    const settings = db.prepare('SELECT * FROM farm_settings').get();
    assert.ok(settings);
    assert.strictEqual(settings.eggs_per_tray, 30);
  });

  await t.test('the old record tables are gone', () => {
    assert.ok(!tableNames(db).includes('birds'));
  });

  db.close();
});

// Minimal forward-only migration runner.
//
// Schema evolution used to be `CREATE TABLE IF NOT EXISTS` plus a pile of
// `try { ALTER TABLE ... } catch {}` blocks: unversioned, unordered, and unable
// to tell "column already exists" from a real failure. There was no way to know
// what schema a given database file was at.
//
// Migrations are plain objects with an `id` and an `up(db)`. They run in id
// order, exactly once each, inside a transaction, and are recorded in
// schema_migrations. `db` is the raw better-sqlite3 connection, not the query
// wrapper — migrations issue DDL and need `exec`.

const migrations = require('../migrations');

function ensureMigrationsTable(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);
}

function appliedIds(db) {
  const rows = db.prepare('SELECT id FROM schema_migrations').all();
  return new Set(rows.map(row => row.id));
}

/**
 * Apply every migration that has not run yet.
 * @returns {Array<{id: number, name: string}>} the migrations applied this run
 */
function runMigrations(db) {
  ensureMigrationsTable(db);

  const already = appliedIds(db);
  const pending = migrations
    .filter(migration => !already.has(migration.id))
    .sort((a, b) => a.id - b.id);

  const applied = [];
  const record = db.prepare('INSERT INTO schema_migrations (id, name) VALUES (?, ?)');

  for (const migration of pending) {
    // Each migration is atomic: a failure half-way cannot leave the schema in a
    // state that is neither the old one nor the new one.
    //
    // Foreign key enforcement is suspended for the duration. Migrations
    // legitimately drop and rebuild tables, and SQLite defers FK checks to
    // COMMIT — `foreign_keys` cannot be changed inside a transaction, so it is
    // toggled outside it.
    const foreignKeysWereOn = db.pragma('foreign_keys', { simple: true }) === 1;
    if (foreignKeysWereOn) db.pragma('foreign_keys = OFF');

    try {
      db.transaction(() => {
        migration.up(db);
        record.run(migration.id, migration.name);
      })();
      applied.push({ id: migration.id, name: migration.name });
    } catch (error) {
      throw new Error(
        `Migration ${migration.id} (${migration.name}) failed: ${error.message}`
      );
    } finally {
      if (foreignKeysWereOn) db.pragma('foreign_keys = ON');
    }

    // Catch any referential damage the migration introduced, rather than
    // discovering it later at an unrelated query.
    const violations = db.pragma('foreign_key_check');
    if (violations.length > 0) {
      throw new Error(
        `Migration ${migration.id} (${migration.name}) left ${violations.length} ` +
        `foreign key violation(s): ${JSON.stringify(violations.slice(0, 5))}`
      );
    }
  }

  return applied;
}

module.exports = { runMigrations };

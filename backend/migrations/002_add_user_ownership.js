// Ownership.
//
// Before this migration no table recorded who owned a row, so every
// authenticated user could read and modify every other user's data — there was
// no query anywhere that filtered by user. Combined with open registration,
// anyone who could reach the URL could read the farm's entire financial history.
//
// Every record table gets a user_id. Existing rows are backfilled to the oldest
// user, which is correct for the current single-farm deployment: all existing
// data belongs to that farm's owner.
//
// The column is named user_id rather than farm_id deliberately. Today one user
// is one farm; when multi-user farms arrive, a farms table is introduced and
// user_id becomes farm_id in a later migration. Adding the column now is what
// makes that a mechanical change rather than a rewrite.

const OWNED_TABLES = [
  'batches',
  'birds',
  'feed',
  'treatments',
  'egg_production',
  'bird_sales',
  'husks',
  'expenses'
];

// The date column each table is filtered by. Indexes are composite on
// (user_id, batch_id, date) because that is the exact shape of every list and
// aggregate query the app issues — previously all of them were full table
// scans, since the database had no indexes at all.
const DATE_COLUMNS = {
  batches: null,
  birds: 'record_date',
  feed: 'feed_date',
  treatments: 'treatment_date',
  egg_production: 'production_date',
  bird_sales: 'sale_date',
  husks: 'husks_date',
  expenses: 'expense_date'
};

module.exports = {
  id: 2,
  name: 'add_user_ownership',
  up(db) {
    for (const table of OWNED_TABLES) {
      try {
        db.exec(`ALTER TABLE ${table} ADD COLUMN user_id INTEGER REFERENCES users(id)`);
      } catch (error) {
        if (!/duplicate column/i.test(error.message)) throw error;
      }
    }

    // Backfill to the oldest account. On a fresh database there are no users
    // and no rows, so this is a no-op.
    const owner = db.prepare('SELECT MIN(id) as id FROM users').get();
    const ownerId = owner ? owner.id : null;

    if (ownerId !== null) {
      for (const table of OWNED_TABLES) {
        db.prepare(`UPDATE ${table} SET user_id = ? WHERE user_id IS NULL`).run(ownerId);
      }
    }

    for (const table of OWNED_TABLES) {
      const dateColumn = DATE_COLUMNS[table];
      const columns = dateColumn
        ? `user_id, batch_id, ${dateColumn}`
        : 'user_id';
      db.exec(`CREATE INDEX IF NOT EXISTS idx_${table}_scope ON ${table} (${columns})`);
    }

    // idx_users_email is deliberately NOT created here any more: the UNIQUE
    // constraint on users.email already produces an implicit index, so it was a
    // duplicate. Migration 003 drops it for databases that got it.
  }
};

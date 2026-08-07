const test = require('node:test');
const assert = require('node:assert');
const Database = require('better-sqlite3');

const { runMigrations } = require('../models/migrations');

// Constraints the schema declares but that were never enforced before
// `PRAGMA foreign_keys = ON`. Until then every FOREIGN KEY was a comment and
// orphaned, unowned or nonsensical rows were all representable, so these are
// the assertions worth having.
//
// Everything asserts on the SQLite extended result code rather than the message
// text, which is not part of any contract.

const setup = () => {
  const db = new Database(':memory:');
  db.pragma('foreign_keys = ON');
  runMigrations(db);

  const farmId = db.prepare('INSERT INTO farms (name) VALUES (?)').run('Test Farm').lastInsertRowid;
  db.prepare('INSERT INTO farm_settings (farm_id) VALUES (?)').run(farmId);
  const batchId = db.prepare(`
    INSERT INTO batches (farm_id, name, start_date, initial_count, breed_id)
    VALUES (?, ?, ?, ?, 1)
  `).run(farmId, 'Flock A', '2026-01-01', 500).lastInsertRowid;

  return { db, farmId, batchId };
};

/** Asserts that `fn` throws a SQLite error with the given extended code. */
const rejects = (fn, code, description) => {
  try {
    fn();
  } catch (error) {
    assert.strictEqual(error.code, code, `${description}: wrong code`);
    return;
  }
  assert.fail(`${description}: expected the database to reject this`);
};

test('foreign keys are enforced', async (t) => {
  const { db, farmId, batchId } = setup();

  await t.test('a record cannot reference a flock that does not exist', () => {
    rejects(
      () => db.prepare(`
        INSERT INTO bird_events (farm_id, batch_id, event_date, event_type, quantity)
        VALUES (?, 999999, '2026-02-01', 'died', 5)
      `).run(farmId),
      'SQLITE_CONSTRAINT_FOREIGNKEY',
      'bogus batch_id'
    );
  });

  await t.test('a cost cannot reference a category that does not exist', () => {
    rejects(
      () => db.prepare(`
        INSERT INTO costs (farm_id, incurred_on, category_id, amount)
        VALUES (?, '2026-02-01', 999999, 1000)
      `).run(farmId),
      'SQLITE_CONSTRAINT_FOREIGNKEY',
      'bogus category_id'
    );
  });

  await t.test('RESTRICT stops a flock with records being deleted', () => {
    db.prepare(`
      INSERT INTO bird_events (farm_id, batch_id, event_date, event_type, quantity)
      VALUES (?, ?, '2026-02-01', 'died', 5)
    `).run(farmId, batchId);

    // SQLite reports a RESTRICT violation as _TRIGGER rather than _FOREIGNKEY,
    // which is why errorHandler maps that code to 409 rather than 400.
    rejects(
      () => db.prepare('DELETE FROM batches WHERE id = ?').run(batchId),
      'SQLITE_CONSTRAINT_TRIGGER',
      'deleting a flock with records'
    );
  });

  await t.test('CASCADE clears everything below a farm', () => {
    db.prepare('DELETE FROM bird_events WHERE farm_id = ?').run(farmId);
    db.prepare('DELETE FROM farms WHERE id = ?').run(farmId);

    assert.strictEqual(db.prepare('SELECT COUNT(*) as c FROM batches').get().c, 0);
    assert.strictEqual(db.prepare('SELECT COUNT(*) as c FROM farm_settings').get().c, 0);
  });

  db.close();
});

test('CHECK constraints reject nonsense', async (t) => {
  const { db, farmId, batchId } = setup();

  const cases = [
    ['a flock cannot start with no birds',
      () => db.prepare(`INSERT INTO batches (farm_id, name, start_date, initial_count)
                        VALUES (?, 'Empty', '2026-01-01', 0)`).run(farmId)],
    ['dates must be ISO, not any old format',
      () => db.prepare(`INSERT INTO batches (farm_id, name, start_date, initial_count)
                        VALUES (?, 'Slashes', '2026/01/01', 10)`).run(farmId)],
    ['a bird event must move at least one bird',
      () => db.prepare(`INSERT INTO bird_events (farm_id, batch_id, event_date, event_type, quantity)
                        VALUES (?, ?, '2026-02-01', 'died', 0)`).run(farmId, batchId)],
    ['selling is not a bird event — it belongs in sales',
      () => db.prepare(`INSERT INTO bird_events (farm_id, batch_id, event_date, event_type, quantity)
                        VALUES (?, ?, '2026-02-01', 'sold', 5)`).run(farmId, batchId)],
    ['more eggs cannot break than were collected',
      () => db.prepare(`INSERT INTO egg_collections (farm_id, batch_id, collected_on, eggs_collected, eggs_broken)
                        VALUES (?, ?, '2026-03-01', 10, 400)`).run(farmId, batchId)],
    ['a sale must have a unit the schema knows',
      () => db.prepare(`INSERT INTO sales (farm_id, batch_id, sale_date, item_type, quantity, unit, unit_price)
                        VALUES (?, ?, '2026-03-01', 'eggs', 10, 'crate', 400)`).run(farmId, batchId)],
    ['a sale must be of something the farm sells',
      () => db.prepare(`INSERT INTO sales (farm_id, batch_id, sale_date, item_type, quantity, unit, unit_price)
                        VALUES (?, ?, '2026-03-01', 'wheat', 10, 'kg', 400)`).run(farmId, batchId)],
    ['a cost cannot be negative',
      () => db.prepare(`INSERT INTO costs (farm_id, incurred_on, category_id, amount)
                        VALUES (?, '2026-02-01', 1, -1)`).run(farmId)],
    ['a role must be one of the four ranks',
      () => db.prepare(`INSERT INTO farm_members (farm_id, user_id, role) VALUES (?, 1, 'admin')`).run(farmId)],
    ['an alert severity must be one the UI can render',
      () => db.prepare(`INSERT INTO alerts (farm_id, alert_type, severity, triggered_on, message)
                        VALUES (?, 'mortality', 'urgent', '2026-02-01', 'x')`).run(farmId)]
  ];

  for (const [description, fn] of cases) {
    await t.test(description, () => rejects(fn, 'SQLITE_CONSTRAINT_CHECK', description));
  }

  db.close();
});

test('UNIQUE constraints stop duplicate records', async (t) => {
  const { db, farmId, batchId } = setup();

  await t.test('one egg collection per flock per day', () => {
    db.prepare(`INSERT INTO egg_collections (farm_id, batch_id, collected_on, eggs_collected)
                VALUES (?, ?, '2026-03-01', 300)`).run(farmId, batchId);

    rejects(
      () => db.prepare(`INSERT INTO egg_collections (farm_id, batch_id, collected_on, eggs_collected)
                        VALUES (?, ?, '2026-03-01', 100)`).run(farmId, batchId),
      'SQLITE_CONSTRAINT_UNIQUE',
      'duplicate collection date'
    );
  });

  await t.test('one health observation per flock per day', () => {
    db.prepare(`INSERT INTO health_observations (farm_id, batch_id, observed_on, sick_count)
                VALUES (?, ?, '2026-03-01', 4)`).run(farmId, batchId);

    rejects(
      () => db.prepare(`INSERT INTO health_observations (farm_id, batch_id, observed_on, sick_count)
                        VALUES (?, ?, '2026-03-01', 9)`).run(farmId, batchId),
      'SQLITE_CONSTRAINT_UNIQUE',
      'duplicate observation date'
    );
  });

  await t.test('flock names are unique within a farm', () => {
    rejects(
      () => db.prepare(`INSERT INTO batches (farm_id, name, start_date, initial_count)
                        VALUES (?, 'Flock A', '2026-01-01', 100)`).run(farmId),
      'SQLITE_CONSTRAINT_UNIQUE',
      'duplicate flock name'
    );
  });

  await t.test('the same name is fine on a different farm', () => {
    const other = db.prepare('INSERT INTO farms (name) VALUES (?)').run('Other Farm').lastInsertRowid;
    db.prepare(`INSERT INTO batches (farm_id, name, start_date, initial_count)
                VALUES (?, 'Flock A', '2026-01-01', 100)`).run(other);
    assert.strictEqual(db.prepare('SELECT COUNT(*) as c FROM batches').get().c, 2);
  });

  db.close();
});

test('required columns are required', async (t) => {
  const { db, farmId } = setup();

  await t.test('a cost must have a category', () => {
    rejects(
      () => db.prepare(`INSERT INTO costs (farm_id, incurred_on, amount)
                        VALUES (?, '2026-02-01', 1000)`).run(farmId),
      'SQLITE_CONSTRAINT_NOTNULL',
      'cost without category_id'
    );
  });

  await t.test('a record must belong to a farm', () => {
    rejects(
      () => db.prepare(`INSERT INTO costs (incurred_on, category_id, amount)
                        VALUES ('2026-02-01', 1, 1000)`).run(),
      'SQLITE_CONSTRAINT_NOTNULL',
      'cost without farm_id'
    );
  });

  db.close();
});

test('sale totals are computed by the database, not the application', async (t) => {
  const { db, farmId, batchId } = setup();

  await t.test('total is quantity x unit_price without anyone calculating it', () => {
    const id = db.prepare(`
      INSERT INTO sales (farm_id, batch_id, sale_date, item_type, quantity, unit, unit_price)
      VALUES (?, ?, '2026-03-01', 'eggs', 30, 'egg', 350)
    `).run(farmId, batchId).lastInsertRowid;

    assert.strictEqual(db.prepare('SELECT total FROM sales WHERE id = ?').get(id).total, 10500);
  });

  await t.test('the application cannot write total directly, so it cannot drift', () => {
    assert.throws(() => db.prepare(`
      INSERT INTO sales (farm_id, batch_id, sale_date, item_type, quantity, unit, unit_price, total)
      VALUES (?, ?, '2026-03-02', 'eggs', 30, 'egg', 350, 1)
    `).run(farmId, batchId), /generated column/i);
  });

  db.close();
});

// Two binding behaviours that produced silent corruption and guaranteed 500s
// respectively. Pinned here so the normalization in models/database.js and the
// coercion in routes/resources.js cannot quietly be removed.
test('binding hazards the wrapper has to absorb', async (t) => {
  const { db, farmId } = setup();

  await t.test('better-sqlite3 rejects booleans outright', () => {
    assert.throws(
      () => db.prepare(`INSERT INTO costs (farm_id, incurred_on, category_id, amount, is_capital)
                        VALUES (?, '2026-02-01', 1, 1000, ?)`).run(farmId, true),
      /can only bind/i
    );
  });

  await t.test('an INTEGER column silently accepts a fractional value', () => {
    const id = db.prepare(`INSERT INTO costs (farm_id, incurred_on, category_id, amount)
                           VALUES (?, '2026-02-01', 1, ?)`).run(farmId, 450.75).lastInsertRowid;

    // SQLite's type affinity does not round — it stores the REAL. Money is
    // whole shillings, so the rounding has to happen before the bind.
    assert.strictEqual(db.prepare('SELECT amount FROM costs WHERE id = ?').get(id).amount, 450.75);
  });

  db.close();
});

// The mapping that decides whether a farmer sees "already recorded for that
// date" or "Internal server error".
test('constraint violations reach the client as 4xx', async (t) => {
  const { errorHandler } = require('../middleware/errorHandler');

  const run = (code) => {
    const error = new Error('Database query failed');
    error.name = 'DatabaseError';
    error.cause = { code };

    let status = null;
    let body = null;
    const res = {
      status(value) { status = value; return this; },
      json(value) { body = value; return this; }
    };
    errorHandler(error, { method: 'POST', originalUrl: '/api/x' }, res, () => {});
    return { status, body };
  };

  await t.test('a duplicate is a conflict, not a server fault', () => {
    assert.strictEqual(run('SQLITE_CONSTRAINT_UNIQUE').status, 409);
  });

  await t.test('a bad reference is a bad request', () => {
    assert.strictEqual(run('SQLITE_CONSTRAINT_FOREIGNKEY').status, 400);
  });

  await t.test('a failed CHECK is a bad request', () => {
    assert.strictEqual(run('SQLITE_CONSTRAINT_CHECK').status, 400);
  });

  await t.test('a missing required field is a bad request', () => {
    assert.strictEqual(run('SQLITE_CONSTRAINT_NOTNULL').status, 400);
  });

  await t.test('a RESTRICT violation is a conflict', () => {
    assert.strictEqual(run('SQLITE_CONSTRAINT_TRIGGER').status, 409);
  });

  await t.test('an unrecognised constraint is still the caller\'s fault', () => {
    assert.strictEqual(run('SQLITE_CONSTRAINT_SOMETHING_NEW').status, 400);
  });

  await t.test('a genuine database fault is still a 500', () => {
    assert.strictEqual(run('SQLITE_IOERR').status, 500);
  });

  await t.test('the client is never told which table or column failed', () => {
    assert.ok(!/costs|batches|farm_id/.test(run('SQLITE_CONSTRAINT_UNIQUE').body.message));
  });
});

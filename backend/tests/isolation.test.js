const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs');

// The repositories bind to the singleton connection, which needs a real file,
// so DB_PATH is set before anything is required. config.js reads it at load and
// models/database.js resolves it at initDB time.
const dbPath = path.join(os.tmpdir(), `poultry-isolation-${process.pid}-${Date.now()}.db`);
process.env.DB_PATH = dbPath;
process.env.JWT_SECRET = process.env.JWT_SECRET || 'a'.repeat(48);

const { initDB, closeDB } = require('../models/database');
const repos = require('../repositories');
const analyticsService = require('../services/analyticsService');
const financialService = require('../services/financialService');

// farm_id is a security boundary, not a convenience. Every one of these was
// representable before the restructure: ownership was per-user, declared but
// unenforced, and buildFilter did not exist to fail closed.

const cleanup = () => {
  closeDB();
  for (const suffix of ['', '-wal', '-shm']) {
    try { fs.unlinkSync(`${dbPath}${suffix}`); } catch { /* never existed */ }
  }
};

/** A farm with one flock and one of each kind of record. */
const seedFarm = (name, { eggs, costAmount, saleQty, salePrice }) => {
  const userId = repos.users.createWithFarm({
    name, email: `${name}@test.ug`, passwordHash: 'x', farmName: `${name} Farm`
  });

  const farmId = userId.farmId;
  const batchId = repos.batches.create({
    farm_id: farmId, name: 'Flock', start_date: '2026-01-01',
    initial_count: 500, breed_id: 1, created_by: userId.userId
  }).id;

  repos.birdEvents.create({
    farm_id: farmId, batch_id: batchId, event_date: '2026-02-01',
    event_type: 'died', quantity: 10, created_by: userId.userId
  });
  repos.eggCollections.create({
    farm_id: farmId, batch_id: batchId, collected_on: '2026-03-01',
    eggs_collected: eggs, eggs_broken: 0, created_by: userId.userId
  });
  repos.costs.create({
    farm_id: farmId, batch_id: batchId, incurred_on: '2026-03-01',
    category_id: 1, amount: costAmount, quantity: 50, unit: 'kg', created_by: userId.userId
  });
  repos.sales.create({
    farm_id: farmId, batch_id: batchId, sale_date: '2026-03-02',
    item_type: 'eggs', quantity: saleQty, unit: 'egg', unit_price: salePrice,
    amount_paid: 0, created_by: userId.userId
  });
  repos.alerts.raise({
    farm_id: farmId, batch_id: batchId, alert_type: 'mortality',
    severity: 'warning', triggered_on: '2026-03-01', message: 'test'
  });

  return { userId: userId.userId, farmId, batchId };
};

let A;
let B;

test('setup', async () => {
  await initDB();
  A = seedFarm('alpha', { eggs: 300, costAmount: 100000, saleQty: 100, salePrice: 400 });
  B = seedFarm('bravo', { eggs: 900, costAmount: 777000, saleQty: 50, salePrice: 900 });
});

test('one farm cannot read another', async (t) => {
  await t.test('lists contain only your own flocks', () => {
    const mine = repos.batches.getAll({ farm_id: A.farmId });
    assert.strictEqual(mine.length, 1);
    assert.strictEqual(mine[0].id, A.batchId);
  });

  await t.test('fetching another farm\'s flock by id returns nothing', () => {
    assert.strictEqual(repos.batches.getById(B.batchId, A.farmId), undefined);
  });

  await t.test('record lists are scoped', () => {
    for (const repo of [repos.birdEvents, repos.eggCollections, repos.costs, repos.sales]) {
      const rows = repo.getAll({ farm_id: A.farmId });
      assert.strictEqual(rows.length, 1, `${repo.table} leaked rows`);
      assert.strictEqual(rows[0].farm_id, A.farmId);
    }
  });

  await t.test('aggregates do not sum across farms', () => {
    assert.strictEqual(repos.eggCollections.totals({ farm_id: A.farmId }).collected, 300);
    assert.strictEqual(
      repos.costs.totalsByKind({ farm_id: A.farmId }).reduce((n, r) => n + r.amount, 0),
      100000
    );
    assert.strictEqual(
      repos.sales.totalsByItem({ farm_id: A.farmId }).reduce((n, r) => n + r.revenue, 0),
      40000
    );
  });

  await t.test('reports do not leak the other farm', () => {
    const analytics = analyticsService.getAnalytics({ farm_id: A.farmId });
    assert.strictEqual(analytics.flock.total_batches, 1);
    assert.strictEqual(analytics.eggs.collected, 300);

    const financial = financialService.getSummary({ farm_id: A.farmId });
    assert.strictEqual(financial.summary.total_revenue, 40000);
  });
});

test('one farm cannot write to another', async (t) => {
  await t.test('updating another farm\'s flock changes nothing', () => {
    const changes = repos.batches.update(B.batchId, { name: 'Stolen' }, A.farmId, A.userId);
    assert.strictEqual(changes, 0);
    assert.strictEqual(repos.batches.getById(B.batchId, B.farmId).name, 'Flock');
  });

  await t.test('deleting another farm\'s record changes nothing', () => {
    const rows = repos.costs.getAll({ farm_id: B.farmId });
    assert.strictEqual(repos.costs.remove(rows[0].id, A.farmId), 0);
    assert.strictEqual(repos.costs.getAll({ farm_id: B.farmId }).length, 1);
  });

  await t.test('acknowledging another farm\'s alert changes nothing', () => {
    const theirs = repos.alerts.open(B.farmId)[0];
    assert.strictEqual(repos.alerts.acknowledge(theirs.id, A.farmId, A.userId), 0);
    assert.strictEqual(repos.alerts.open(B.farmId).length, 1);
  });

  await t.test('settings are per-farm', () => {
    repos.settings.update(A.farmId, { eggs_per_tray: 24 });
    assert.strictEqual(repos.settings.get(A.farmId).eggs_per_tray, 24);
    assert.strictEqual(repos.settings.get(B.farmId).eggs_per_tray, 30);
  });

  await t.test('custom categories are private, system ones are shared', () => {
    repos.costCategories.create({ farm_id: B.farmId, name: 'Bravo Only', kind: 'other' });

    const mine = repos.costCategories.list(A.farmId).map(row => row.name);
    assert.ok(mine.includes('Feed'), 'system categories should be visible to every farm');
    assert.ok(!mine.includes('Bravo Only'), 'another farm\'s category leaked');
  });
});

// buildFilter throwing on a missing farm_id is what makes the boundary safe by
// default: a query written without scoping fails loudly rather than quietly
// returning every farm's rows.
test('a query without a farm fails closed', async (t) => {
  await t.test('record repositories refuse to run unscoped', () => {
    for (const repo of [repos.costs, repos.sales, repos.eggCollections, repos.birdEvents]) {
      assert.throws(() => repo.getAll({}), /farm_id/i, `${repo.table} ran without a farm`);
    }
  });

  await t.test('flocks refuse too, via their own guard', () => {
    assert.throws(() => repos.batches.getAll({}), /farm_id/i);
  });

  await t.test('a malformed batch_id is rejected rather than ignored', () => {
    assert.throws(
      () => repos.costs.getAll({ farm_id: A.farmId, batch_id: 'abc' }),
      /batch_id/i
    );
  });
});

test('teardown', () => {
  cleanup();
});

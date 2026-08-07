const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs');
const { spawn } = require('node:child_process');

// The whole API, exercised against a real server process.
//
// server.js is spawned rather than imported, so this covers the actual boot
// path — which is precisely what was broken: the process could not start at
// all, and no amount of unit testing would have said so.

const PORT = 5178;
const BASE = `http://127.0.0.1:${PORT}/api`;
const dbPath = path.join(os.tmpdir(), `poultry-http-${process.pid}-${Date.now()}.db`);

let server;

/** Every request made, so the suite can assert no endpoint 5xx'd. */
const calls = [];

async function call(method, endpoint, { token, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const response = await fetch(`${BASE}${endpoint}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body)
  });

  const text = await response.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* some errors are not JSON */ }

  calls.push({ method, endpoint, status: response.status });
  return { status: response.status, body: json, text };
}

const startServer = () => new Promise((resolve, reject) => {
  server = spawn(process.execPath, ['server.js'], {
    cwd: path.join(__dirname, '..'),
    env: {
      ...process.env,
      PORT: String(PORT),
      DB_PATH: dbPath,
      JWT_SECRET: 'x'.repeat(48),
      // Every registrant gets their own farm, which is what makes the
      // cross-tenant checks below possible.
      REGISTRATION_MODE: 'open',
      NODE_ENV: 'test'
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });

  let stderr = '';
  server.stderr.on('data', chunk => { stderr += chunk; });
  server.on('exit', code => {
    if (code !== 0 && code !== null) reject(new Error(`server exited ${code}: ${stderr}`));
  });

  const deadline = Date.now() + 15000;
  const poll = async () => {
    try {
      const response = await fetch(`${BASE}/health`);
      if (response.ok) return resolve();
    } catch { /* not listening yet */ }
    if (Date.now() > deadline) return reject(new Error(`server never came up: ${stderr}`));
    setTimeout(poll, 200);
  };
  poll();
});

const stopServer = () => new Promise((resolve) => {
  if (!server || server.exitCode !== null) return resolve();
  server.removeAllListeners('exit');
  server.on('exit', resolve);
  server.kill('SIGTERM');
});

let owner;      // token for the farm under test
let intruder;   // token for a second, unrelated farm
let flockId;
let feedCategoryId;
let collectionId;

test('the server starts', async () => {
  await startServer();
  const health = await call('GET', '/health');
  assert.strictEqual(health.status, 200);
});

test('registration creates an account and its farm', async (t) => {
  const registered = await call('POST', '/auth/register', {
    body: { name: 'Micheal', email: 'micheal@farm.ug', password: 'password123' }
  });

  await t.test('returns a token and the new farm', () => {
    assert.strictEqual(registered.status, 201);
    assert.ok(registered.body.token);
    assert.strictEqual(registered.body.farm.name, "Micheal's Farm");
  });

  owner = registered.body.token;

  await t.test('the account can immediately use a farm-scoped route', async () => {
    // Registration used to create a user and no farm, so this was a 403
    // NO_FARM for every new account, on every route.
    const batches = await call('GET', '/batches', { token: owner });
    assert.strictEqual(batches.status, 200);
  });

  await t.test('the same email cannot register twice', async () => {
    const again = await call('POST', '/auth/register', {
      body: { name: 'Other', email: 'micheal@farm.ug', password: 'password123' }
    });
    assert.strictEqual(again.status, 400);
  });

  await t.test('login and token validation work', async () => {
    const login = await call('POST', '/auth/login', {
      body: { email: 'micheal@farm.ug', password: 'password123' }
    });
    assert.strictEqual(login.status, 200);

    const validated = await call('POST', '/auth/validate', { token: owner });
    assert.strictEqual(validated.status, 200);
    assert.strictEqual(validated.body.valid, true);
  });

  const second = await call('POST', '/auth/register', {
    body: { name: 'Intruder', email: 'intruder@other.ug', password: 'password123' }
  });
  intruder = second.body.token;
});

test('reference data is available to a new farm', async (t) => {
  await t.test('breeds and their standards', async () => {
    const breeds = await call('GET', '/breeds', { token: owner });
    assert.strictEqual(breeds.status, 200);
    assert.strictEqual(breeds.body.length, 5);

    const standards = await call('GET', `/breeds/${breeds.body[0].id}/standards`, { token: owner });
    assert.strictEqual(standards.status, 200);
    assert.ok(standards.body.length > 0);
  });

  await t.test('cost categories, including the seeded system ones', async () => {
    const categories = await call('GET', '/cost-categories', { token: owner });
    assert.strictEqual(categories.status, 200);
    assert.strictEqual(categories.body.length, 12);
    feedCategoryId = categories.body.find(row => row.kind === 'feed').id;
  });

  await t.test('settings come with usable defaults', async () => {
    const settings = await call('GET', '/settings', { token: owner });
    assert.strictEqual(settings.status, 200);
    assert.strictEqual(settings.body.eggs_per_tray, 30);
  });

  await t.test('settings can be changed', async () => {
    const updated = await call('PUT', '/settings', {
      token: owner, body: { eggs_per_tray: 30, mortality_threshold_pct: 4 }
    });
    assert.strictEqual(updated.status, 200);
  });

  await t.test('a nonsense threshold is rejected', async () => {
    const bad = await call('PUT', '/settings', {
      token: owner, body: { mortality_threshold_pct: 900 }
    });
    assert.strictEqual(bad.status, 400);
  });

  await t.test('the farm list works', async () => {
    const farms = await call('GET', '/farms', { token: owner });
    assert.strictEqual(farms.status, 200);
    assert.strictEqual(farms.body.length, 1);
  });
});

test('a flock needs the attributes that make it analyzable', async (t) => {
  await t.test('name and description alone are not enough', async () => {
    // The old form sent exactly this, and the old schema accepted it — which is
    // why mortality had no honest denominator.
    const incomplete = await call('POST', '/batches', {
      token: owner, body: { name: 'Flock B', description: 'no start date or count' }
    });
    assert.strictEqual(incomplete.status, 400);
  });

  await t.test('a full flock is created', async () => {
    const created = await call('POST', '/batches', {
      token: owner,
      body: {
        name: 'Flock A', breed_id: 1, start_date: '2026-01-05',
        initial_count: 500, acquisition_cost: 2500000, age_at_start_days: 112
      }
    });
    assert.strictEqual(created.status, 201);
    flockId = created.body.id;
  });

  await t.test('a duplicate name is a conflict, not a crash', async () => {
    const duplicate = await call('POST', '/batches', {
      token: owner,
      body: { name: 'Flock A', start_date: '2026-01-05', initial_count: 100 }
    });
    assert.strictEqual(duplicate.status, 409);
  });

  await t.test('it can be read back and updated', async () => {
    assert.strictEqual((await call('GET', '/batches', { token: owner })).status, 200);
    assert.strictEqual((await call('GET', `/batches/${flockId}`, { token: owner })).status, 200);
    assert.strictEqual(
      (await call('PUT', `/batches/${flockId}`, { token: owner, body: { notes: 'moved house' } })).status,
      200
    );
  });
});

test('records can be written and read', async (t) => {
  await t.test('bird movements', async () => {
    const died = await call('POST', '/bird-events', {
      token: owner,
      body: { batch_id: flockId, event_date: '2026-02-01', event_type: 'died', quantity: 10, cause: 'Heat' }
    });
    assert.strictEqual(died.status, 201);

    const culled = await call('POST', '/bird-events', {
      token: owner,
      body: { batch_id: flockId, event_date: '2026-02-02', event_type: 'culled', quantity: 5 }
    });
    assert.strictEqual(culled.status, 201);
  });

  await t.test('selling is not a movement type', async () => {
    const sold = await call('POST', '/bird-events', {
      token: owner,
      body: { batch_id: flockId, event_date: '2026-02-03', event_type: 'sold', quantity: 5 }
    });
    assert.strictEqual(sold.status, 400);
  });

  await t.test('health observations', async () => {
    const observed = await call('POST', '/health-observations', {
      token: owner,
      body: { batch_id: flockId, observed_on: '2026-02-05', sick_count: 4, symptoms: 'Lethargic' }
    });
    assert.strictEqual(observed.status, 201);
  });

  await t.test('one observation per flock per day', async () => {
    const again = await call('POST', '/health-observations', {
      token: owner, body: { batch_id: flockId, observed_on: '2026-02-05', sick_count: 9 }
    });
    assert.strictEqual(again.status, 409);
  });

  await t.test('egg collections', async () => {
    for (const day of ['01', '02', '03', '04', '05']) {
      const collected = await call('POST', '/egg-collections', {
        token: owner,
        body: { batch_id: flockId, collected_on: `2026-03-${day}`, eggs_collected: 300, eggs_broken: 5 }
      });
      assert.strictEqual(collected.status, 201);
      collectionId = collected.body.id;
    }
  });

  await t.test('the same day cannot be recorded twice', async () => {
    const again = await call('POST', '/egg-collections', {
      token: owner, body: { batch_id: flockId, collected_on: '2026-03-01', eggs_collected: 100 }
    });
    assert.strictEqual(again.status, 409);
  });

  await t.test('more eggs cannot break than were collected', async () => {
    const impossible = await call('POST', '/egg-collections', {
      token: owner,
      body: { batch_id: flockId, collected_on: '2026-03-20', eggs_collected: 10, eggs_broken: 400 }
    });
    assert.strictEqual(impossible.status, 400);
  });

  await t.test('the chart series reads oldest-first', async () => {
    const series = await call('GET', `/egg-collections/series?batch_id=${flockId}&limit=5`, { token: owner });
    assert.strictEqual(series.status, 200);
    const dates = series.body.map(row => row.collected_on);
    assert.deepStrictEqual(dates, [...dates].sort());
  });

  await t.test('sales, including one on credit', async () => {
    const birds = await call('POST', '/sales', {
      token: owner,
      body: {
        batch_id: flockId, sale_date: '2026-02-10', item_type: 'birds',
        quantity: 20, unit: 'bird', unit_price: 15000, amount_paid: 300000
      }
    });
    assert.strictEqual(birds.status, 201);

    const eggs = await call('POST', '/sales', {
      token: owner,
      body: {
        batch_id: flockId, sale_date: '2026-03-06', item_type: 'eggs',
        quantity: 200, unit: 'egg', unit_price: 400, amount_paid: 50000
      }
    });
    assert.strictEqual(eggs.status, 201);
  });

  await t.test('birds cannot be sold by the kilo', async () => {
    const wrong = await call('POST', '/sales', {
      token: owner,
      body: {
        batch_id: flockId, sale_date: '2026-03-07', item_type: 'birds',
        quantity: 5, unit: 'kg', unit_price: 100
      }
    });
    assert.strictEqual(wrong.status, 400);
  });

  await t.test('costs, including a capital purchase from a checkbox', async () => {
    const feed = await call('POST', '/costs', {
      token: owner,
      body: {
        batch_id: flockId, incurred_on: '2026-03-01', category_id: feedCategoryId,
        description: 'Layer Feed', quantity: 100, unit: 'kg', amount: 450000
      }
    });
    assert.strictEqual(feed.status, 201);

    // is_capital arrives as a JSON boolean from a checkbox. better-sqlite3
    // refuses to bind booleans, so this was a guaranteed 500.
    const feeder = await call('POST', '/costs', {
      token: owner,
      body: { incurred_on: '2026-03-02', category_id: feedCategoryId, amount: 80000, is_capital: true }
    });
    assert.strictEqual(feeder.status, 201);
  });

  await t.test('a cost against an unknown category is rejected', async () => {
    const orphan = await call('POST', '/costs', {
      token: owner, body: { incurred_on: '2026-03-01', category_id: 999999, amount: 1000 }
    });
    assert.strictEqual(orphan.status, 400);
  });

  await t.test('every list endpoint answers', async () => {
    for (const endpoint of ['/bird-events', '/health-observations', '/egg-collections', '/sales', '/costs']) {
      assert.strictEqual((await call('GET', endpoint, { token: owner })).status, 200, endpoint);
    }
  });

  await t.test('costs can be filtered to one kind', async () => {
    const feedOnly = await call('GET', '/costs?kind=feed', { token: owner });
    assert.strictEqual(feedOnly.status, 200);
    assert.strictEqual(feedOnly.body.length, 2);
  });

  await t.test('contacts', async () => {
    assert.strictEqual(
      (await call('POST', '/contacts', { token: owner, body: { name: 'Kato Stores', kind: 'supplier' } })).status,
      201
    );
    assert.strictEqual((await call('GET', '/contacts', { token: owner })).status, 200);
  });
});

// The whole point of the restructure. These numbers were all wrong before.
test('the reported numbers are right', async (t) => {
  await t.test('flock size is derived, not hand-maintained', async () => {
    const analytics = await call('GET', '/analytics', { token: owner });
    assert.strictEqual(analytics.status, 200);
    // 500 start, 10 died, 5 culled, 20 sold.
    assert.strictEqual(analytics.body.flock.current_birds, 465);
    assert.strictEqual(analytics.body.flock.total_losses, 15);
  });

  await t.test('mortality is measured against the birds at risk', async () => {
    const analytics = await call('GET', '/analytics', { token: owner });
    assert.strictEqual(analytics.body.flock.mortality_rate, 3);
  });

  await t.test('and does not move when more days are recorded', async () => {
    // The original defect: analytics summed a snapshot column, so the rate fell
    // the more diligently a farmer recorded. Nothing below changes a bird count.
    await call('POST', '/egg-collections', {
      token: owner, body: { batch_id: flockId, collected_on: '2026-03-10', eggs_collected: 280 }
    });
    await call('POST', '/costs', {
      token: owner, body: { incurred_on: '2026-03-10', category_id: feedCategoryId, amount: 5000 }
    });

    const after = await call('GET', '/analytics', { token: owner });
    assert.strictEqual(after.body.flock.mortality_rate, 3);
    assert.strictEqual(after.body.flock.current_birds, 465);
  });

  await t.test('credit sales are not counted as cash', async () => {
    const financial = await call('GET', '/financial', { token: owner });
    assert.strictEqual(financial.status, 200);
    // 20 birds x 15,000 = 300,000 (paid in full) + 200 eggs x 400 = 80,000 (50,000 paid)
    assert.strictEqual(financial.body.revenue.total, 380000);
    assert.strictEqual(financial.body.revenue.received, 350000);
    assert.strictEqual(financial.body.revenue.outstanding, 30000);
  });

  await t.test('the birds themselves count as a cost', async () => {
    const financial = await call('GET', '/financial', { token: owner });
    assert.strictEqual(financial.body.costs.acquisition, 2500000);
    assert.strictEqual(
      financial.body.costs.total,
      financial.body.costs.operating + financial.body.costs.acquisition
    );
  });

  await t.test('sale totals come from the database', async () => {
    const sales = await call('GET', '/sales', { token: owner });
    const eggSale = sales.body.find(row => row.item_type === 'eggs');
    assert.strictEqual(eggSale.total, 200 * 400);
  });

  await t.test('analytics and financial agree on how costs are grouped', async () => {
    const analytics = await call('GET', '/analytics', { token: owner });
    const financial = await call('GET', '/financial', { token: owner });
    // Both used to encode this differently — one a keyed map, one an array.
    assert.ok(Array.isArray(analytics.body.financials.costs.by_kind));
    assert.ok(Array.isArray(financial.body.costs.by_kind));
  });

  await t.test('performance is judged against the breed standard', async () => {
    const flock = await call('GET', `/analytics?batch_id=${flockId}`, { token: owner });
    assert.strictEqual(flock.status, 200);
    assert.ok(flock.body.benchmark, 'a flock with a breed should have a benchmark');
    assert.ok(typeof flock.body.batch.age_weeks === 'number');
  });

  await t.test('recommendations are grouped per flock', async () => {
    const recommendations = await call('GET', '/recommendations', { token: owner });
    assert.strictEqual(recommendations.status, 200);
    assert.ok(Array.isArray(recommendations.body.batches));
    assert.strictEqual(typeof recommendations.body.recommendations_count, 'number');
  });
});

test('alerts persist so a dismissal sticks', async (t) => {
  const opened = await call('GET', '/alerts', { token: owner });

  await t.test('alerts are raised', () => {
    assert.strictEqual(opened.status, 200);
    assert.ok(opened.body.alertCount > 0, 'expected this flock to raise something');
  });

  const alertId = opened.body.alerts[0].id;

  await t.test('acknowledging one removes it', async () => {
    assert.strictEqual((await call('POST', `/alerts/${alertId}/acknowledge`, { token: owner })).status, 200);

    const after = await call('GET', '/alerts', { token: owner });
    assert.ok(!after.body.alerts.some(a => a.id === alertId));
  });

  await t.test('and it stays gone on the next poll', async () => {
    // Alerts used to be recomputed on every request and never stored, so a
    // dismissed banner reappeared thirty seconds later.
    const repolled = await call('GET', '/alerts', { token: owner });
    assert.ok(!repolled.body.alerts.some(a => a.id === alertId));
  });

  await t.test('acknowledging it twice is a 404', async () => {
    assert.strictEqual((await call('POST', `/alerts/${alertId}/acknowledge`, { token: owner })).status, 404);
  });

  await t.test('acknowledging one that does not exist is a 404', async () => {
    assert.strictEqual((await call('POST', '/alerts/999999/acknowledge', { token: owner })).status, 404);
  });
});

test('the tenant boundary holds over HTTP', async (t) => {
  await t.test('another farm sees none of this data', async () => {
    const theirs = await call('GET', '/analytics', { token: intruder });
    assert.strictEqual(theirs.status, 200);
    assert.strictEqual(theirs.body.flock.total_batches, 0);

    for (const endpoint of ['/costs', '/sales', '/egg-collections', '/bird-events']) {
      const rows = await call('GET', endpoint, { token: intruder });
      assert.deepStrictEqual(rows.body, [], `${endpoint} leaked`);
    }
  });

  await t.test('another farm cannot read, change or delete this flock', async () => {
    for (const method of ['GET', 'PUT', 'DELETE']) {
      const attempt = await call(method, `/batches/${flockId}`, {
        token: intruder, body: method === 'PUT' ? { name: 'Stolen' } : undefined
      });
      assert.strictEqual(attempt.status, 404, `${method} should not reveal the flock exists`);
    }
  });

  await t.test('and the flock is untouched', async () => {
    const flock = await call('GET', `/batches/${flockId}`, { token: owner });
    assert.strictEqual(flock.body.name, 'Flock A');
    assert.strictEqual(flock.body.initial_count, 500);
  });
});

test('bad requests are answered as bad requests', async (t) => {
  await t.test('no token, and a garbage token', async () => {
    assert.strictEqual((await call('GET', '/batches')).status, 401);
    assert.strictEqual((await call('GET', '/batches', { token: 'garbage' })).status, 401);
  });

  await t.test('an unknown path is a 404, not a 401', async () => {
    // The mount order matters: an umbrella auth middleware would turn every
    // unknown /api path into a 401.
    assert.strictEqual((await call('GET', '/no-such-resource', { token: owner })).status, 404);
  });

  await t.test('health needs no token at all', async () => {
    assert.strictEqual((await call('GET', '/health')).status, 200);
  });

  await t.test('a malformed batch_id is a bad request everywhere', async () => {
    for (const endpoint of ['/analytics?batch_id=abc', '/financial?batch_id=abc', '/costs?batch_id=abc']) {
      assert.strictEqual((await call('GET', endpoint, { token: owner })).status, 400, endpoint);
    }
  });

  await t.test('a flock that does not exist is a 404', async () => {
    assert.strictEqual((await call('GET', '/analytics?batch_id=999999', { token: owner })).status, 404);
  });

  await t.test('deleting a flock with records explains why not', async () => {
    const blocked = await call('DELETE', `/batches/${flockId}`, { token: owner });
    assert.strictEqual(blocked.status, 409);
    assert.strictEqual(blocked.body.error, 'HAS_RECORDS');
    assert.ok(blocked.body.records > 0);
  });

  await t.test('a record can be deleted, and only once', async () => {
    assert.strictEqual((await call('DELETE', `/egg-collections/${collectionId}`, { token: owner })).status, 200);
    assert.strictEqual((await call('DELETE', `/egg-collections/${collectionId}`, { token: owner })).status, 404);
  });
});

// The assertion that covers everything the individual cases missed.
test('nothing anywhere returned a 5xx', () => {
  const failures = calls.filter(entry => entry.status >= 500);
  assert.deepStrictEqual(
    failures, [],
    `server errors:\n${failures.map(f => `  ${f.method} ${f.endpoint} -> ${f.status}`).join('\n')}`
  );
  assert.ok(calls.length > 60, `expected a broad sweep, made only ${calls.length} calls`);
});

test('teardown', async () => {
  await stopServer();
  for (const suffix of ['', '-wal', '-shm']) {
    try { fs.unlinkSync(`${dbPath}${suffix}`); } catch { /* never existed */ }
  }
});

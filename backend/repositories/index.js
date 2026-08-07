const db = require('../models/database');
const { createRepository } = require('./createRepository');
const { buildFilter, DATE_COLUMNS } = require('../utils/queryFilters');

const AUDIT = ['created_by'];

// --- Flocks -----------------------------------------------------------------
// Table is still called `batches`: renaming to `flocks` would change every API
// path and frontend service for a vocabulary gain. The UI says "flock".

const batches = createRepository({
  table: 'batches',
  insertColumns: [
    'farm_id', 'name', 'breed_id', 'start_date', 'age_at_start_days',
    'initial_count', 'acquisition_cost', 'status', 'end_date', 'description',
    'notes', ...AUDIT
  ],
  updateColumns: [
    'name', 'breed_id', 'start_date', 'age_at_start_days', 'initial_count',
    'acquisition_cost', 'status', 'end_date', 'description', 'notes'
  ],
  orderBy: "CASE status WHEN 'active' THEN 0 ELSE 1 END, start_date DESC"
});

// Batches are listed by status rather than a date range, so the generic filter
// (which would apply start_date >= / <=) is bypassed here.
batches.getAll = (filters) => {
  const { farm_id, status } = filters || {};
  const numericFarmId = Number(farm_id);
  if (!Number.isInteger(numericFarmId) || numericFarmId <= 0) {
    throw new Error('batches.getAll: farm_id is required');
  }

  const conditions = ['b.farm_id = ?'];
  const params = [numericFarmId];
  if (status) {
    conditions.push('b.status = ?');
    params.push(status);
  }

  return db.prepare(`
    SELECT b.*, br.name AS breed_name, br.bird_type
    FROM batches b
    LEFT JOIN breeds br ON br.id = b.breed_id
    WHERE ${conditions.join(' AND ')}
    ORDER BY CASE b.status WHEN 'active' THEN 0 ELSE 1 END, b.start_date DESC
  `).all(...params);
};

batches.getById = (id, farmId) => db.prepare(`
  SELECT b.*, br.name AS breed_name, br.bird_type
  FROM batches b
  LEFT JOIN breeds br ON br.id = b.breed_id
  WHERE b.id = ? AND b.farm_id = ?
`).get(id, farmId);

// Foreign keys are enforced now, so a delete with children fails at the database
// rather than silently orphaning them. Counting first turns that into a message
// the farmer can act on.
const CHILD_TABLES = ['bird_events', 'health_observations', 'egg_collections', 'sales', 'costs'];

batches.countRecords = (id, farmId) =>
  CHILD_TABLES.reduce((total, table) => {
    const row = db.prepare(
      `SELECT COUNT(*) as count FROM ${table} WHERE batch_id = ? AND farm_id = ?`
    ).get(id, farmId);
    return total + (row.count || 0);
  }, 0);

// --- Bird movements ---------------------------------------------------------

const birdEvents = createRepository({
  table: 'bird_events',
  insertColumns: ['farm_id', 'batch_id', 'event_date', 'event_type', 'quantity', 'cause', 'notes', ...AUDIT],
  updateColumns: ['event_date', 'event_type', 'quantity', 'cause', 'notes']
});

/** Movement totals by type, up to and including `asOf` when supplied. */
birdEvents.movementTotals = (filters) => {
  const { where, params } = buildFilter(filters, DATE_COLUMNS.bird_events);
  const rows = db.prepare(`
    SELECT event_type, COALESCE(SUM(quantity), 0) as total
    FROM bird_events ${where}
    GROUP BY event_type
  `).all(...params);

  const totals = { added: 0, died: 0, culled: 0, lost: 0 };
  for (const row of rows) totals[row.event_type] = row.total;
  return totals;
};

// --- Health -----------------------------------------------------------------

const healthObservations = createRepository({
  table: 'health_observations',
  insertColumns: ['farm_id', 'batch_id', 'observed_on', 'sick_count', 'symptoms', 'notes', ...AUDIT],
  updateColumns: ['observed_on', 'sick_count', 'symptoms', 'notes']
});

healthObservations.latest = (filters) => {
  const { where, params } = buildFilter(filters, DATE_COLUMNS.health_observations);
  return db.prepare(`
    SELECT * FROM health_observations ${where} ORDER BY observed_on DESC LIMIT 1
  `).get(...params);
};

// --- Egg collection ---------------------------------------------------------
// trays_count and extra_eggs are gone: they were eggs_collected / 30 and % 30
// stored as columns. Trays are presentation, computed from farm_settings.

const eggCollections = createRepository({
  table: 'egg_collections',
  insertColumns: ['farm_id', 'batch_id', 'collected_on', 'eggs_collected', 'eggs_broken', 'notes', ...AUDIT],
  updateColumns: ['collected_on', 'eggs_collected', 'eggs_broken', 'notes']
});

eggCollections.totals = (filters) => {
  const { where, params } = buildFilter(filters, DATE_COLUMNS.egg_collections);
  return db.prepare(`
    SELECT
      COALESCE(SUM(eggs_collected), 0) as collected,
      COALESCE(SUM(eggs_broken), 0) as broken,
      COUNT(*) as records,
      MIN(collected_on) as first_date,
      MAX(collected_on) as last_date
    FROM egg_collections ${where}
  `).get(...params);
};

eggCollections.dailySeries = (filters, limit = 30) => {
  const { where, params } = buildFilter(filters, DATE_COLUMNS.egg_collections);
  // Ascending, so a chart reads left to right in time order. The dashboard chart
  // previously rendered newest-first and therefore backwards.
  return db.prepare(`
    SELECT * FROM (
      SELECT collected_on, eggs_collected, eggs_broken
      FROM egg_collections ${where}
      ORDER BY collected_on DESC LIMIT ?
    ) ORDER BY collected_on ASC
  `).all(...params, limit);
};

// --- Sales ------------------------------------------------------------------
// All revenue in one table. `total` is a generated column, so it is never
// written by the application and cannot drift from quantity x unit_price.

const sales = createRepository({
  table: 'sales',
  insertColumns: [
    'farm_id', 'batch_id', 'sale_date', 'item_type', 'quantity', 'unit',
    'unit_price', 'contact_id', 'amount_paid', 'notes', ...AUDIT
  ],
  updateColumns: [
    'batch_id', 'sale_date', 'item_type', 'quantity', 'unit', 'unit_price',
    'contact_id', 'amount_paid', 'notes'
  ]
});

sales.getAll = (filters) => {
  const { where, params } = buildFilter(filters, DATE_COLUMNS.sales, { alias: 's' });
  return db.prepare(`
    SELECT s.*, c.name AS contact_name
    FROM sales s
    LEFT JOIN contacts c ON c.id = s.contact_id
    ${where}
    ORDER BY s.sale_date DESC, s.id DESC
  `).all(...params);
};

sales.totalsByItem = (filters) => {
  const { where, params } = buildFilter(filters, DATE_COLUMNS.sales);
  return db.prepare(`
    SELECT
      item_type,
      COALESCE(SUM(total), 0) as revenue,
      COALESCE(SUM(quantity), 0) as quantity,
      COALESCE(SUM(amount_paid), 0) as paid,
      COUNT(*) as records
    FROM sales ${where}
    GROUP BY item_type
  `).all(...params);
};

/** Birds sold, which decrement the flock alongside bird_events losses. */
sales.birdsSold = (filters) => {
  const { where, params } = buildFilter(filters, DATE_COLUMNS.sales);
  const clause = where ? `${where} AND item_type = 'birds'` : "WHERE item_type = 'birds'";
  return db.prepare(
    `SELECT COALESCE(SUM(quantity), 0) as total FROM sales ${clause}`
  ).get(...params).total;
};

// --- Costs ------------------------------------------------------------------
// Replaces feed, treatments, husks and expenses. batch_id is nullable so
// farm-level costs (rent, a pump) are not forced onto an arbitrary flock.

const costs = createRepository({
  table: 'costs',
  insertColumns: [
    'farm_id', 'batch_id', 'incurred_on', 'category_id', 'description',
    'quantity', 'unit', 'amount', 'contact_id', 'is_capital', 'notes', ...AUDIT
  ],
  updateColumns: [
    'batch_id', 'incurred_on', 'category_id', 'description', 'quantity', 'unit',
    'amount', 'contact_id', 'is_capital', 'notes'
  ]
});

costs.getAll = (filters) => {
  const { where, params } = buildFilter(filters, DATE_COLUMNS.costs, { alias: 'c' });
  const extra = [];
  const extraParams = [];
  if (filters?.kind) {
    extra.push('cc.kind = ?');
    extraParams.push(filters.kind);
  }
  if (filters?.category_id) {
    extra.push('c.category_id = ?');
    extraParams.push(Number(filters.category_id));
  }

  const combined = extra.length
    ? (where ? `${where} AND ${extra.join(' AND ')}` : `WHERE ${extra.join(' AND ')}`)
    : where;

  return db.prepare(`
    SELECT c.*, cc.name AS category_name, cc.kind AS category_kind,
           ct.name AS contact_name
    FROM costs c
    JOIN cost_categories cc ON cc.id = c.category_id
    LEFT JOIN contacts ct ON ct.id = c.contact_id
    ${combined}
    ORDER BY c.incurred_on DESC, c.id DESC
  `).all(...params, ...extraParams);
};

/**
 * Spend grouped by category kind. This one query replaces summing across four
 * separate tables, which is what every financial report used to do.
 */
costs.totalsByKind = (filters) => {
  const { where, params } = buildFilter(filters, DATE_COLUMNS.costs, { alias: 'c' });
  return db.prepare(`
    SELECT cc.kind, COALESCE(SUM(c.amount), 0) as amount, COUNT(*) as records
    FROM costs c
    JOIN cost_categories cc ON cc.id = c.category_id
    ${where}
    GROUP BY cc.kind
  `).all(...params);
};

costs.totalsByCategory = (filters) => {
  const { where, params } = buildFilter(filters, DATE_COLUMNS.costs, { alias: 'c' });
  return db.prepare(`
    SELECT cc.id, cc.name, cc.kind,
           COALESCE(SUM(c.amount), 0) as amount,
           COALESCE(SUM(c.quantity), 0) as quantity,
           COUNT(*) as records
    FROM costs c
    JOIN cost_categories cc ON cc.id = c.category_id
    ${where}
    GROUP BY cc.id, cc.name, cc.kind
    ORDER BY amount DESC
  `).all(...params);
};

costs.feedKg = (filters) => {
  const { where, params } = buildFilter(filters, DATE_COLUMNS.costs, { alias: 'c' });
  const clause = where ? `${where} AND cc.kind = 'feed'` : "WHERE cc.kind = 'feed'";
  return db.prepare(`
    SELECT COALESCE(SUM(CASE WHEN c.unit = 'kg' THEN c.quantity ELSE 0 END), 0) as kg
    FROM costs c JOIN cost_categories cc ON cc.id = c.category_id
    ${clause}
  `).get(...params).kg;
};

// --- Reference and supporting tables ----------------------------------------

const costCategories = {
  list: (farmId) => db.prepare(`
    SELECT * FROM cost_categories
    WHERE (farm_id IS NULL OR farm_id = ?) AND is_active = 1
    ORDER BY kind, name
  `).all(farmId),

  get: (id, farmId) => db.prepare(`
    SELECT * FROM cost_categories WHERE id = ? AND (farm_id IS NULL OR farm_id = ?)
  `).get(id, farmId),

  create: (data) => {
    const result = db.prepare(
      'INSERT INTO cost_categories (farm_id, name, kind) VALUES (?, ?, ?)'
    ).run(data.farm_id, data.name, data.kind);
    return { id: result.lastInsertRowid };
  }
};

const breeds = {
  list: (farmId) => db.prepare(`
    SELECT * FROM breeds WHERE farm_id IS NULL OR farm_id = ? ORDER BY name
  `).all(farmId),

  standardsFor: (breedId) => db.prepare(`
    SELECT * FROM breed_standards WHERE breed_id = ? ORDER BY week_of_age
  `).all(breedId)
};

const contacts = {
  list: (farmId) => db.prepare(
    'SELECT * FROM contacts WHERE farm_id = ? ORDER BY name'
  ).all(farmId),

  create: (data) => {
    const result = db.prepare(
      'INSERT INTO contacts (farm_id, name, kind, phone, notes) VALUES (?, ?, ?, ?, ?)'
    ).run(data.farm_id, data.name, data.kind || 'both', data.phone || null, data.notes || null);
    return { id: result.lastInsertRowid };
  }
};

const settings = {
  get: (farmId) => db.prepare('SELECT * FROM farm_settings WHERE farm_id = ?').get(farmId),

  update: (farmId, patch) => {
    const columns = ['eggs_per_tray', 'mortality_threshold_pct', 'sick_threshold_pct',
                     'production_drop_threshold_pct'];
    const present = columns.filter(c => patch[c] !== undefined);
    if (present.length === 0) return 0;
    const assignments = present.map(c => `${c} = ?`).join(', ');
    return db.prepare(
      `UPDATE farm_settings SET ${assignments}, updated_at = CURRENT_TIMESTAMP WHERE farm_id = ?`
    ).run(...present.map(c => patch[c]), farmId).changes;
  }
};

const farms = {
  forUser: (userId) => db.prepare(`
    SELECT f.*, fm.role
    FROM farms f
    JOIN farm_members fm ON fm.farm_id = f.id
    WHERE fm.user_id = ?
    ORDER BY f.id
  `).all(userId),

  // Creating a farm, its membership and its settings is three writes that must
  // all land or none — impossible before better-sqlite3, which is why the old
  // code had no multi-step writes at all.
  //
  // lazyTransaction, not transaction: this is evaluated while the module is
  // still loading, before initDB() has opened a connection.
  createForUser: db.lazyTransaction((userId, name) => {
    const farmId = db.prepare('INSERT INTO farms (name) VALUES (?)').run(name).lastInsertRowid;
    db.prepare('INSERT INTO farm_members (farm_id, user_id, role) VALUES (?, ?, ?)')
      .run(farmId, userId, 'owner');
    db.prepare('INSERT INTO farm_settings (farm_id) VALUES (?)').run(farmId);
    return farmId;
  })
};

// --- Users ------------------------------------------------------------------

const users = {
  findByEmail: (email) => db.prepare('SELECT * FROM users WHERE email = ?').get(email),

  findById: (id) => db.prepare('SELECT id, name, email FROM users WHERE id = ?').get(id),

  // Registration is four writes, and a failure part-way through leaves an
  // account that 403s NO_FARM on every request with no way to fix it through
  // the UI. So the user and their farm are created together or not at all.
  createWithFarm: db.lazyTransaction(({ name, email, passwordHash, farmName }) => {
    const userId = db.prepare(
      'INSERT INTO users (name, email, password) VALUES (?, ?, ?)'
    ).run(name, email, passwordHash).lastInsertRowid;

    const farmId = db.prepare('INSERT INTO farms (name) VALUES (?)').run(farmName).lastInsertRowid;
    db.prepare('INSERT INTO farm_members (farm_id, user_id, role) VALUES (?, ?, ?)')
      .run(farmId, userId, 'owner');
    db.prepare('INSERT INTO farm_settings (farm_id) VALUES (?)').run(farmId);

    return { userId, farmId };
  }),

  count: () => db.prepare('SELECT COUNT(*) as count FROM users').get().count
};

const alerts = {
  open: (farmId) => db.prepare(`
    SELECT * FROM alerts
    WHERE farm_id = ? AND acknowledged_at IS NULL AND resolved_at IS NULL
    ORDER BY CASE severity WHEN 'critical' THEN 0 WHEN 'warning' THEN 1 ELSE 2 END,
             triggered_on DESC
  `).all(farmId),

  // Raising the same condition twice on the same day is a no-op, so a farmer's
  // dismissal is not undone by the next poll.
  raise: (alert) => db.prepare(`
    INSERT INTO alerts (farm_id, batch_id, alert_type, severity, triggered_on,
                        value, threshold, message)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (farm_id, batch_id, alert_type, triggered_on) DO NOTHING
  `).run(alert.farm_id, alert.batch_id ?? null, alert.alert_type, alert.severity,
         alert.triggered_on, alert.value ?? null, alert.threshold ?? null, alert.message),

  acknowledge: (id, farmId, userId) => db.prepare(`
    UPDATE alerts SET acknowledged_at = CURRENT_TIMESTAMP, acknowledged_by = ?
    WHERE id = ? AND farm_id = ? AND acknowledged_at IS NULL
  `).run(userId, id, farmId).changes
};

module.exports = {
  batches,
  birdEvents,
  healthObservations,
  eggCollections,
  sales,
  costs,
  costCategories,
  breeds,
  contacts,
  settings,
  farms,
  users,
  alerts
};

// The schema this application should have had.
//
// Three modelling errors in the original design accounted for most of the
// downstream bugs, and none of them could be fixed by changing queries:
//
//   1. `birds` mixed a hand-maintained snapshot (total_birds) with events
//      (added/dead) and an observation (sick) in one row. Analytics summed the
//      snapshot column and used it as a denominator, so the mortality rate fell
//      the more diligently a farmer recorded. The data needed to compute it
//      correctly was never stored. Replaced by `bird_events` (a ledger) plus
//      `health_observations`, with `batches.initial_count` as the true baseline.
//
//   2. `egg_production` stored a sale inside a collection. Eggs are collected
//      daily and sold later, in bulk, to different buyers at different prices —
//      unrepresentable in one row. Split into `egg_collections` and `sales`.
//
//   3. feed / treatments / husks / expenses were four tables of the same shape,
//      which is why every financial query summed across four sources. Collapsed
//      into `costs` + `cost_categories`.
//
// Existing record data is intentionally discarded (confirmed disposable), which
// is what allows correct NOT NULL, CHECK and generated columns from the start
// rather than permanently nullable columns inherited from ALTER TABLE.
// User accounts are preserved, and each gets a farm.

// Money is stored as INTEGER whole shillings. UGX has no circulating subunit,
// and REAL accumulates error across SUM(). If a subunit is ever needed, a
// migration multiplies by 100 and the currency on `farms` records the scale.
const ISO_DATE = "GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'";

const DROP_OLD = [
  'birds', 'feed', 'treatments', 'husks', 'expenses', 'egg_production',
  'bird_sales', 'batches'
];

const CREATE = [
  `CREATE TABLE farms (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    timezone TEXT NOT NULL DEFAULT 'Africa/Kampala',
    currency TEXT NOT NULL DEFAULT 'UGX',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,

  `CREATE TABLE farm_members (
    farm_id INTEGER NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role TEXT NOT NULL DEFAULT 'owner'
      CHECK (role IN ('owner','manager','worker','viewer')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (farm_id, user_id)
  )`,

  // Thresholds lived as hardcoded constants in two services with divergent
  // values (5 vs 5.0). One row per farm, one source of truth, and tunable.
  `CREATE TABLE farm_settings (
    farm_id INTEGER PRIMARY KEY REFERENCES farms(id) ON DELETE CASCADE,
    eggs_per_tray INTEGER NOT NULL DEFAULT 30 CHECK (eggs_per_tray > 0),
    mortality_threshold_pct REAL NOT NULL DEFAULT 5,
    sick_threshold_pct REAL NOT NULL DEFAULT 5,
    production_drop_threshold_pct REAL NOT NULL DEFAULT 20,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,

  // Reference data. farm_id NULL = seeded system row shared by every farm.
  `CREATE TABLE breeds (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    farm_id INTEGER REFERENCES farms(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    bird_type TEXT NOT NULL CHECK (bird_type IN ('layer','broiler','dual')),
    source TEXT,
    notes TEXT
  )`,

  // What good looks like, by week of age. This is what lets a recommendation
  // say "your 30-week flock is laying 62% against an expected 92%" instead of
  // comparing every flock to the same flat constant regardless of age.
  `CREATE TABLE breed_standards (
    breed_id INTEGER NOT NULL REFERENCES breeds(id) ON DELETE CASCADE,
    week_of_age INTEGER NOT NULL CHECK (week_of_age >= 0),
    expected_lay_rate_pct REAL,
    expected_feed_g_per_bird_day REAL,
    expected_cumulative_mortality_pct REAL,
    expected_weight_g REAL,
    PRIMARY KEY (breed_id, week_of_age)
  )`,

  `CREATE TABLE contacts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    farm_id INTEGER NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT 'both' CHECK (kind IN ('supplier','buyer','both')),
    phone TEXT,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (farm_id, name)
  )`,

  `CREATE TABLE cost_categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    farm_id INTEGER REFERENCES farms(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN
      ('feed','treatment','bedding','labour','utilities','transport','equipment','other')),
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1))
  )`,

  // A flock. Everything here is what the old `batches` was missing: without
  // start_date there is no flock age, and without initial_count there is no
  // honest denominator for mortality.
  `CREATE TABLE batches (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    farm_id INTEGER NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    breed_id INTEGER REFERENCES breeds(id) ON DELETE SET NULL,
    start_date TEXT NOT NULL CHECK (start_date ${ISO_DATE}),
    age_at_start_days INTEGER NOT NULL DEFAULT 0 CHECK (age_at_start_days >= 0),
    initial_count INTEGER NOT NULL CHECK (initial_count > 0),
    acquisition_cost INTEGER NOT NULL DEFAULT 0 CHECK (acquisition_cost >= 0),
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','closed')),
    end_date TEXT CHECK (end_date IS NULL OR end_date ${ISO_DATE}),
    description TEXT,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    updated_at TEXT,
    updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    UNIQUE (farm_id, name)
  )`,

  // An append-only ledger of flock movements. Bird *sales* are not here — they
  // live in `sales` so that one real-world event is one row. Population unions
  // the two, defined once in domain/metrics.
  `CREATE TABLE bird_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    farm_id INTEGER NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
    batch_id INTEGER NOT NULL REFERENCES batches(id) ON DELETE RESTRICT,
    event_date TEXT NOT NULL CHECK (event_date ${ISO_DATE}),
    event_type TEXT NOT NULL CHECK (event_type IN ('added','died','culled','lost')),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    cause TEXT,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    updated_at TEXT,
    updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL
  )`,

  // Sick is a point-in-time state that replaces yesterday's, not an event that
  // accumulates — which is why it does not belong in the ledger above.
  `CREATE TABLE health_observations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    farm_id INTEGER NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
    batch_id INTEGER NOT NULL REFERENCES batches(id) ON DELETE RESTRICT,
    observed_on TEXT NOT NULL CHECK (observed_on ${ISO_DATE}),
    sick_count INTEGER NOT NULL DEFAULT 0 CHECK (sick_count >= 0),
    symptoms TEXT,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    updated_at TEXT,
    updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    UNIQUE (batch_id, observed_on)
  )`,

  // Collection only. trays_count and extra_eggs are gone: they were
  // eggs_collected / 30 and % 30 stored as columns. The UNIQUE constraint stops
  // the double-entry that happens when a farmer thinks a save failed and
  // resubmits.
  `CREATE TABLE egg_collections (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    farm_id INTEGER NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
    batch_id INTEGER NOT NULL REFERENCES batches(id) ON DELETE RESTRICT,
    collected_on TEXT NOT NULL CHECK (collected_on ${ISO_DATE}),
    eggs_collected INTEGER NOT NULL CHECK (eggs_collected >= 0),
    eggs_broken INTEGER NOT NULL DEFAULT 0 CHECK (eggs_broken >= 0),
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    updated_at TEXT,
    updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    CHECK (eggs_broken <= eggs_collected),
    UNIQUE (batch_id, collected_on)
  )`,

  // All revenue, one table. batch_id is nullable because eggs are routinely
  // sold from mixed stock. amount_paid makes credit sales representable — the
  // old model booked every sale as collected cash.
  //
  // total is a generated column: the derivation is enforced by SQLite rather
  // than by application code that a future contributor could bypass.
  `CREATE TABLE sales (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    farm_id INTEGER NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
    batch_id INTEGER REFERENCES batches(id) ON DELETE RESTRICT,
    sale_date TEXT NOT NULL CHECK (sale_date ${ISO_DATE}),
    item_type TEXT NOT NULL CHECK (item_type IN ('eggs','birds','manure','other')),
    quantity REAL NOT NULL CHECK (quantity > 0),
    unit TEXT NOT NULL CHECK (unit IN ('egg','tray','bird','kg')),
    unit_price INTEGER NOT NULL CHECK (unit_price >= 0),
    total INTEGER GENERATED ALWAYS AS (CAST(quantity * unit_price AS INTEGER)) STORED,
    contact_id INTEGER REFERENCES contacts(id) ON DELETE SET NULL,
    amount_paid INTEGER NOT NULL DEFAULT 0 CHECK (amount_paid >= 0),
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    updated_at TEXT,
    updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL
  )`,

  // Replaces feed, treatments, husks and expenses. batch_id is nullable so
  // farm-level costs (rent, a water pump) have somewhere to go instead of being
  // forced onto an arbitrary flock. is_capital separates a new feeder from a
  // sack of feed, which otherwise distorts monthly cost trends.
  `CREATE TABLE costs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    farm_id INTEGER NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
    batch_id INTEGER REFERENCES batches(id) ON DELETE RESTRICT,
    incurred_on TEXT NOT NULL CHECK (incurred_on ${ISO_DATE}),
    category_id INTEGER NOT NULL REFERENCES cost_categories(id) ON DELETE RESTRICT,
    description TEXT,
    quantity REAL CHECK (quantity IS NULL OR quantity > 0),
    unit TEXT,
    amount INTEGER NOT NULL CHECK (amount >= 0),
    contact_id INTEGER REFERENCES contacts(id) ON DELETE SET NULL,
    is_capital INTEGER NOT NULL DEFAULT 0 CHECK (is_capital IN (0,1)),
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    updated_at TEXT,
    updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL
  )`,

  // Alerts were recomputed on every poll and never stored, which is why
  // dismissing one un-dismissed it thirty seconds later. The UNIQUE constraint
  // makes "one alert per condition per day" a property of the data.
  `CREATE TABLE alerts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    farm_id INTEGER NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
    batch_id INTEGER REFERENCES batches(id) ON DELETE CASCADE,
    alert_type TEXT NOT NULL,
    severity TEXT NOT NULL CHECK (severity IN ('info','warning','critical')),
    triggered_on TEXT NOT NULL CHECK (triggered_on ${ISO_DATE}),
    value REAL,
    threshold REAL,
    message TEXT NOT NULL,
    acknowledged_at TEXT,
    acknowledged_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    resolved_at TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (farm_id, batch_id, alert_type, triggered_on)
  )`,

  // One audit table rather than a history table per entity. Records become
  // mutable the moment the edit UI ships; on a farm where an owner and a worker
  // both enter data, disputes about the numbers need an answer.
  `CREATE TABLE audit_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    farm_id INTEGER REFERENCES farms(id) ON DELETE CASCADE,
    actor_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    occurred_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    table_name TEXT NOT NULL,
    record_id INTEGER NOT NULL,
    action TEXT NOT NULL CHECK (action IN ('insert','update','delete')),
    changes_json TEXT
  )`
];

// Tenant-first, matching the exact shape of every list and aggregate query.
const INDEXES = [
  `CREATE INDEX idx_batches_scope ON batches (farm_id, status, start_date)`,
  `CREATE INDEX idx_bird_events_scope ON bird_events (farm_id, batch_id, event_date)`,
  `CREATE INDEX idx_health_obs_scope ON health_observations (farm_id, batch_id, observed_on)`,
  `CREATE INDEX idx_egg_collections_scope ON egg_collections (farm_id, batch_id, collected_on)`,
  `CREATE INDEX idx_sales_scope ON sales (farm_id, batch_id, sale_date)`,
  `CREATE INDEX idx_sales_item ON sales (farm_id, item_type, sale_date)`,
  `CREATE INDEX idx_costs_scope ON costs (farm_id, batch_id, incurred_on)`,
  `CREATE INDEX idx_costs_category ON costs (farm_id, category_id, incurred_on)`,
  `CREATE INDEX idx_contacts_scope ON contacts (farm_id, name)`,
  `CREATE INDEX idx_cost_categories_scope ON cost_categories (farm_id, kind)`,
  `CREATE INDEX idx_alerts_open ON alerts (farm_id, acknowledged_at)`,
  `CREATE INDEX idx_audit_log_scope ON audit_log (farm_id, occurred_at)`,
  `CREATE INDEX idx_farm_members_user ON farm_members (user_id)`
];

module.exports = {
  id: 3,
  name: 'restructure_schema',
  up(db) {
    for (const table of DROP_OLD) {
      db.exec(`DROP TABLE IF EXISTS ${table}`);
    }

    // Redundant: the UNIQUE constraint on users.email already creates an
    // implicit index, so this was a second index on the same column.
    db.exec('DROP INDEX IF EXISTS idx_users_email');

    try {
      db.exec('ALTER TABLE users ADD COLUMN updated_at TEXT');
    } catch (error) {
      if (!/duplicate column/i.test(error.message)) throw error;
    }

    for (const sql of CREATE) {
      db.exec(sql);
    }

    for (const sql of INDEXES) {
      db.exec(sql);
    }

    // Existing accounts keep working: each gets a farm, an owner membership and
    // default settings. Their old records are gone by design.
    const users = db.prepare('SELECT id, name, email FROM users ORDER BY id').all();
    const insertFarm = db.prepare('INSERT INTO farms (name) VALUES (?)');
    const insertMember = db.prepare(
      'INSERT INTO farm_members (farm_id, user_id, role) VALUES (?, ?, ?)'
    );
    const insertSettings = db.prepare('INSERT INTO farm_settings (farm_id) VALUES (?)');

    for (const user of users) {
      const farmName = `${user.name || user.email.split('@')[0]}'s Farm`;
      const farmId = insertFarm.run(farmName).lastInsertRowid;
      insertMember.run(farmId, user.id, 'owner');
      insertSettings.run(farmId);
    }
  }
};

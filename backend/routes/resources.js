const { createCrudRouter } = require('./createCrudRouter');
const repos = require('../repositories');
const validators = require('../utils/validators');
const { serviceFilters } = require('../utils/requestScope');

// The six record resources, as data.
//
// Each one is a repository, a label and a validator; the behaviour lives in
// createCrudRouter. There used to be nine route files that were ~80% identical,
// which is why a fix applied to one was silently absent from the other eight.

// --- Body coercion ----------------------------------------------------------
//
// JSON from a form is all strings, and SQLite has no types to speak of, so a
// numeric column will happily accept "12" or 450.75. Two consequences worth
// guarding against explicitly:
//
//   - Money is INTEGER whole shillings (UGX has no practical subunit). Binding
//     450.75 stores REAL 450.75 without complaint, and the error only shows up
//     later as a total that is a fraction off.
//   - CHECK constraints compare against numbers; a string sneaks past some of
//     them.

const absent = (value) => value === undefined || value === null || value === '';

/** Whole number, or null when the caller omitted it entirely. */
const int = (value) => (absent(value) ? null : Math.trunc(Number(value)));

/** Money: always a whole shilling. */
const money = (value) => (absent(value) ? null : Math.round(Number(value)));

/** Quantities are REAL — 12.5 kg of feed is legitimate. */
const real = (value) => (absent(value) ? null : Number(value));

const flag = (value) => (absent(value) ? null : (value ? 1 : 0));

/** Applies fns to the named keys, leaving keys the caller omitted untouched. */
const coerce = (body, spec) => {
  const out = { ...body };
  for (const [key, fn] of Object.entries(spec)) {
    if (key in out) out[key] = fn(out[key]);
  }
  return out;
};

// --- Resources --------------------------------------------------------------

const batches = createCrudRouter({
  repo: repos.batches,
  label: 'Flock',
  validate: validators.validateBatch,
  beforeCreate: (body) => coerce(body, {
    breed_id: int,
    initial_count: int,
    age_at_start_days: int,
    acquisition_cost: money
  }),
  beforeUpdate: (body) => coerce(body, {
    breed_id: int,
    initial_count: int,
    age_at_start_days: int,
    acquisition_cost: money
  }),
  extraRoutes: [
    // Every child table references batches with ON DELETE RESTRICT, so deleting
    // a flock that has records fails at the database. Counting first turns that
    // into something the farmer can act on.
    //
    // Registered before the built-in DELETE (extraRoutes always are) and calls
    // next() when the flock is empty, so the real handler — and its canWrite
    // check — still runs.
    {
      method: 'delete',
      path: '/:id',
      handler: (req, res, next) => {
        const records = repos.batches.countRecords(req.params.id, req.farmId);
        if (records > 0) {
          return res.status(409).json({
            success: false,
            error: 'HAS_RECORDS',
            message: `This flock has ${records} records. Close it instead of deleting it.`,
            records
          });
        }
        next();
      }
    }
  ]
});

const birdEvents = createCrudRouter({
  repo: repos.birdEvents,
  label: 'Bird event',
  validate: validators.validateBirdEvent,
  beforeCreate: (body) => coerce(body, { batch_id: int, quantity: int }),
  beforeUpdate: (body) => coerce(body, { batch_id: int, quantity: int })
});

const healthObservations = createCrudRouter({
  repo: repos.healthObservations,
  label: 'Health check',
  validate: validators.validateHealthObservation,
  beforeCreate: (body) => coerce(body, { batch_id: int, sick_count: int }),
  beforeUpdate: (body) => coerce(body, { batch_id: int, sick_count: int })
});

const eggCollections = createCrudRouter({
  repo: repos.eggCollections,
  label: 'Egg collection',
  validate: validators.validateEggCollection,
  beforeCreate: (body) => coerce(body, {
    batch_id: int, eggs_collected: int, eggs_broken: int
  }),
  beforeUpdate: (body) => coerce(body, {
    batch_id: int, eggs_collected: int, eggs_broken: int
  }),
  extraRoutes: [
    // dailySeries returns rows oldest-first, which is what a chart needs. The
    // list endpoint is newest-first, and rendering that directly is why the
    // dashboard chart used to read backwards in time.
    {
      method: 'get',
      path: '/series',
      handler: (req, res) => {
        const limit = Math.min(Number(req.query.limit) || 30, 365);
        res.json(repos.eggCollections.dailySeries(serviceFilters(req), limit));
      }
    }
  ]
});

// batch_id is nullable on sales and costs: eggs are often sold from mixed
// stock, and farm-level costs (rent, a water pump) belong to no single flock.
const sales = createCrudRouter({
  repo: repos.sales,
  label: 'Sale',
  validate: validators.validateSale,
  beforeCreate: (body) => coerce(body, {
    batch_id: int, contact_id: int, quantity: real, unit_price: money, amount_paid: money
  }),
  beforeUpdate: (body) => coerce(body, {
    batch_id: int, contact_id: int, quantity: real, unit_price: money, amount_paid: money
  })
});

const costs = createCrudRouter({
  repo: repos.costs,
  label: 'Cost',
  validate: validators.validateCost,
  beforeCreate: (body) => coerce(body, {
    batch_id: int, category_id: int, contact_id: int,
    quantity: real, amount: money, is_capital: flag
  }),
  beforeUpdate: (body) => coerce(body, {
    batch_id: int, category_id: int, contact_id: int,
    quantity: real, amount: money, is_capital: flag
  })
});

module.exports = [
  { path: 'batches', router: batches },
  { path: 'bird-events', router: birdEvents },
  { path: 'health-observations', router: healthObservations },
  { path: 'egg-collections', router: eggCollections },
  { path: 'sales', router: sales },
  { path: 'costs', router: costs }
];

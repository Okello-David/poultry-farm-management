# Developer Documentation

## Table of Contents

1. [Architecture](#architecture)
2. [Running it](#running-it)
3. [Database and migrations](#database-and-migrations)
4. [Schema](#schema)
5. [Tenancy: the central invariant](#tenancy-the-central-invariant)
6. [Adding a resource](#adding-a-resource)
7. [Derived metrics](#derived-metrics)
8. [Frontend structure](#frontend-structure)
9. [Tests](#tests)
10. [Configuration](#configuration)
11. [Backups](#backups)

## Architecture

### Tech stack

| Layer | Choice |
|---|---|
| Frontend | React 17, React Router 5, Vite 2 |
| Backend | Node 20+, Express 4 |
| Database | SQLite via `better-sqlite3` (synchronous, in-process) |
| Auth | JWT (`jsonwebtoken`) + `bcryptjs` |

Node 20 or newer is required: `better-sqlite3@12` declares
`engines: 20.x || 22.x || 23.x || 24.x || 25.x || 26.x` and will not install on 18.

### Request path

```
HTTP request
  → authenticateToken          (middleware/authMiddleware.js)   sets req.user
  → resolveFarm                (middleware/farmScope.js)        sets req.farmId, req.role
  → createCrudRouter handler   (routes/createCrudRouter.js)     validate → coerce → repo
  → repository                 (repositories/index.js)          parameterised SQL
  → SQLite
```

Reporting requests take the same path but end in a service (`services/analyticsService.js`,
`financialService.js`, `recommendationService.js`, `alertsService.js`), which composes repository
calls and hands the numbers to `domain/metrics.js`.

### Layout

```
backend/
├── config.js              # env parsing + refusal to boot on unsafe production config
├── server.js              # middleware, rate limits, initDB().then(listen)
├── migrations/            # numbered, forward-only schema changes
├── models/
│   ├── database.js        # connection, pragmas, initDB
│   └── migrations.js      # the migration runner
├── repositories/
│   ├── createRepository.js  # generic getAll/getById/create/update/remove
│   └── index.js             # one repo per table + hand-written aggregates
├── routes/
│   ├── index.js           # the whole HTTP surface, mounted in one place
│   ├── createCrudRouter.js  # the six identical record routers
│   ├── resources.js       # per-resource config for the factory
│   ├── reference.js       # breeds, cost categories, contacts, settings, farms
│   └── reports.js         # analytics, financial, recommendations, alerts
├── middleware/            # auth, farm scope + roles, error handler
├── domain/metrics.js      # every derived figure, pure functions
├── services/              # report composition
├── utils/                 # validators, queryFilters, requestScope, updateBuilder
└── tests/                 # node:test suites
```

Only `authController.js` remains in `controllers/`. Record resources have no controllers — there
used to be nine route files that were ~80% identical, where a fix applied to one was silently
absent from the other eight.

## Running it

Docker Compose is the supported path:

```bash
cp .env.example .env          # then set JWT_SECRET
docker compose up -d --build  # frontend :3000, API :5000
docker compose logs -f backend
```

Both services bind-mount the source, so edits hot-reload (nodemon / Vite HMR) without a rebuild.
Rebuild only when dependencies change.

Without Docker: `cd backend && npm install && npm run dev`, and `cd frontend && npm install &&
npm run dev`. Set `VITE_API_URL=http://localhost:5000` so the Vite proxy finds the API — the
compose default points at the `backend` service hostname.

## Database and migrations

`initDB()` runs every pending migration before the server starts listening (`server.js`), so there
is no separate migrate step and the schema can never lag the code that queries it.

The runner (`models/migrations.js`) is deliberately small:

- **Forward-only.** No `down`. Rolling back a schema change on a live farm database is a restore,
  not a migration.
- **Atomic.** Each migration runs inside a transaction; a failure half-way cannot leave the schema
  in a state no migration expects.
- **Recorded.** Applied ids live in `schema_migrations`, so re-running is a no-op.

Adding one: create `migrations/00N_short_name.js` exporting `{ id, name, up(db) }` and add it to
`migrations/index.js`. `db` is the raw `better-sqlite3` connection because migrations issue DDL and
need `exec`.

Current migrations:

| id | Name | What it does |
|---|---|---|
| 1 | `initial_schema` | The original tables |
| 2 | `add_user_ownership` | Per-user ownership (superseded by farms) |
| 3 | `restructure_schema` | Drops the old tables, creates the 14 below, backfills a farm |
| 4 | `seed_reference_data` | Cost categories, breeds, and breed performance curves |

## Schema

Fourteen tables. Every record table carries `farm_id`, and every index is tenant-first
(`farm_id, …`), matching the exact shape of every list and aggregate query.

| Table | Purpose |
|---|---|
| `users` | Credentials only |
| `farms` | The tenant. Name, timezone (`Africa/Kampala`), currency (`UGX`) |
| `farm_members` | `(farm_id, user_id, role)` — `owner`/`manager`/`worker`/`viewer` |
| `farm_settings` | One row per farm: eggs per tray and the three alert thresholds |
| `breeds` | Reference. `farm_id NULL` = seeded system row shared by every farm |
| `breed_standards` | Expected lay rate, feed, mortality and weight by week of age |
| `contacts` | Suppliers and buyers, `UNIQUE (farm_id, name)` |
| `cost_categories` | Reference, same `farm_id NULL` convention, eight `kind` values |
| `batches` | A flock. `start_date` + `initial_count` are what make age and mortality computable |
| `bird_events` | Append-only ledger: `added`/`died`/`culled`/`lost` |
| `health_observations` | Sick counts, `UNIQUE (batch_id, observed_on)` |
| `egg_collections` | Collection only, `UNIQUE (batch_id, collected_on)` |
| `sales` | All revenue. `total` is a generated column; `amount_paid` allows credit |
| `costs` | Replaces feed/treatments/husks/expenses. Nullable `batch_id`, `is_capital` flag |
| `alerts` | Stored, acknowledgeable, `UNIQUE (farm_id, batch_id, alert_type, triggered_on)` |
| `audit_log` | One table for every entity's insert/update/delete |

Three conventions worth knowing before writing a query:

- **`farm_id NULL` means "shared system row"** on `breeds` and `cost_categories`. A farm can add its
  own alongside the seeded ones without colliding.
- **Money is INTEGER shillings.** UGX has no practical subunit, so there are no floats to drift.
- **Derived values are not stored.** Trays, flock size and sale totals are computed (or, for
  `sales.total`, a generated column enforced by SQLite). Storing them is how three numbers ended up
  disagreeing about one fact.

Child tables reference `batches` with `ON DELETE RESTRICT`, so a flock with records cannot be
deleted — the API turns that into a 409 with a record count rather than a raw constraint error.

## Tenancy: the central invariant

Ownership used to be per-user, which cannot express the ordinary case of an owner and a worker
sharing one farm's data. Now:

1. `resolveFarm` looks up the caller's membership and sets `req.farmId` and `req.role`.
2. `utils/requestScope.js` turns the request into a whitelisted filter object — never a spread of
   `req.query`, so an attacker-supplied key cannot collide with a filter name.
3. `utils/queryFilters.js` `buildFilter()` **throws** if `farm_id` is absent. Opting out requires
   writing `{ farmScoped: false }` at the call site.

That last point is the design: a forgotten tenant filter is a crash, not a silent cross-farm leak.
`tests/isolation.test.js` exists to keep it that way.

Roles are ranked (`viewer 0 < worker 1 < manager 2 < owner 3`) and checked as "at or above" via
`requireRole(min)`; `canWrite` is `requireRole('worker')`.

## Adding a resource

1. **Migration** — new table with `farm_id`, timestamps, `created_by`/`updated_by`, and a
   tenant-first index. Register it in `migrations/index.js`.
2. **Repository** — `createRepository({ table, dateColumn, ... })` in `repositories/index.js`. Add
   hand-written aggregates as extra methods on the returned object.
3. **Validator** — one `validateX(data, isUpdate)` in `utils/validators.js`, composed from the
   shared primitives. Never inline checks in a route.
4. **Router** — a `createCrudRouter({ repo, label, validate, beforeCreate, beforeUpdate })` entry in
   `routes/resources.js`, then add `{ path, router }` to the exported array. It is mounted
   automatically by `routes/index.js`.
5. **Frontend** — `export const xService = resource('/path')` in `frontend/src/services/api.js`.

Steps 4 and 5 are one line each. If you find yourself writing a handler, check whether
`extraRoutes` covers it — custom routes are registered *before* `/:id` so a literal path is never
captured by the parameter.

## Derived metrics

Every derived figure lives in `domain/metrics.js` as a pure function, and nowhere else:

| Function | Note |
|---|---|
| `population(initialCount, movements)` | Starting count ± the ledger, never a stored snapshot |
| `mortalityRate(initialCount, movements)` | Denominator is birds that ever entered, not a running total |
| `henDayProduction(eggs, birdDays)` | Bird-days, so flock size changes do not distort it |
| `feedConversionPerDozen(kg, saleableEggs)` | Per dozen — the industry convention for layers |
| `costPerEgg(totalCost, saleableEggs)` | Charged against saleable, not collected |
| `ageInWeeks(startDate, asOf, ageAtStartDays)` | Accounts for part-grown birds on arrival |
| `expectedForWeek(standards, week)` | Interpolates between the sparse breed-standard anchors |
| `performanceIndex(actual, expected)` | 100 = on target |

The old schema stored a hand-maintained `total_birds` per record and summed that column, so the
denominator grew with every day the farmer logged and mortality *fell* the more carefully they
worked. That is the bug this module exists to prevent recurring — keep calculations here, tested in
`tests/metrics.test.js`, not in services or components.

## Frontend structure

```
frontend/src/
├── App.jsx              # routes, sidebar, flock selector
├── context/
│   ├── AuthContext.jsx  # token + user, persisted to localStorage
│   └── BatchContext.jsx # the selected flock, farm settings — one source of truth
├── services/api.js      # one CRUD client per resource
├── pages/               # Dashboard, InputForms, Reports, Recommendations, Login
└── components/          # AlertBanner
```

Two rules carry most of the weight:

- **`BatchContext` owns the flock selection.** Services take scope from their caller and never read
  `localStorage` themselves. Spread `scope` into any list or report call; no selection means "all
  flocks", which is a legitimate view rather than an error.
- **`services/api.js` has one generic `resource(path)` factory.** There used to be eight hand-written
  clients differing only in path, each with a `getTotals` pointing at an endpoint that no longer
  existed.

`fetchWithAuth` centralises the 401 handling: an expired session clears storage and redirects to
login, while a 401 on the login form itself surfaces as "wrong password".

## Tests

```bash
cd backend && npm test          # node --test tests/
docker compose exec backend npm test
```

184 tests across five suites, no test framework dependency:

| Suite | Covers |
|---|---|
| `schema.test.js` | Constraints actually enforce what the comments claim |
| `migrations.test.js` | Fresh install and upgrade paths converge on the same schema |
| `isolation.test.js` | One farm cannot read or write another's rows |
| `metrics.test.js` | Every derived figure, including the ones that were wrong before |
| `http.test.js` | Status codes, validation, auth and error shapes end to end |

Tests run against a temporary database file; they never touch the dev volume.

## Configuration

All of it is parsed and validated in `config.js`; copy `.env.example` to `.env`.

| Variable | Default | Notes |
|---|---|---|
| `PORT` | `5000` | |
| `DB_PATH` | `/app/data/poultry_farm.db` | A named volume in compose, so a rebuild keeps data |
| `JWT_SECRET` | — | **Required in production**, min 32 chars. Unset in dev = a new random secret each boot, which silently invalidates sessions on restart |
| `JWT_EXPIRES_IN` | `7d` | |
| `CORS_ORIGINS` | — | **Required in production**. Empty in dev reflects the request origin so Vite works |
| `JSON_BODY_LIMIT` | `100kb` | |
| `REGISTRATION_MODE` | `first-user-only` | `open` \| `first-user-only` \| `closed` |
| `S3_BUCKET`, `S3_REGION`, `BACKUP_RETENTION_DAYS` | — | Optional off-host backups |

The server **refuses to boot** in production without `JWT_SECRET` and `CORS_ORIGINS`. That is
deliberate: it is what stops a deployment silently running on a guessable signing key or an open
CORS policy.

## Backups

```bash
npm run backup           # backend/scripts/backup.js — snapshot, optionally to S3
npm run backup:install   # install the cron entry
npm run backup:status    # check it
```

The database holds bcrypt hashes and real farm financials, so it is gitignored. Back it up with the
script rather than copying the file while the server is writing.

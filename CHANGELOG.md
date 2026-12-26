# Poultry Farm Management System - Changelog

## Unreleased — branch `db-restructure`

The database and the API were rebuilt around flocks and farms. Records from before the restructure
are migrated, not discarded, but the API surface and the schema both changed shape.

### Database restructure

- **Farms replace per-user ownership.** `farms` + `farm_members` with roles
  (`owner`/`manager`/`worker`/`viewer`). Per-user ownership could not express an owner and a worker
  sharing one farm's data. Registration now creates the user *and* their farm together, because an
  account with no farm can read and write nothing.
- **Fourteen tables replace the old eight.** `feed`, `treatments`, `husks` and `expenses` collapsed
  into one `costs` table with a category; `bird_sales` and egg sales became one `sales` table;
  `birds` split into an append-only `bird_events` ledger and point-in-time `health_observations`.
- **Derived values are no longer stored.** `total_birds`, `trays_count` and `extra_eggs` are gone.
  Flock size is computed from the starting count and the movement ledger — the old stored snapshot
  was summed across rows, so the mortality denominator grew with every day the farmer logged and the
  mortality rate *fell* the more carefully they worked. `sales.total` is a generated column enforced
  by SQLite.
- **Flocks gained `start_date`, `initial_count` and `age_at_start_days`**, which is what makes flock
  age and an honest mortality rate computable at all.
- **Reference data is seeded**: cost categories, five breeds common in Ugandan smallholdings, and
  their performance curves by week of age, so a flock is judged against its breed at its age rather
  than a flat constant.
- **Thresholds moved into `farm_settings`.** They were hardcoded constants in two services with
  divergent values.
- **Alerts are stored and acknowledgeable.** They used to be recomputed on every poll and never
  stored, so dismissing one un-dismissed it thirty seconds later.
- **Constraints are real**: foreign keys enforced, `ON DELETE RESTRICT` on flock children, CHECKs on
  dates, counts and enums, and UNIQUE constraints that make double-entry impossible.
- Forward-only migration runner: each migration is atomic and recorded in `schema_migrations`, run
  automatically by `initDB()` before the server listens.

### API

- **Nine near-identical route files became one CRUD factory** (`routes/createCrudRouter.js`) plus
  per-resource config. A fix applied to one of the nine used to be silently absent from the other
  eight.
- **Reporting consolidated.** `/analytics/mortality`, `/analytics/productivity`, `/financial/revenue`,
  `/financial/profit-loss`, `/recommendations/text` and the `*/summary/totals` routes are **removed**;
  `/analytics`, `/financial`, `/recommendations` and `/alerts` return everything they did, computed
  once per request.
- **Tenancy is enforced in one place.** `buildFilter` throws when a farm is not supplied, so a
  forgotten filter is a crash rather than a silent cross-farm leak. Three filter copies had been
  interpolating request values straight into SQL; four applied one table's date column to another.
- Validation centralised in `utils/validators.js`. The old inline copies compared unparsed input, so
  `amount: "abc"` passed and NaN reached the database.
- Rate limiting on auth (10 per 15 min) and the rest of the API (1000 per 15 min); login no longer
  distinguishes "no such user" from "wrong password".
- `REGISTRATION_MODE` (`first-user-only` by default) replaces unrestricted sign-up.
- 184 tests added across schema, migrations, farm isolation, metrics and HTTP.

### Frontend

- Pointed at the consolidated API; one generic `resource()` client replaced eight hand-written ones
  that each called a `getTotals` endpoint that no longer existed.
- `BatchContext` is the single source of truth for the selected flock; services no longer read
  `localStorage` themselves.
- **Fixed the first-run dead end.** A farm with no flocks was shown a static "No flocks yet" label
  and told on every form to "select a flock above" — pointing at a control that did not exist, in a
  sidebar that is off-screen on mobile, while the only way to create a flock was the eighth tab of
  Input Forms with nothing linking to it. The empty state is now an actionable "Create your first
  flock" prompt in the sidebar and on the Dashboard, deep-linking to the Flocks tab; the warning is
  suppressed on that tab; and a newly created flock is selected automatically instead of leaving the
  same warning up. (`App.jsx`, `pages/InputForms.jsx`, `pages/Dashboard.jsx`,
  `context/BatchContext.jsx`, `styles/index.css`)

### Build

The container build was broken on both sides. `better-sqlite3@12` declares
`engines: 20.x || 22.x || …` and has no musl prebuild, so on `node:18-alpine` npm fell through to
compiling from source and Alpine had no toolchain to do it with — neither image could install its
dependencies at all.

- `backend/Dockerfile.dev` → `node:20-alpine` plus `python3 make g++`.
- `backend/Dockerfile` (production) → a two-stage build: the toolchain and the native compile live
  in a `deps` stage, and the runtime stage copies `node_modules` so no compilers ship in the
  production image.
- `docker-compose.prod.yml` named `myapp/backend:latest` and `myapp/frontend:latest` with no
  `build:` section, so `up` tried to *pull* images that had never been published anywhere. Both
  services now build from this repo, tagged `poultry-farm/*`.
- The same file could not be parsed once its variables were supplied: the `JWT_SECRET` guard's
  failure message contains `": "`, which YAML read as a map instead of a string. Quoted. The guards
  that refuse to start production without `JWT_SECRET` and `CORS_ORIGINS` now actually work.
- `make prod` builds (`up -d --build`) rather than starting whatever image happens to be lying
  around.

### Documentation

- `README.md`, `docs/API.md`, `docs/DEVELOPER.md` and `docs/USER_GUIDE.md` rewritten against the
  current code. They described the pre-restructure application: endpoints that now 404, a schema
  that no longer exists, a "default login" of `admin@poultry.com / admin123` that was never in this
  database, and `sql.js` as the database layer.
- Dead production references removed. The EC2 deployment below is decommissioned.

---

## Version 1.1.0 (2026-04-17) — historical

> **Decommissioned.** This deployment is no longer running and the host below is not live. Kept as
> a record of what was deployed at the time.

### Deployment to Production (EC2)

**Date:** 2026-04-17
**Branch:** stable-deploy
**Server:** 44.200.27.94 (AWS EC2)

#### Changes Deployed

| Component | Change |
|-----------|--------|
| Frontend | Built for production (Vite) |
| Backend | Synced to EC2 with all modules |
| Database | Preserved existing data |

#### Deployment Steps Performed

1. **Frontend Build**
   ```bash
   cd frontend && npm run build
   ```
   Output: dist/assets/index.{hash}.js (208KB), index.{hash}.css (14KB)

2. **Backend Sync** (rsync)
   - Copied all routes, controllers, middleware, services
   - Preserved existing poultry_farm.db (production data)
   - Reinstalled dependencies (npm install --production)

3. **Services Restarted**
   - Backend: `systemctl restart poultry-farm`
   - Nginx: `systemctl restart nginx`

#### Verified Services

| Service | Status |
|---------|--------|
| Backend API | Running on port 5000 |
| Nginx | Serving frontend on port 80 |
| Database | Connected (poultry_farm.db) |

---

## Version 1.0.0 (2026-04-17)

### Overview
This changelog documents all changes made to stabilize and refactor the poultry farm management system, restoring stability from the `batch_separation` branch while preserving features from `deployment-test`.

---

## Changes by Category

### 1. Branch Reset & Feature Integration

**Action:** Reset `deployment-test` branch to `batch_separation` state

**Purpose:** Restore stability, working UI, and correct data flow

**Preserved Features:**
- Global batch selection system
- Husks input module
- Treatments module (renamed from vaccination)
- Expenses module
- Enhanced egg tracking (broken eggs, trays)

---

### 2. Backend Data Flow Fixes

#### Problem
Forms could submit without batch_id, causing data to be saved incorrectly.

#### Solution
Added `requireBatch` middleware to all POST routes:

| File | Change |
|------|--------|
| `backend/routes/birdRoutes.js` | Added `requireBatch` to POST |
| `backend/routes/feedRoutes.js` | Added `requireBatch` to POST |
| `backend/routes/treatmentRoutes.js` | Added `requireBatch` to POST + validators import |
| `backend/routes/eggProductionRoutes.js` | Added `requireBatch` to POST |
| `backend/routes/birdSalesRoutes.js` | Added `requireBatch` to POST |
| `backend/routes/expenseRoutes.js` | Added `requireBatch` to POST |
| `backend/routes/huskRoutes.js` | Added `requireBatch` to POST |

---

### 3. Global Batch Selection System

#### Problem
Batch selection didn't persist correctly across pages.

#### Solution
Enhanced `BatchContext`:

| File | Changes |
|------|---------|
| `frontend/src/context/BatchContext.jsx` | Added `useCallback` for loadBatches, added `getBatchId()` method |
| `frontend/src/context/ReportFilterContext.jsx` | Syncs with selectedBatchId, proper API params |
| `frontend/src/pages/InputForms.jsx` | Uses BatchContext directly (removed duplicate batch loading) |
| `frontend/src/pages/History.jsx` | Added selectedBatchId dependency for data refresh |

---

### 4. Error Handling & Logging

#### Problem
No clear debugging output when errors occurred.

#### Solution
Added comprehensive logging throughout backend:

| File | Logging Added |
|------|-------------|
| `backend/middleware/errorHandler.js` | Timestamp, path, message, stack trace |
| `backend/middleware/authMiddleware.js` | Auth success/failure status |
| `backend/middleware/batchMiddleware.js` | Batch validation status |

**Log Format:**
```
[ERROR] 2026-04-17T12:00:00.000Z
  Path: POST /api/feed
  Message: Validation failed
  Stack: ...

[BATCH] Validated: POST /api/feed batch: Batch 1
[AUTH] Ok: POST /api/birds user: test@example.com
```

---

### 5. Code Cleanup & Standards

#### Problem
Unused code and inconsistent naming.

#### Solution
- Added `validateTreatmentRecord` validator in `backend/utils/validators.js`
- Verified separation of concerns:
  - `routes/` - Express handlers
  - `controllers/` - Business logic
  - `models/` - Database
  - `middleware/` - Auth, validation
  - `services/` - Analytics

---

### 6. Frontend Build Verification

**Status:** All builds pass successfully

```bash
# Backend syntax check
$ node -c server.js
OK

# Frontend production build
$ npm run build
✓ 864 modules transformed.
dist/index.html                  0.57 KiB
dist/assets/index.3d25c8a4.css   15.95 KiB / dist/assets/index.f336ee49.js    596.68 KiB
```

---

## Tested Workflows

All workflows verified via API testing:

| Flow | Status | Details |
|------|--------|---------|
| **Batch Selection** | ✅ | Batch created, listed correctly |
| **Feed Entry** | ✅ | Without batch_id blocked, with batch_id saved |
| **Egg Production** | ✅ | Broken eggs & trays saved correctly |
| **Expenses** | ✅ | Without/with batch_id handled correctly |
| **Husks** | ✅ | Both blocked/saved correctly |
| **Treatments** | ✅ | Both blocked/saved correctly |
| **Dashboard** | ✅ | Analytics, financial, egg totals returned |
| **History** | ✅ | All endpoints return correct data |

---

## Key Error Responses

All errors now return consistent JSON format:

```json
{
  "success": false,
  "error": "BATCH_REQUIRED",
  "message": "batch_id is required. Please select a batch before saving data."
}
```

---

## API Endpoints

### Required Headers
```
Authorization: Bearer <token>
Content-Type: application/json
```

### Data Endpoints
| Method | Endpoint | Requires batch_id |
|-------|----------|------------------|
| POST | `/api/birds` | Yes |
| POST | `/api/feed` | Yes |
| POST | `/api/treatments` | Yes |
| POST | `/api/eggs` | Yes |
| POST | `/api/expenses` | Yes |
| POST | `/api/husks` | Yes |
| POST | `/api/bird-sales` | Yes |

---

## File Structure

```
poultry-farm-management/
├── backend/
│   ├── controllers/       # Business logic
│   ├── middleware/        # Auth, batch validation, errors
│   ├── models/            # Database schema
│   ├── routes/            # Express routes
│   ├── services/          # Analytics, alerts
│   ├── utils/             # Validators
│   └── server.js          # Entry point
├── frontend/
│   ├── src/
│   │   ├── components/    # Reusable UI
│   │   ├── context/       # React state
│   │   ├── pages/         # Route pages
│   │   ├── services/      # API calls
│   │   └── App.jsx        # Root component
│   └── package.json
├── CHANGELOG.md
└── README.md
```

---

## Migration Notes

### For Existing Deployments
1. No database migration required (schema unchanged)
2. Users will be logged out (token format unchanged)
3. Existing batches remain valid

### For New Deployments
1. Start backend: `cd backend && node server.js`
2. Start frontend: `cd frontend && npm run dev`
3. Register user at `/api/auth/register`
4. Create first batch at `/api/batches`
5. Select batch in UI before data entry

---

## Known Limitations

- Large bundle warning in production (600KB) - Consider code splitting
- vaccinationRoutes.js / vaccinationController.js are unused legacy code
- No real-time updates (polling required)

---

## Credits

Stabilized from `batch_separation` reference branch.
Features preserved from `deployment-test` branch.
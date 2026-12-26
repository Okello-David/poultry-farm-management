# Poultry Farm Management System

Record-keeping and analytics for a smallholder poultry farm: flocks, mortality, egg production,
feed, costs and sales, with reports and recommendations grounded in what the birds should actually
be doing at their age.

Built for Ugandan smallholdings — money is whole shillings (UGX), and the seeded breeds and cost
categories match what is common locally.

## Tech Stack

- **Frontend**: React 17, React Router 5, Vite
- **Backend**: Node.js 20+, Express 4
- **Database**: SQLite via `better-sqlite3`, with forward-only migrations run at boot

> Node 20 or newer is required — `better-sqlite3@12` will not install on Node 18.

## Quick Links

- **[User Guide](docs/USER_GUIDE.md)** — how to use the application
- **[API Documentation](docs/API.md)** — endpoints, payloads, error codes
- **[Developer Guide](docs/DEVELOPER.md)** — architecture, schema, how to extend it
- **[Changelog](CHANGELOG.md)** — what changed and why

## Quick Start

Docker Compose is the supported path; it needs nothing installed but Docker.

```bash
cp .env.example .env
# Set a signing key. Without one, dev sessions drop on every restart:
#   openssl rand -base64 48

docker compose up -d --build
```

| Service | URL |
|---|---|
| App | http://localhost:3000 |
| API | http://localhost:5000/api |
| Health check | http://localhost:5000/api/health |

Use **port 3000** in the browser. The Vite dev server proxies `/api` to the backend over the compose
network, so the frontend and API are same-origin as far as the browser is concerned.

Both services mount the source, so edits reload live. `make dev`, `make logs`, `make down` and
`make clean` wrap the common compose commands.

### Create the first account

There is **no default login**. The first registration creates the account *and* its farm, makes that
user the owner, and then registration closes (`REGISTRATION_MODE=first-user-only`).

Register through the app's sign-up form, or directly:

```bash
curl -X POST http://localhost:5000/api/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"name":"Admin","email":"you@example.com","password":"at-least-8-chars","farm_name":"My Farm"}'
```

To add more users afterwards, set `REGISTRATION_MODE=open` in `.env` and restart, or create accounts
out of band. `docker compose down -v` wipes the database entirely and reopens first-user
registration.

### First run in the app

Nothing can be recorded until a flock exists — the sidebar offers **"Create your first flock"**, and
the new flock is selected automatically. See the [User Guide](docs/USER_GUIDE.md).

### Without Docker

```bash
cd backend  && npm install && npm run dev    # http://localhost:5000
cd frontend && npm install && npm run dev    # http://localhost:3000
```

Set `VITE_API_URL=http://localhost:5000` for the frontend — the compose default points at the
`backend` service hostname, which only resolves inside Docker.

## Features

### Recording
- **Flocks** — start date, breed, starting count and acquisition cost per batch
- **Bird movements** — additions, deaths, culls and losses as an append-only ledger
- **Health checks** — sick counts and symptoms
- **Eggs** — collected and broken, one record per flock per day
- **Costs** — feed, treatment, bedding, labour, utilities, transport, equipment; per flock or
  farm-wide, with capital purchases separated from running spend
- **Sales** — eggs, birds, manure; part payment supported, so credit sales are not counted as cash
- **Contacts** — suppliers and buyers, created automatically as you type names

### Analysis
- **Dashboard** — current flock size, mortality, laying rate, breakage and money, for one flock or all
- **Reports** — overview, financial, costs, sales, production and bird records
- **Breed standards** — performance compared against the breed's expected curve *at the flock's
  current age*, not a flat target
- **Recommendations & alerts** — prioritised, using the farm's own thresholds; alerts stay dismissed
  once acknowledged

Every derived figure — flock size, mortality, hen-day production, feed conversion, cost per egg — is
computed from the records, never stored and never typed.

## Project Structure

```
poultry-farm-management/
├── backend/
│   ├── migrations/        # numbered, forward-only schema changes
│   ├── models/            # connection + migration runner
│   ├── repositories/      # one per table; all SQL lives here
│   ├── routes/            # the whole HTTP surface (index.js), CRUD factory
│   ├── middleware/        # auth, farm scope + roles, error handling
│   ├── domain/metrics.js  # every derived figure, as pure functions
│   ├── services/          # analytics, financial, recommendations, alerts
│   ├── utils/             # validators, query filters
│   ├── tests/             # node:test suites
│   └── server.js
├── frontend/
│   └── src/
│       ├── context/       # auth + selected flock
│       ├── services/api.js
│       ├── pages/         # Dashboard, InputForms, Reports, Recommendations, Login
│       └── App.jsx
├── docker-compose.yml     # development
├── docker-compose.prod.yml
└── docs/
```

## Environment Variables

Copy `.env.example` to `.env`. The important ones:

| Variable | Default | Notes |
|---|---|---|
| `JWT_SECRET` | — | **Required in production** (min 32 chars). Unset in dev = a new random secret each boot |
| `CORS_ORIGINS` | — | **Required in production**. Comma-separated origins |
| `REGISTRATION_MODE` | `first-user-only` | `open` \| `first-user-only` \| `closed` |
| `DB_PATH` | `/app/data/poultry_farm.db` | A named volume in compose, so rebuilds keep data |
| `JWT_EXPIRES_IN` | `7d` | |
| `JSON_BODY_LIMIT` | `100kb` | |

The full list, including optional S3 backup settings, is in `.env.example` and
[docs/DEVELOPER.md](docs/DEVELOPER.md).

## Tests

```bash
cd backend && npm test              # node --test tests/
docker compose exec backend npm test
```

184 tests covering schema constraints, migrations, farm isolation, the metric calculations and the
HTTP layer.

## Deployment

`docker-compose.prod.yml` builds on the same images with production settings, and **refuses to start
without `JWT_SECRET` and `CORS_ORIGINS`** — that is what stops a deployment silently running on a
guessable signing key or an open CORS policy.

```bash
export JWT_SECRET="$(openssl rand -base64 48)"
export CORS_ORIGINS="https://farm.example.com"
make prod
```

Back the database up with `npm run backup` (`backend/scripts/backup.js`, optionally to S3) rather
than copying the file while the server is running.

There is no live hosted deployment of this project. `EC2-DEPLOY.md` and `DEPLOYMENT_LOG.md` describe
an AWS deployment that has been decommissioned; they are kept as history only.

## License

MIT License

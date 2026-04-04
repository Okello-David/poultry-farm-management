# Poultry Farm Management System

A full-stack web application for managing poultry farm operations.

## Tech Stack

- **Frontend**: React 17, React Router 5, Vite
- **Backend**: Node.js, Express
- **Database**: SQLite

## Features

- Dashboard with farm statistics
- Data entry forms for birds, feed, vaccinations, eggs, and sales
- Reports with analytics and charts
- AI-powered recommendations

## Quick Start

### Backend

```bash
cd backend
npm install
npm start
```

Backend runs on http://localhost:5000

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend runs on http://localhost:3000

## API Endpoints

| Endpoint | Description |
|----------|-------------|
| GET /api/health | Health check |
| GET /api/birds | List bird records |
| POST /api/birds | Add bird record |
| GET /api/feed | List feed records |
| POST /api/feed | Add feed record |
| GET /api/vaccinations | List vaccinations |
| POST /api/vaccinations | Add vaccination |
| GET /api/eggs | List egg production |
| POST /api/eggs | Add egg production |
| GET /api/bird-sales | List bird sales |
| POST /api/bird-sales | Add bird sale |
| GET /api/analytics | Get computed metrics |
| GET /api/financial | Get financial summary |
| GET /api/recommendations | Get recommendations |

## Database Schema

- `birds`: id, record_date, total_birds, birds_added, birds_dead, birds_sick
- `feed`: id, feed_type, quantity_kg, cost, feed_date, supplier
- `vaccinations`: id, vaccine_name, cost, vaccination_date, administered_by
- `egg_production`: id, collected, sold, price_per_egg, total_revenue, production_date
- `bird_sales`: id, number_sold, price_per_bird, total_revenue, sale_date

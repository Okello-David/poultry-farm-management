# Poultry Farm Management System

A comprehensive full-stack web application for managing poultry farm operations, tracking expenses, analytics, and generating insights.

## Tech Stack

- **Frontend**: React 17, React Router 5, Vite
- **Backend**: Node.js, Express.js
- **Database**: SQLite (sql.js)

## Quick Links

- **[User Guide](docs/USER_GUIDE.md)** - How to use the application
- **[API Documentation](docs/API.md)** - API endpoints reference
- **[Developer Guide](docs/DEVELOPER.md)** - Code architecture and development

## Features

### Core Modules
- **Bird Management**: Track flock size, mortality, sick birds, additions
- **Feed Management**: Record feed purchases by type, quantity, cost
- **Treatment Records**: Track medical treatments and vaccinations
- **Husks Input**: Record husk (bedding) purchases
- **Other Expenses**: Track electricity, salary, maintenance, losses
- **Egg Production**: Track collected, sold, broken eggs, and trays
- **Bird Sales**: Record bird sales transactions

### Analytics & Insights
- **Dashboard**: Real-time overview of farm statistics
- **Financial Reports**: Revenue, expenses, profit/loss breakdown
- **Production Reports**: Egg production charts and records
- **Mortality Tracking**: Bird mortality analysis
- **Efficiency Metrics**: Eggs per bird, feed efficiency ratios

### Smart Features
- **Auto-calc Eggs/Tray**: Enter either eggs or trays (30 eggs = 1 tray)
- **Recommendations**: AI-powered insights based on farm data
- **Expense Warnings**: Alert when expenses are high relative to revenue

## Project Structure

```
poultry-farm-management/
├── backend/
│   ├── controllers/       # Business logic
│   ├── middleware/        # Auth, error handling
│   ├── models/           # Database setup
│   ├── routes/           # API routes
│   ├── services/         # Analytics, recommendations
│   ├── utils/            # Validators
│   └── server.js         # Entry point
├── frontend/
│   ├── src/
│   │   ├── pages/        # React components
│   │   ├── services/     # API calls
│   │   └── App.jsx      # Main app
│   └── vite.config.js
└── README.md
```

## Quick Start

### Prerequisites
- Node.js 14+
- npm

### Backend Setup

```bash
cd backend
npm install
npm start
```

Backend runs on http://localhost:5000

### Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

Frontend runs on http://localhost:5173 (Vite default)

### Default Login
- Email: admin@poultry.com
- Password: admin123

## Environment Variables

### Backend (.env)
```env
PORT=5000
DB_PATH=./poultry_farm.db
JWT_SECRET=your-secret-key
```

### Frontend (.env)
```env
VITE_API_URL=http://localhost:5000
```

## API Endpoints

### Authentication
| Method | Endpoint | Description |
|--------|-----------|-------------|
| POST | /api/auth/register | Register new user |
| POST | /api/auth/login | Login user |

### Birds
| Method | Endpoint | Description |
|--------|-----------|-------------|
| GET | /api/birds | List all bird records |
| GET | /api/birds/:id | Get bird record by ID |
| POST | /api/birds | Create bird record |
| PUT | /api/birds/:id | Update bird record |
| DELETE | /api/birds/:id | Delete bird record |

### Feed
| Method | Endpoint | Description |
|--------|-----------|-------------|
| GET | /api/feed | List all feed records |
| POST | /api/feed | Add feed record |
| GET | /api/feed/summary/totals | Get feed totals |

### Treatments
| Method | Endpoint | Description |
|--------|-----------|-------------|
| GET | /api/treatments | List all treatments |
| POST | /api/treatments | Add treatment record |
| GET | /api/treatments/summary/totals | Get treatment totals |

### Husks
| Method | Endpoint | Description |
|--------|-----------|-------------|
| GET | /api/husks | List all husk records |
| POST | /api/husks | Add husk record |
| GET | /api/husks/summary/totals | Get husk totals |

### Other Expenses
| Method | Endpoint | Description |
|--------|-----------|-------------|
| GET | /api/expenses | List all expenses |
| POST | /api/expenses | Add expense record |
| GET | /api/expenses/summary/totals | Get expense totals |

### Eggs
| Method | Endpoint | Description |
|--------|-----------|-------------|
| GET | /api/eggs | List egg production |
| POST | /api/eggs | Add egg production |
| GET | /api/eggs/summary/totals | Get egg totals |

### Bird Sales
| Method | Endpoint | Description |
|--------|-----------|-------------|
| GET | /api/bird-sales | List bird sales |
| POST | /api/bird-sales | Add bird sale |
| GET | /api/bird-sales/summary/totals | Get sales totals |

### Analytics & Financial
| Method | Endpoint | Description |
|--------|-----------|-------------|
| GET | /api/analytics | Get analytics data |
| GET | /api/analytics/mortality | Get mortality data |
| GET | /api/analytics/productivity | Get productivity data |
| GET | /api/financial | Get financial summary |
| GET | /api/financial/revenue | Get revenue breakdown |
| GET | /api/financial/expenses | Get expense breakdown |
| GET | /api/financial/profit-loss | Get profit/loss |

### Insights
| Method | Endpoint | Description |
|--------|-----------|-------------|
| GET | /api/recommendations | Get AI recommendations |
| GET | /api/alerts | Get active alerts |

## Database Schema

### Users
| Column | Type | Description |
|--------|------|-------------|
| id | INTEGER | Primary key |
| name | TEXT | User name |
| email | TEXT | Unique email |
| password | TEXT | Hashed password |
| created_at | TEXT | Timestamp |

### Birds
| Column | Type | Description |
|--------|------|-------------|
| id | INTEGER | Primary key |
| record_date | TEXT | Date of record |
| total_birds | INTEGER | Current flock size |
| birds_added | INTEGER | New birds added |
| birds_dead | INTEGER | Mortality count |
| birds_sick | INTEGER | Sick birds count |
| notes | TEXT | Additional notes |

### Feed
| Column | Type | Description |
|--------|------|-------------|
| id | INTEGER | Primary key |
| feed_type | TEXT | Feed category |
| quantity_kg | REAL | Weight in kg |
| cost | REAL | Purchase cost |
| feed_date | TEXT | Purchase date |
| supplier | TEXT | Supplier name |

### Treatments
| Column | Type | Description |
|--------|------|-------------|
| id | INTEGER | Primary key |
| name | TEXT | Treatment name |
| cost | REAL | Treatment cost |
| treatment_date | TEXT | Date administered |
| notes | TEXT | Additional notes |

### Husks
| Column | Type | Description |
|--------|------|-------------|
| id | INTEGER | Primary key |
| quantity | REAL | Quantity in kg |
| cost | REAL | Purchase cost |
| husks_date | TEXT | Purchase date |
| notes | TEXT | Additional notes |

### Expenses
| Column | Type | Description |
|--------|------|-------------|
| id | INTEGER | Primary key |
| expense_type | TEXT | electricity/salary/loss/maintenance/transport/other |
| description | TEXT | Expense description |
| amount | REAL | Expense amount |
| expense_date | TEXT | Date of expense |

### Egg Production
| Column | Type | Description |
|--------|------|-------------|
| id | INTEGER | Primary key |
| eggs_collected | INTEGER | Total eggs collected |
| eggs_sold | INTEGER | Eggs sold |
| broken_eggs | INTEGER | Broken/damaged eggs |
| trays_count | REAL | Number of trays |
| price_per_egg | REAL | Price per egg |
| total_revenue | REAL | Total revenue from sales |
| production_date | TEXT | Production date |
| notes | TEXT | Additional notes |

### Bird Sales
| Column | Type | Description |
|--------|------|-------------|
| id | INTEGER | Primary key |
| number_sold | INTEGER | Birds sold |
| price_per_bird | REAL | Price per bird |
| total_revenue | REAL | Total revenue |
| sale_date | TEXT | Sale date |
| buyer_name | TEXT | Buyer name |

## Calculations & Logic

### Total Expenses
```
totalExpenses = feed + treatments + husks + otherExpenses
```

### Usable Eggs
```
usableEggs = eggsCollected - brokenEggs
```

### Profit/Loss
```
profit = revenue - expenses
profitMargin = (profit / revenue) * 100
```

### Productivity Rate
```
productivityRate = (usableEggs / totalBirds) * 100
```

### Eggs Per Bird
```
eggsPerBird = usableEggs / totalBirds
```

## Expense Types

| Type | Description |
|------|-------------|
| electricity | Electric bills |
| salary | Staff wages |
| loss | Financial losses |
| maintenance | Repairs & upkeep |
| transport | Transportation costs |
| other | Miscellaneous |

## Feed Types

| Type | Description |
|------|-------------|
| Starter Feed | For young chicks |
| Grower Feed | For growing birds |
| Layer Feed | For laying hens |
| BroilerFeed | For meat birds |
| Mixed Grain | Custom mix |

## Recommendations Logic

The system generates recommendations based on:

1. **High Broken Eggs** (>5%): Suggest handling/storage improvements
2. **High Mortality** (>5%): Alert about health concerns
3. **Low Production** (<0.8 eggs/bird): Recommend feed/health review
4. **High Expense Ratio**: Warn about profitability
5. **Good Performance**: Confirm best practices

## Deployment

### Development
```bash
# Terminal 1
cd backend && npm start

# Terminal 2
cd frontend && npm run dev
```

### Production
```bash
cd backend
npm run build
npm start
```

For EC2 deployment, see `EC2-DEPLOY.md`

## Live Deployment

**Production URL:** http://44.200.27.94

See `DEPLOYMENT_LOG.md` for deployment history and details.

## License

MIT License
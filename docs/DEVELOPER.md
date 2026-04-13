# Developer Documentation

## Table of Contents
1. [Architecture](#architecture)
2. [Database](#database)
3. [Controllers](#controllers)
4. [API Structure](#api-structure)
5. [Frontend Structure](#frontend-structure)
6. [Adding New Features](#adding-new-features)

---

## Architecture

### Tech Stack
- **Frontend**: React 17 + Vite
- **Backend**: Express.js (Node.js)
- **Database**: SQLite via sql.js (in-memory with file persistence)
- **Authentication**: JWT (jsonwebtoken)

### Data Flow
```
User → React Components → API Services → HTTP Request → Express Routes → Controllers → Database
                                                                         ↓
                                                            Analytics/Recommendations
```

---

## Database

### Initialization
Database is initialized in `backend/models/database.js`:
- Creates tables if they don't exist
- Persists to `poultry_farm.db` file
- Exports `db` wrapper with `prepare()` method

### Table Structure

```javascript
// Example: Creating a new table
db.run(`
  CREATE TABLE IF NOT EXISTS table_name (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    column1 TEXT NOT NULL,
    column2 REAL DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
`);
```

### DB Wrapper Methods

```javascript
// Query all rows
db.prepare('SELECT * FROM table').all(...params)

// Query single row
db.prepare('SELECT * FROM table WHERE id = ?').get(id)

// Insert/Update/Delete
db.prepare('INSERT INTO table (col) VALUES (?)').run(value)
```

---

## Controllers

### Pattern
Each controller follows this pattern:

```javascript
const db = require('../models/database');

const getAll = (filters) => {
  let query = 'SELECT * FROM table WHERE 1=1';
  const params = [];
  
  if (filters?.start_date) {
    query += ' AND date >= ?';
    params.push(filters.start_date);
  }
  
  query += ' ORDER BY date DESC';
  return db.prepare(query).all(...params);
};

const create = (data) => {
  const stmt = db.prepare('INSERT INTO table (col1, col2) VALUES (?, ?)');
  const result = stmt.run(data.col1, data.col2);
  return { id: result.lastInsertRowid };
};

module.exports = { getAll, create };
```

### Controller Location
- `backend/controllers/` - All business logic

---

## API Structure

### Route Definition
```javascript
// backend/routes/exampleRoutes.js
const express = require('express');
const router = express.Router();
const controller = require('../controllers/exampleController');

router.get('/', (req, res) => {
  const data = controller.getAll(req.query);
  res.json(data);
});

router.post('/', (req, res) => {
  // Add validation
  const result = controller.create(req.body);
  res.status(201).json(result);
});

module.exports = router;
```

### Server Registration
```javascript
// backend/server.js
const exampleRoutes = require('./routes/exampleRoutes');
app.use('/api/examples', authenticateToken, exampleRoutes);
```

### Authentication Middleware
```javascript
// backend/middleware/authMiddleware.js
const authenticateToken = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Access denied' });
  
  jwt.verify(token, SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Invalid token' });
    req.user = user;
    next();
  });
};
```

---

## Frontend Structure

### API Services
```javascript
// frontend/src/services/api.js
const API_BASE = '/api';

const fetchWithAuth = (url, options = {}) => {
  const token = localStorage.getItem('token');
  return fetch(url, {
    ...options,
    headers: {
      ...options.headers,
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    }
  }).then(handleResponse);
};

export const serviceName = {
  getAll: (params) => fetchWithAuth(`${API_BASE}/endpoint${query}`),
  create: (data) => fetchWithAuth(`${API_BASE}/endpoint`, { method: 'POST', body: JSON.stringify(data) })
};
```

### Component Pattern
```javascript
// frontend/src/pages/ExamplePage.jsx
import React, { useState, useEffect } from 'react';
import { serviceName } from '../services/api';

function ExamplePage() {
  const [data, setData] = useState([]);
  
  useEffect(() => {
    loadData();
  }, []);
  
  const loadData = async () => {
    const result = await serviceName.getAll();
    setData(result);
  };
  
  return (
    <div>
      {/* Render data */}
    </div>
  );
}

export default ExamplePage;
```

---

## Adding New Features

### Step 1: Database Table
Add table to `backend/models/database.js`:
```javascript
db.run(`
  CREATE TABLE IF NOT EXISTS new_feature (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    amount REAL DEFAULT 0,
    feature_date TEXT NOT NULL,
    notes TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
`);
```

### Step 2: Controller
Create `backend/controllers/featureController.js`:
```javascript
const db = require('../models/database');

const getAll = (filters) => {
  // ... implementation
};

const create = (data) => {
  // ... implementation with validation
};

module.exports = { getAll, create };
```

### Step 3: Routes
Create `backend/routes/featureRoutes.js`:
```javascript
const express = require('express');
const router = express.Router();
const controller = require('../controllers/featureController');

router.get('/', (req, res) => res.json(controller.getAll(req.query)));
router.post('/', (req, res) => {
  const result = controller.create(req.body);
  res.status(201).json(result);
});

module.exports = router;
```

### Step 4: Register Route
Update `backend/server.js`:
```javascript
const featureRoutes = require('./routes/featureRoutes');
app.use('/api/features', authenticateToken, featureRoutes);
```

### Step 5: Frontend API
Update `frontend/src/services/api.js`:
```javascript
export const featureService = {
  getAll: (params) => fetchWithAuth(`/api/features?${params}`),
  create: (data) => fetchWithAuth('/api/features', { method: 'POST', body: JSON.stringify(data) })
};
```

### Step 6: Frontend Components
- Add form in `InputForms.jsx`
- Add display in `Reports.jsx` or `Dashboard.jsx`

---

## Key Files

### Backend
| File | Purpose |
|------|---------|
| `server.js` | Express app setup, route registration |
| `database.js` | DB initialization, table creation |
| `financialController.js` | All expense/revenue calculations |
| `analyticsService.js` | Metrics calculations |
| `recommendationService.js` | AI insights logic |
| `validators.js` | Input validation rules |

### Frontend
| File | Purpose |
|------|---------|
| `services/api.js` | All API calls |
| `pages/Dashboard.jsx` | Main dashboard view |
| `pages/InputForms.jsx` | Data entry forms |
| `pages/Reports.jsx` | Analytics display |

---

## Important Calculations

### Total Expenses
```javascript
totalExpenses = feedCost + treatmentCost + huskCost + otherExpenseCost
```

### Usable Eggs
```javascript
usableEggs = eggsCollected - brokenEggs
```

### Productivity Rate
```javascript
productivityRate = (usableEggs / totalBirds) * 100
```

### Profit Margin
```javascript
profitMargin = ((revenue - expenses) / revenue) * 100
```

---

## Environment Variables

### Backend
```env
PORT=5000
DB_PATH=./poultry_farm.db
JWT_SECRET=your-secret-key
```

### Frontend
```env
VITE_API_URL=http://localhost:5000
```

---

## Running in Development

```bash
# Backend
cd backend
npm install
npm start

# Frontend
cd frontend
npm install
npm run dev
```

## Running Tests
```bash
# Backend syntax check
node -c server.js

# Frontend syntax check
cd frontend
npx eslint src/
```

---

## Common Patterns

### Date Filtering
```javascript
let whereClause = '';
const params = [];

if (start_date) {
  whereClause += ' date >= ?';
  params.push(start_date);
}
if (end_date) {
  whereClause += (whereClause ? ' AND' : '') + ' date <= ?';
  params.push(end_date);
}

const whereStr = whereClause ? `WHERE ${whereClause}` : '';
const data = db.prepare(`SELECT * FROM table ${whereStr}`).all(...params);
```

### Auto-calculation in Controller
```javascript
const create = (data) => {
  const collected = data.eggs_collected || 0;
  const sold = Math.min(data.eggs_sold || 0, collected); // Cap at collected
  const broken = Math.min(data.broken_eggs || 0, collected); // Cap at collected
  
  const stmt = db.prepare('INSERT INTO table (...) VALUES (...)');
  stmt.run(collected, sold, broken, ...);
};
```

### Response Formatting
```javascript
return {
  success: true,
  data: result,
  meta: { total: count }
};
```
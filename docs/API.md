# API Documentation

## Base URL
```
http://localhost:5000/api
```

## Authentication

All protected endpoints require a JWT token in the Authorization header:
```
Authorization: Bearer <token>
```

## Endpoints

---

### Authentication

#### POST /auth/register
Register a new user.

**Request Body:**
```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "password123"
}
```

**Response:**
```json
{
  "success": true,
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "id": 1,
    "name": "John Doe",
    "email": "john@example.com"
  }
}
```

#### POST /auth/login
Login with existing credentials.

**Request Body:**
```json
{
  "email": "admin@poultry.com",
  "password": "admin123"
}
```

**Response:**
```json
{
  "success": true,
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "id": 1,
    "name": "Admin",
    "email": "admin@poultry.com"
  }
}
```

---

### Birds

#### GET /birds
Get all bird records (supports date filtering).

**Query Parameters:**
| Parameter | Type | Description |
|-----------|------|-------------|
| start_date | string | Start date (YYYY-MM-DD) |
| end_date | string | End date (YYYY-MM-DD) |

**Response:**
```json
[
  {
    "id": 1,
    "record_date": "2024-01-15",
    "total_birds": 500,
    "birds_added": 50,
    "birds_dead": 5,
    "birds_sick": 3,
    "notes": "Sample note"
  }
]
```

#### POST /birds
Create a new bird record.

**Request Body:**
```json
{
  "record_date": "2024-01-15",
  "total_birds": 500,
  "birds_added": 50,
  "birds_dead": 5,
  "birds_sick": 3,
  "notes": "Optional note"
}
```

#### GET /birds/summary/current
Get current bird summary.

---

### Feed

#### GET /feed
Get all feed records.

**Query Parameters:**
| Parameter | Type | Description |
|-----------|------|-------------|
| start_date | string | Start date |
| end_date | string | End date |

#### POST /feed
Add feed purchase.

**Request Body:**
```json
{
  "feed_type": "Layer Feed",
  "quantity_kg": 100,
  "cost": 45.50,
  "feed_date": "2024-01-15",
  "supplier": "Feed Supplier Co",
  "notes": "Optional note"
}
```

#### GET /feed/summary/totals
Get feed expense totals.

---

### Treatments

#### GET /treatments
Get all treatment records.

#### POST /treatments
Add treatment record.

**Request Body:**
```json
{
  "name": "Antibiotics",
  "cost": 25.00,
  "treatment_date": "2024-01-15",
  "notes": "For respiratory infection"
}
```

#### GET /treatments/summary/totals
Get treatment totals.

---

### Husks

#### GET /husks
Get all husk records.

#### POST /husks
Add husk purchase.

**Request Body:**
```json
{
  "quantity": 50,
  "cost": 15.00,
  "husks_date": "2024-01-15",
  "notes": "Wood shavings"
}
```

#### GET /husks/summary/totals
Get husk totals.

---

### Other Expenses

#### GET /expenses
Get all expense records.

#### POST /expenses
Add expense record.

**Request Body:**
```json
{
  "expense_type": "electricity",
  "description": "Monthly electric bill",
  "amount": 120.00,
  "expense_date": "2024-01-15"
}
```

**Valid expense_type values:** `electricity`, `salary`, `loss`, `maintenance`, `transport`, `other`

#### GET /expenses/summary/totals
Get expense totals.

---

### Eggs

#### GET /eggs
Get egg production records.

#### POST /eggs
Add egg production record.

**Request Body:**
```json
{
  "eggs_collected": 450,
  "eggs_sold": 400,
  "broken_eggs": 10,
  "trays_count": 15,
  "price_per_egg": 0.30,
  "production_date": "2024-01-15",
  "notes": "Good production"
}
```

**Note:** 
- `eggs_sold` cannot exceed `eggs_collected`
- `broken_eggs` cannot exceed `eggs_collected`
- Either `eggs_collected` or `trays_count` can be entered - the other auto-calculates (30 eggs = 1 tray)

#### GET /eggs/summary/totals
Get egg production totals.

---

### Bird Sales

#### GET /bird-sales
Get bird sales records.

#### POST /bird-sales
Record bird sale.

**Request Body:**
```json
{
  "number_sold": 50,
  "price_per_bird": 5.00,
  "sale_date": "2024-01-15",
  "buyer_name": "Local Market",
  "notes": "Bulk sale"
}
```

#### GET /bird-sales/summary/totals
Get sales totals.

---

### Analytics

#### GET /analytics
Get comprehensive analytics data.

**Query Parameters:**
| Parameter | Type | Description |
|-----------|------|-------------|
| start_date | string | Start date |
| end_date | string | End date |

**Response:**
```json
{
  "period": { "start_date": "all", "end_date": "all" },
  "bird_statistics": {
    "total_birds_tracked": 1500,
    "total_added": 200,
    "total_dead": 50,
    "total_sick": 20,
    "current_birds": 550,
    "current_sick": 3
  },
  "egg_statistics": {
    "total_collected": 4500,
    "total_sold": 4000,
    "total_broken": 50,
    "total_trays": 150,
    "usable_eggs": 4450,
    "broken_egg_loss": 50
  },
  "expense_statistics": {
    "feed_cost": 500,
    "husk_cost": 100,
    "treatment_cost": 75,
    "other_expense_cost": 200,
    "total_expenses": 875
  },
  "computed_metrics": {
    "mortality_rate": 3.33,
    "productivity_rate": 80.9,
    "sick_bird_percentage": 1.33
  },
  "efficiency_metrics": {
    "eggs_per_bird": 8.09,
    "feed_per_bird_kg": 2.5,
    "feed_egg_ratio": 0.31
  }
}
```

#### GET /analytics/mortality
Get mortality statistics.

#### GET /analytics/productivity
Get productivity metrics.

#### GET /analytics/sick-birds
Get sick bird data.

---

### Financial

#### GET /financial
Get financial summary.

**Query Parameters:**
| Parameter | Type | Description |
|-----------|------|-------------|
| start_date | string | Start date |
| end_date | string | End date |

**Response:**
```json
{
  "revenue": {
    "eggs": 1200,
    "bird_sales": 250,
    "total": 1450
  },
  "expenses": {
    "feed": { "total": 500, "by_type": [...] },
    "treatments": { "total": 75 },
    "husks": { "total": 100 },
    "other": { "total": 200 },
    "total": 875
  },
  "summary": {
    "total_revenue": 1450,
    "total_expenses": 875,
    "profit": 575,
    "profit_margin": 39.66,
    "status": "profit"
  }
}
```

#### GET /financial/revenue
Get revenue breakdown.

#### GET /financial/expenses
Get expense breakdown.

#### GET /financial/profit-loss
Get profit/loss data.

---

### Recommendations

#### GET /recommendations
Get AI-powered recommendations.

**Response:**
```json
[
  {
    "category": "quality",
    "priority": "high",
    "severity": "HIGH",
    "title": "High Broken Egg Rate",
    "insight": "8% of collected eggs are broken.",
    "suggestion": "Review handling and storage practices.",
    "action": "Check nesting boxes and collection methods."
  }
]
```

#### GET /recommendations/text
Get recommendations as plain text.

---

### Alerts

#### GET /alerts
Get active alerts.

---

### Health Check

#### GET /health
Check API health status.

**Response:**
```json
{
  "status": "ok",
  "message": "Poultry Farm API is running"
}
```

---

## Error Responses

All errors follow this format:

```json
{
  "success": false,
  "message": "Error description",
  "details": ["Validation error 1", "Validation error 2"]
}
```

### Common Status Codes
- `200` - Success
- `201` - Created
- `400` - Bad Request (validation error)
- `401` - Unauthorized (invalid/missing token)
- `404` - Not Found
- `500` - Server Error
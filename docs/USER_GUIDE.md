# User Guide

## Table of Contents
1. [Getting Started](#getting-started)
2. [Dashboard](#dashboard)
3. [Input Forms](#input-forms)
4. [Reports](#reports)
5. [Tips & Tricks](#tips--tricks)

---

## Getting Started

### Login
1. Open the application in your browser
2. Enter your credentials:
   - Email: `admin@poultry.com`
   - Password: `admin123`
3. Click "Login"

### Navigation
Use the sidebar menu to navigate between:
- **Dashboard** - Overview of your farm
- **Input Forms** - Enter data
- **Reports** - View analytics
- **Recommendations** - AI insights

---

## Dashboard

The dashboard provides a quick overview of your poultry farm:

### Key Metrics
- **Total Birds**: Current flock size
- **Eggs Collected**: Total eggs with breakdown (sold, broken, trays)
- **Productivity**: Eggs per bird percentage
- **Mortality Rate**: Percentage of birds that died
- **Revenue**: Income from eggs and bird sales
- **Expenses**: Total costs (feed, treatments, husks, other)
- **Net Profit/Loss**: Revenue minus expenses

### Husks Summary
- Shows total husk quantity and cost

### How to Read
- Green highlights indicate profit
- Red highlights indicate loss
- Warning values appear in orange (mortality >5%, sick birds >5%)

---

## Input Forms

### Recording Bird Data
1. Click **Birds** tab
2. Fill in:
   - **Record Date**: Date of record
   - **Total Birds**: Current flock size
   - **Birds Added**: New birds purchased/added
   - **Birds Dead**: Mortality count
   - **Birds Sick**: Sick birds count
   - **Notes**: Any additional info
3. Click **Save Bird Record**

### Recording Feed
1. Click **Feed** tab
2. Fill in:
   - **Feed Type**: Select type (Starter, Grower, Layer, Broiler, Mixed Grain)
   - **Quantity (kg)**: Weight purchased
   - **Cost ($)**: Total cost
   - **Purchase Date**: Date of purchase
   - **Supplier**: Optional supplier name
3. Click **Save Feed Record**

### Recording Treatments
1. Click **Treatment** tab
2. Fill in:
   - **Treatment Name**: Medicine/treatment name
   - **Cost ($)**: Cost of treatment
   - **Date**: Date administered
   - **Notes**: Additional details
3. Click **Save Treatment**

### Recording Husks (Bedding)
1. Click **Husks** tab
2. Fill in:
   - **Quantity (kg)**: Amount purchased
   - **Cost ($)**: Total cost
   - **Date**: Purchase date
   - **Notes**: Optional
3. Click **Save Husk Record**

### Recording Other Expenses
1. Click **Other Expense** tab
2. Fill in:
   - **Expense Type**: Select type (Electricity, Salary, Loss, Maintenance, Transport, Other)
   - **Amount ($)**: Expense amount
   - **Date**: Date of expense
   - **Description**: What the expense was for
3. Click **Save Expense**

### Recording Egg Production ⭐
1. Click **Eggs** tab
2. Fill in (either eggs OR trays):
   - **Eggs Collected**: Total eggs collected
   - OR
   - **Trays Count**: Number of trays (auto-calculates eggs: 30 eggs per tray)
   - **Eggs Sold**: Number sold
   - **Broken Eggs**: Damaged/broken eggs
   - **Price per Egg ($)**: Selling price
   - **Production Date**: Date
   - **Notes**: Optional

**Tip**: Enter either eggs or trays - the other will auto-calculate!

3. Click **Save Egg Production**

### Recording Bird Sales
1. Click **Sales** tab
2. Fill in:
   - **Number Sold**: Birds sold
   - **Price per Bird ($)**: Selling price
   - **Sale Date**: Date of sale
   - **Buyer Name**: Optional buyer info
   - **Notes**: Optional
3. Click **Save Bird Sale**

---

## Reports

### Overview Tab
Shows key metrics:
- Mortality Rate (with alert if >5%)
- Productivity Rate
- Sick Bird Percentage
- Net Profit/Loss

Efficiency metrics:
- Eggs per Bird
- Feed per Bird (kg)
- Feed-Egg Ratio
- Total Eggs Collected

### Financial Tab
- **Revenue Breakdown**: Eggs vs Bird Sales
- **Expense Breakdown**: Feed, Treatments, Husks, Other
- **Net Financial Position**: Shows profit/loss with margin

### Husks Tab
View all husk records in a table with:
- Date, Quantity, Cost, Notes
- Summary cards showing totals

### Other Expenses Tab
View all expense records with:
- Date, Type, Description, Amount
- Summary of total and records

### Production Tab
Egg production chart showing:
- Visual bar chart of daily production
- Table with all records:
  - Date, Collected, Sold, Broken, Trays, Price, Revenue

### Bird Records Tab
Mortality chart and table showing:
- Date, Total, Added, Dead, Sick, Notes

---

## Tips & Tricks

### Auto-Calculate Eggs/Tray
When entering egg production, you can enter either:
- Number of eggs → trays auto-calculates (÷30)
- Number of trays → eggs auto-calculates (×30)

### Validations
The system enforces:
- Eggs sold cannot exceed eggs collected
- Broken eggs cannot exceed eggs collected

### Date Filtering
In Reports, you can filter by date range to see specific time periods.

### Expense Categories
Use consistent expense types for accurate reporting:
- `electricity` - Electric bills
- `salary` - Staff wages  
- `loss` - Financial losses
- `maintenance` - Repairs
- `transport` - Transportation
- `other` - Miscellaneous

### Data Entry Tips
1. Enter data daily for accurate tracking
2. Use notes to record important events
3. Review the dashboard regularly to spot issues
4. Check Recommendations for AI-powered insights

### Understanding Profit/Loss
- **Profit**: Revenue > Expenses
- **Loss**: Expenses > Revenue
- **Break Even**: Revenue = Expenses

### Key Thresholds
- Mortality rate >5%: Warning
- Broken eggs >5%: Quality alert
- Productivity <0.8 eggs/bird: Production alert

---

## Troubleshooting

### Can't login?
- Check credentials: admin@poultry.com / admin123
- Ensure backend is running on port 5000

### Data not saving?
- Check all required fields are filled
- Verify date formats are correct (YYYY-MM-DD)

### Charts not showing?
- Ensure data has been entered first
- Check date filters if no data appears

### API errors?
- Ensure backend server is running
- Check console for error details
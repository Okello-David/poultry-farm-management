const metrics = require('../domain/metrics');
const repos = require('../repositories');

// Money, from two grouped queries.
//
// This replaces a controller that summed across four cost tables and two revenue
// tables, maintained hand-written EXPENSE_SOURCES / REVENUE_SOURCES arrays to
// remember which was which, and applied one table's date column to another —
// which failed silently and reported zero, inflating profit.

const acquisitionCost = (filters) => {
  const batches = repos.batches.getAll({ farm_id: filters.farm_id });
  const relevant = filters.batch_id
    ? batches.filter(b => String(b.id) === String(filters.batch_id))
    : batches;
  return relevant.reduce((sum, b) => sum + (b.acquisition_cost || 0), 0);
};

function getSummary(filters) {
  const byKind = repos.costs.totalsByKind(filters);
  const byCategory = repos.costs.totalsByCategory(filters);
  const byItem = repos.sales.totalsByItem(filters);

  const operatingCost = byKind.reduce((sum, row) => sum + row.amount, 0);
  const acquisition = acquisitionCost(filters);
  const totalCost = operatingCost + acquisition;

  const totalRevenue = byItem.reduce((sum, row) => sum + row.revenue, 0);
  const received = byItem.reduce((sum, row) => sum + row.paid, 0);

  const profit = metrics.profit(totalRevenue, totalCost);

  return {
    period: {
      start_date: filters.start_date || 'all',
      end_date: filters.end_date || 'all'
    },
    batch_id: filters.batch_id ? Number(filters.batch_id) : null,
    revenue: {
      by_item: byItem.map(row => ({
        item_type: row.item_type,
        revenue: row.revenue,
        quantity: row.quantity,
        records: row.records
      })),
      total: totalRevenue,
      received,
      // Credit sales were previously booked as collected cash, overstating the
      // farm's actual position.
      outstanding: totalRevenue - received
    },
    costs: {
      by_kind: byKind,
      by_category: byCategory,
      operating: operatingCost,
      acquisition,
      total: totalCost
    },
    summary: {
      total_revenue: totalRevenue,
      total_cost: totalCost,
      profit,
      profit_margin: metrics.profitMargin(totalRevenue, totalCost),
      status: profit > 0 ? 'profit' : profit < 0 ? 'loss' : 'break_even'
    }
  };
}

module.exports = { getSummary };

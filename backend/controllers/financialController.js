const db = require('../models/database');

const getFinancialSummary = (filters) => {
  const { start_date, end_date } = filters || {};

  let feedWhere = '';
  let treatmentWhere = '';
  let huskWhere = '';
  let expenseWhere = '';
  const feedParams = [];
  const treatmentParams = [];
  const huskParams = [];
  const expenseParams = [];

  if (start_date) {
    feedWhere = ' feed_date >= ?';
    treatmentWhere = ' treatment_date >= ?';
    huskWhere = ' husks_date >= ?';
    expenseWhere = ' expense_date >= ?';
    feedParams.push(start_date);
    treatmentParams.push(start_date);
    huskParams.push(start_date);
    expenseParams.push(start_date);
  }
  if (end_date) {
    feedWhere += (feedWhere ? ' AND' : '') + ' feed_date <= ?';
    treatmentWhere += (treatmentWhere ? ' AND' : '') + ' treatment_date <= ?';
    huskWhere += (huskWhere ? ' AND' : '') + ' husks_date <= ?';
    expenseWhere += (expenseWhere ? ' AND' : '') + ' expense_date <= ?';
    feedParams.push(end_date);
    treatmentParams.push(end_date);
    huskParams.push(end_date);
    expenseParams.push(end_date);
  }

  const feedWhereStr = feedWhere ? `WHERE ${feedWhere}` : '';
  const treatmentWhereStr = treatmentWhere ? `WHERE ${treatmentWhere}` : '';
  const huskWhereStr = huskWhere ? `WHERE ${huskWhere}` : '';
  const expenseWhereStr = expenseWhere ? `WHERE ${expenseWhere}` : '';

  const feedTotal = db.prepare(`
    SELECT COALESCE(SUM(cost), 0) as total FROM feed ${feedWhereStr}
  `).get(...feedParams);

  const treatmentTotal = db.prepare(`
    SELECT COALESCE(SUM(cost), 0) as total FROM treatments ${treatmentWhereStr}
  `).get(...treatmentParams);

  const huskTotal = db.prepare(`
    SELECT COALESCE(SUM(cost), 0) as total FROM husks ${huskWhereStr}
  `).get(...huskParams);

  const expenseTotal = db.prepare(`
    SELECT COALESCE(SUM(amount), 0) as total FROM expenses ${expenseWhereStr}
  `).get(...expenseParams);

  const eggRevenue = db.prepare(`
    SELECT COALESCE(SUM(total_revenue), 0) as total FROM egg_production
    ${start_date || end_date ? 'WHERE 1=1' + (start_date ? ' AND production_date >= ?' : '') + (end_date ? ' AND production_date <= ?' : '') : ''}
  `).get(...(start_date || end_date ? [start_date, end_date] : []));

  const birdRevenue = db.prepare(`
    SELECT COALESCE(SUM(total_revenue), 0) as total FROM bird_sales
    ${start_date || end_date ? 'WHERE 1=1' + (start_date ? ' AND sale_date >= ?' : '') + (end_date ? ' AND sale_date <= ?' : '') : ''}
  `).get(...(start_date || end_date ? [start_date, end_date] : []));

  const feedByType = db.prepare(`
    SELECT feed_type, SUM(cost) as cost, SUM(quantity_kg) as quantity_kg
    FROM feed ${feedWhereStr}
    GROUP BY feed_type
  `).all(...feedParams);

  const treatmentByName = db.prepare(`
    SELECT name, SUM(cost) as cost, COUNT(*) as times_administered
    FROM treatments ${treatmentWhereStr}
    GROUP BY name
  `).all(...treatmentParams);

  const expenseByType = db.prepare(`
    SELECT expense_type, SUM(amount) as amount, COUNT(*) as count
    FROM expenses ${expenseWhereStr}
    GROUP BY expense_type
  `).all(...expenseParams);

  const totalRevenue = (eggRevenue?.total || 0) + (birdRevenue?.total || 0);
  const totalExpenses = (feedTotal?.total || 0) + (treatmentTotal?.total || 0) + (huskTotal?.total || 0) + (expenseTotal?.total || 0);
  const profitLoss = totalRevenue - totalExpenses;

  return {
    revenue: {
      eggs: eggRevenue?.total || 0,
      bird_sales: birdRevenue?.total || 0,
      total: totalRevenue
    },
    expenses: {
      feed: {
        total: feedTotal?.total || 0,
        by_type: feedByType
      },
      treatments: {
        total: treatmentTotal?.total || 0,
        by_treatment: treatmentByName
      },
      husks: {
        total: huskTotal?.total || 0
      },
      other: {
        total: expenseTotal?.total || 0,
        by_type: expenseByType
      },
      total: totalExpenses
    },
    summary: {
      total_revenue: totalRevenue,
      total_expenses: totalExpenses,
      profit: profitLoss,
      profit_margin: totalRevenue > 0 ? ((profitLoss / totalRevenue) * 100).toFixed(2) : 0,
      status: profitLoss > 0 ? 'profit' : profitLoss < 0 ? 'loss' : 'break_even'
    }
  };
};

const getRevenue = (filters) => {
  const { start_date, end_date } = filters || {};
  const params = [];
  let whereClause = '';

  if (start_date) {
    whereClause = 'production_date >= ?';
    params.push(start_date);
  }
  if (end_date) {
    whereClause += (whereClause ? ' AND' : '') + ' production_date <= ?';
    params.push(end_date);
  }
  const whereStr = whereClause ? `WHERE ${whereClause}` : '';

  const eggRevenue = db.prepare(`
    SELECT COALESCE(SUM(total_revenue), 0) as total, 
           COALESCE(SUM(sold), 0) as eggs_sold
    FROM egg_production ${whereStr}
  `).get(...params);

  const birdRevenue = db.prepare(`
    SELECT COALESCE(SUM(total_revenue), 0) as total,
           COALESCE(SUM(number_sold), 0) as birds_sold
    FROM bird_sales ${whereStr}
  `).get(...(start_date || end_date ? params : []));

  const totalRevenue = (eggRevenue?.total || 0) + (birdRevenue?.total || 0);

  return {
    eggs: {
      revenue: eggRevenue?.total || 0,
      quantity_sold: eggRevenue?.eggs_sold || 0
    },
    bird_sales: {
      revenue: birdRevenue?.total || 0,
      quantity_sold: birdRevenue?.birds_sold || 0
    },
    total_revenue: totalRevenue
  };
};

const getExpenses = (filters) => {
  const { start_date, end_date } = filters || {};
  const feedParams = [];
  const treatmentParams = [];
  const huskParams = [];
  const expenseParams = [];
  let feedWhere = '';
  let treatmentWhere = '';
  let huskWhere = '';
  let expenseWhere = '';

  if (start_date) {
    feedWhere = 'feed_date >= ?';
    treatmentWhere = 'treatment_date >= ?';
    huskWhere = 'husks_date >= ?';
    expenseWhere = 'expense_date >= ?';
    feedParams.push(start_date);
    treatmentParams.push(start_date);
    huskParams.push(start_date);
    expenseParams.push(start_date);
  }
  if (end_date) {
    feedWhere += (feedWhere ? ' AND' : '') + ' feed_date <= ?';
    treatmentWhere += (treatmentWhere ? ' AND' : '') + ' treatment_date <= ?';
    huskWhere += (huskWhere ? ' AND' : '') + ' husks_date <= ?';
    expenseWhere += (expenseWhere ? ' AND' : '') + ' expense_date <= ?';
    feedParams.push(end_date);
    treatmentParams.push(end_date);
    huskParams.push(end_date);
    expenseParams.push(end_date);
  }

  const feedWhereStr = feedWhere ? `WHERE ${feedWhere}` : '';
  const treatmentWhereStr = treatmentWhere ? `WHERE ${treatmentWhere}` : '';
  const huskWhereStr = huskWhere ? `WHERE ${huskWhere}` : '';
  const expenseWhereStr = expenseWhere ? `WHERE ${expenseWhere}` : '';

  const feedExpenses = db.prepare(`
    SELECT COALESCE(SUM(cost), 0) as total, 
           COALESCE(SUM(quantity_kg), 0) as quantity_kg,
           COUNT(*) as records
    FROM feed ${feedWhereStr}
  `).get(...feedParams);

  const treatmentExpenses = db.prepare(`
    SELECT COALESCE(SUM(cost), 0) as total, COUNT(*) as records
    FROM treatments ${treatmentWhereStr}
  `).get(...treatmentParams);

  const huskExpenses = db.prepare(`
    SELECT COALESCE(SUM(cost), 0) as total,
           COALESCE(SUM(quantity), 0) as quantity,
           COUNT(*) as records
    FROM husks ${huskWhereStr}
  `).get(...huskParams);

  const otherExpenses = db.prepare(`
    SELECT COALESCE(SUM(amount), 0) as total,
           COUNT(*) as records
    FROM expenses ${expenseWhereStr}
  `).get(...expenseParams);

  const totalExpenses = (feedExpenses?.total || 0) + (treatmentExpenses?.total || 0) + (huskExpenses?.total || 0) + (otherExpenses?.total || 0);

  return {
    feed: {
      total: feedExpenses?.total || 0,
      quantity_kg: feedExpenses?.quantity_kg || 0,
      records: feedExpenses?.records || 0
    },
    treatments: {
      total: treatmentExpenses?.total || 0,
      records: treatmentExpenses?.records || 0
    },
    husks: {
      total: huskExpenses?.total || 0,
      quantity: huskExpenses?.quantity || 0,
      records: huskExpenses?.records || 0
    },
    other: {
      total: otherExpenses?.total || 0,
      records: otherExpenses?.records || 0
    },
    total_expenses: totalExpenses
  };
};

const getProfitLoss = (filters) => {
  const { start_date, end_date } = filters || {};
  const expenseParams = [];
  const revenueParams = [];
  let expenseWhere = '';
  let revenueWhere = '';

  if (start_date) {
    expenseWhere = 'feed_date >= ?';
    revenueWhere = 'production_date >= ?';
    expenseParams.push(start_date);
    revenueParams.push(start_date);
  }
  if (end_date) {
    expenseWhere += (expenseWhere ? ' AND' : '') + ' feed_date <= ?';
    revenueWhere += (revenueWhere ? ' AND' : '') + ' production_date <= ?';
    expenseParams.push(end_date);
    revenueParams.push(end_date);
  }

  const expenseWhereStr = expenseWhere ? `WHERE ${expenseWhere}` : '';
  const revenueWhereStr = revenueWhere ? `WHERE ${revenueWhere}` : '';

  const feedTotal = db.prepare(`SELECT COALESCE(SUM(cost), 0) as total FROM feed ${expenseWhereStr}`).get(...expenseParams);
  const treatmentTotal = db.prepare(`SELECT COALESCE(SUM(cost), 0) as total FROM treatments ${expenseWhereStr}`).get(...expenseParams);
  const huskTotal = db.prepare(`SELECT COALESCE(SUM(cost), 0) as total FROM husks ${expenseWhereStr}`).get(...expenseParams);
  const otherTotal = db.prepare(`SELECT COALESCE(SUM(amount), 0) as total FROM expenses ${expenseWhereStr}`).get(...expenseParams);
  const eggRevenue = db.prepare(`SELECT COALESCE(SUM(total_revenue), 0) as total FROM egg_production ${revenueWhereStr}`).get(...revenueParams);
  const birdRevenue = db.prepare(`SELECT COALESCE(SUM(total_revenue), 0) as total FROM bird_sales ${revenueWhereStr}`).get(...revenueParams);

  const totalRevenue = (eggRevenue?.total || 0) + (birdRevenue?.total || 0);
  const totalExpenses = (feedTotal?.total || 0) + (treatmentTotal?.total || 0) + (huskTotal?.total || 0) + (otherTotal?.total || 0);
  const profitLoss = totalRevenue - totalExpenses;

  return {
    total_revenue: totalRevenue,
    total_expenses: totalExpenses,
    profit_loss: profitLoss,
    profit_margin: totalRevenue > 0 ? ((profitLoss / totalRevenue) * 100).toFixed(2) : 0,
    status: profitLoss > 0 ? 'profit' : profitLoss < 0 ? 'loss' : 'break_even',
    breakdown: {
      revenue: {
        eggs: eggRevenue?.total || 0,
        bird_sales: birdRevenue?.total || 0
      },
      expenses: {
        feed: feedTotal?.total || 0,
        treatments: treatmentTotal?.total || 0,
        husks: huskTotal?.total || 0,
        other: otherTotal?.total || 0
      }
    }
  };
};

module.exports = {
  getFinancialSummary,
  getRevenue,
  getExpenses,
  getProfitLoss
};

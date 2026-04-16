const db = require('../models/database');

const calculateMortalityRate = (totalDead, totalBirds) => {
  if (totalBirds <= 0) return 0;
  return parseFloat(((totalDead / totalBirds) * 100).toFixed(2));
};

const calculateProductivityRate = (totalEggs, totalBirds) => {
  if (totalBirds <= 0) return 0;
  return parseFloat(((totalEggs / totalBirds) * 100).toFixed(2));
};

const calculateSickPercentage = (totalSick, totalBirds) => {
  if (totalBirds <= 0) return 0;
  return parseFloat(((totalSick / totalBirds) * 100).toFixed(2));
};

const calculateEggsPerBird = (totalEggs, totalBirds) => {
  if (totalBirds <= 0) return 0;
  return parseFloat((totalEggs / totalBirds).toFixed(2));
};

const calculateFeedPerBird = (totalFeed, totalBirds) => {
  if (totalBirds <= 0) return 0;
  return parseFloat((totalFeed / totalBirds).toFixed(2));
};

const calculateFeedEggRatio = (totalFeed, totalEggs) => {
  if (totalEggs <= 0) return 0;
  return parseFloat((totalFeed / totalEggs).toFixed(3));
};

const calculateProfit = (revenue, expenses) => revenue - expenses;

const calculateProfitMargin = (profit, revenue) => {
  if (revenue <= 0) return 0;
  return parseFloat(((profit / revenue) * 100).toFixed(2));
};

const buildDateConditions = (field, start_date, end_date) => {
  const conditions = [];
  if (start_date) conditions.push(`${field} >= "${start_date}"`);
  if (end_date) conditions.push(`${field} <= "${end_date}"`);
  return conditions.length > 0 ? 'WHERE ' + conditions.join(' AND ') : '';
};

const buildBatchConditions = (batch_id) => {
  if (!batch_id) return '';
  return `WHERE batch_id = ${batch_id}`;
};

const buildCombinedConditions = (batch_id, start_date, end_date, dateField) => {
  const conditions = [];
  if (batch_id) conditions.push(`batch_id = ${batch_id}`);
  if (start_date) conditions.push(`${dateField} >= "${start_date}"`);
  if (end_date) conditions.push(`${dateField} <= "${end_date}"`);
  return conditions.length > 0 ? 'WHERE ' + conditions.join(' AND ') : '';
};

const getAnalyticsData = (filters) => {
  const { start_date, end_date, batch_id } = filters || {};
  
  const birdsWhereStr = buildCombinedConditions(batch_id, start_date, end_date, 'record_date');
  const eggsWhereStr = buildCombinedConditions(batch_id, start_date, end_date, 'production_date');
  const feedWhereStr = buildCombinedConditions(batch_id, start_date, end_date, 'feed_date');
  const huskWhereStr = buildCombinedConditions(batch_id, start_date, end_date, 'husks_date');
  const treatmentWhereStr = buildCombinedConditions(batch_id, start_date, end_date, 'treatment_date');
  const expenseWhereStr = buildCombinedConditions(batch_id, start_date, end_date, 'expense_date');
  const salesWhereStr = buildCombinedConditions(batch_id, start_date, end_date, 'sale_date');
  
  const totalBirds = db.prepare(
    `SELECT COALESCE(SUM(total_birds), 0) as total, COALESCE(SUM(birds_added), 0) as added, COALESCE(SUM(birds_dead), 0) as dead, COALESCE(SUM(birds_sick), 0) as sick, COUNT(*) as records FROM birds ${birdsWhereStr}`
  ).get();
  
  const latestBird = db.prepare(
    `SELECT total_birds, birds_sick FROM birds ${birdsWhereStr} ORDER BY record_date DESC LIMIT 1`
  ).get() || { total_birds: 0, birds_sick: 0 };
  
  const totalEggs = db.prepare(
    `SELECT COALESCE(SUM(eggs_collected), 0) as total_collected, COALESCE(SUM(eggs_sold), 0) as total_sold, COALESCE(SUM(broken_eggs), 0) as total_broken, COUNT(*) as records FROM egg_production ${eggsWhereStr}`
  ).get();
  totalEggs.total_trays = Math.floor((totalEggs.total_collected || 0) / 30);
  totalEggs.extra_eggs = (totalEggs.total_collected || 0) % 30;
  
  const feedStats = db.prepare(
    `SELECT COALESCE(SUM(quantity_kg), 0) as total_feed, COALESCE(SUM(cost), 0) as total_cost FROM feed ${feedWhereStr}`
  ).get();

  const huskStats = db.prepare(
    `SELECT COALESCE(SUM(cost), 0) as total_cost FROM husks ${huskWhereStr}`
  ).get();

  const treatmentStats = db.prepare(
    `SELECT COALESCE(SUM(cost), 0) as total_cost FROM treatments ${treatmentWhereStr}`
  ).get();

  const otherExpenseStats = db.prepare(
    `SELECT COALESCE(SUM(amount), 0) as total_cost FROM expenses ${expenseWhereStr}`
  ).get();

  const salesStats = db.prepare(
    `SELECT COALESCE(SUM(total_revenue), 0) as total_revenue, COALESCE(SUM(number_sold), 0) as total_sold FROM bird_sales ${salesWhereStr}`
  ).get();

  const totalExpenses = (feedStats.total_cost || 0) + (huskStats.total_cost || 0) + (treatmentStats.total_cost || 0) + (otherExpenseStats.total_cost || 0);
  const totalRevenue = (totalEggs.total_sold * (totalEggs.total_collected > 0 ? totalEggs.total_revenue / totalEggs.total_sold : 0)) + (salesStats.total_revenue || 0);

  const usableEggs = (totalEggs.total_collected || 0) - (totalEggs.total_broken || 0);
  const brokenEggLoss = (totalEggs.total_broken || 0);

  return { totalBirds, latestBird, totalEggs, feedStats, huskStats, treatmentStats, otherExpenseStats, salesStats, totalExpenses, usableEggs, brokenEggLoss, totalRevenue };
};

const getMortalityData = (filters) => {
  const { start_date, end_date } = filters || {};
  const whereStr = buildDateConditions('record_date', start_date, end_date);
  
  return db.prepare(
    `SELECT COALESCE(SUM(birds_dead), 0) as total_dead, COALESCE(SUM(birds_added), 0) as total_added, COALESCE(SUM(total_birds), 0) as total_birds FROM birds ${whereStr}`
  ).get();
};

const getProductivityData = (filters) => {
  const { start_date, end_date } = filters || {};
  const birdsWhereStr = buildDateConditions('record_date', start_date, end_date);
  const eggsWhereStr = buildDateConditions('production_date', start_date, end_date);
  
  const birds = db.prepare(
    `SELECT COALESCE(MAX(total_birds), 0) as total_birds FROM birds ${birdsWhereStr}`
  ).get();
  
  const eggs = db.prepare(
    `SELECT COALESCE(SUM(eggs_collected), 0) as total_collected FROM egg_production ${eggsWhereStr}`
  ).get();

  return { birds, eggs };
};

const getSickBirdsData = (filters) => {
  const { start_date, end_date } = filters || {};
  const whereStr = buildDateConditions('record_date', start_date, end_date);
  
  const stats = db.prepare(
    `SELECT COALESCE(SUM(birds_sick), 0) as total_sick, COALESCE(SUM(total_birds), 0) as total_birds FROM birds ${whereStr}`
  ).get();
  
  const latest = db.prepare(
    `SELECT birds_sick, total_birds FROM birds ${whereStr} ORDER BY record_date DESC LIMIT 1`
  ).get() || { birds_sick: 0, total_birds: 0 };

  return { stats, latest };
};

const getAnalytics = (filters) => {
  const { start_date, end_date, batch_id } = filters || {};
  const { totalBirds, latestBird, totalEggs, feedStats, huskStats, treatmentStats, otherExpenseStats, salesStats, totalExpenses, usableEggs, brokenEggLoss, totalRevenue } = getAnalyticsData(filters);

  const avgPricePerEgg = totalEggs.total_sold > 0 ? totalEggs.total_revenue / totalEggs.total_sold : 0;
  const eggRevenue = totalEggs.total_sold * avgPricePerEgg;
  const birdSalesRevenue = salesStats.total_revenue || 0;
  const totalRevenueGenerated = eggRevenue + birdSalesRevenue;

  const profit = calculateProfit(totalRevenueGenerated, totalExpenses);
  const profitMargin = calculateProfitMargin(profit, totalRevenueGenerated);

  const mortalityRate = calculateMortalityRate(totalBirds.dead, totalBirds.total);
  const productivityRate = calculateProductivityRate(usableEggs, totalBirds.total);
  const sickBirdPercentage = calculateSickPercentage(totalBirds.sick, totalBirds.total);
  const currentSickPercentage = calculateSickPercentage(latestBird.birds_sick, latestBird.total_birds);
  
  let dailyProduction = null;
  if (totalBirds.total > 0 && !start_date && !end_date) {
    dailyProduction = parseFloat((usableEggs / totalBirds.total).toFixed(2));
  }

  const eggsPerBird = calculateEggsPerBird(usableEggs, totalBirds.total);
  const feedPerBird = calculateFeedPerBird(feedStats.total_feed, totalBirds.total);
  const feedEggRatio = calculateFeedEggRatio(feedStats.total_feed, usableEggs);

  const result = {
    period: { start_date: start_date || 'all', end_date: end_date || 'all' },
    batch_id: batch_id || null,
    bird_statistics: {
      total_birds_tracked: totalBirds.total,
      total_added: totalBirds.added,
      total_dead: totalBirds.dead,
      total_sick: totalBirds.sick,
      current_birds: latestBird.total_birds,
      current_sick: latestBird.birds_sick,
      records_count: totalBirds.records
    },
    egg_statistics: {
      total_collected: totalEggs.total_collected,
      total_sold: totalEggs.total_sold,
      total_broken: totalEggs.total_broken,
      total_trays: totalEggs.total_trays,
      usable_eggs: usableEggs,
      unsold: usableEggs - totalEggs.total_sold,
      broken_egg_loss: brokenEggLoss,
      records_count: totalEggs.records
    },
    expense_statistics: {
      feed_cost: feedStats.total_cost || 0,
      husk_cost: huskStats.total_cost || 0,
      treatment_cost: treatmentStats.total_cost || 0,
      other_expense_cost: otherExpenseStats.total_cost || 0,
      total_expenses: totalExpenses
    },
    revenue_statistics: {
      egg_revenue: parseFloat(eggRevenue.toFixed(2)),
      bird_sales_revenue: birdSalesRevenue,
      total_revenue: parseFloat(totalRevenueGenerated.toFixed(2))
    },
    profit_analysis: {
      profit: parseFloat(profit.toFixed(2)),
      profit_margin: profitMargin,
      profit_margin_formatted: profitMargin + '%'
    },
    computed_metrics: {
      mortality_rate: mortalityRate,
      mortality_rate_formatted: mortalityRate + '%',
      productivity_rate: productivityRate,
      productivity_rate_formatted: productivityRate + '%',
      sick_bird_percentage: sickBirdPercentage,
      sick_bird_percentage_formatted: sickBirdPercentage + '%',
      current_sick_percentage: currentSickPercentage,
      current_sick_percentage_formatted: currentSickPercentage + '%'
    },
    efficiency_metrics: {
      eggs_per_bird: eggsPerBird,
      feed_per_bird_kg: feedPerBird,
      average_daily_production: dailyProduction,
      feed_egg_ratio: feedEggRatio
    }
  };

  return result;
};

const getMortality = (filters) => {
  const stats = getMortalityData(filters);
  const mortalityRate = calculateMortalityRate(stats.total_dead, stats.total_birds);

  return {
    total_dead: stats.total_dead,
    total_birds: stats.total_birds,
    mortality_rate: mortalityRate,
    mortality_rate_formatted: mortalityRate + '%'
  };
};

const getProductivity = (filters) => {
  const { totalEggs } = getAnalyticsData(filters);
  const birdsWhereStr = buildDateConditions('record_date', filters?.start_date, filters?.end_date);
  const birds = db.prepare(
    `SELECT COALESCE(MAX(total_birds), 0) as total_birds FROM birds ${birdsWhereStr}`
  ).get();

  const usableEggs = (totalEggs.total_collected || 0) - (totalEggs.total_broken || 0);
  const productivityRate = calculateProductivityRate(usableEggs, birds.total_birds);
  const eggsPerBird = calculateEggsPerBird(usableEggs, birds.total_birds);

  return {
    total_birds: birds.total_birds,
    total_eggs_collected: totalEggs.total_collected,
    total_eggs_usable: usableEggs,
    total_broken: totalEggs.total_broken,
    productivity_rate: productivityRate,
    productivity_rate_formatted: productivityRate + '%',
    eggs_per_bird: eggsPerBird
  };
};

const getSickBirds = (filters) => {
  const { stats, latest } = getSickBirdsData(filters);
  const sickPercentage = calculateSickPercentage(stats.total_sick, stats.total_birds);
  const currentPercentage = calculateSickPercentage(latest.birds_sick, latest.total_birds);

  return {
    total_sick: stats.total_sick,
    total_birds: stats.total_birds,
    sick_percentage: sickPercentage,
    sick_percentage_formatted: sickPercentage + '%',
    current_sick: latest.birds_sick,
    current_birds: latest.total_birds,
    current_sick_percentage: currentPercentage,
    current_sick_percentage_formatted: currentPercentage + '%'
  };
};

const getBatchAnalytics = (batch_id) => {
  const filters = { batch_id };
  const analytics = getAnalytics(filters);
  
  const batchInfo = db.prepare('SELECT * FROM batches WHERE id = ?').get(batch_id);
  
  return {
    batch_id,
    batch_name: batchInfo?.name || 'Unknown',
    ...analytics
  };
};

const getAllBatchesAnalytics = () => {
  const batches = db.prepare('SELECT id, name FROM batches ORDER BY created_at DESC').all();
  
  const batchAnalytics = batches.map(batch => {
    const filters = { batch_id: batch.id };
    const { totalBirds, totalEggs, feedStats, huskStats, treatmentStats, otherExpenseStats, salesStats, totalExpenses, usableEggs } = getAnalyticsData(filters);
    
    const avgPricePerEgg = totalEggs.total_sold > 0 ? totalEggs.total_revenue / totalEggs.total_sold : 0;
    const eggRevenue = totalEggs.total_sold * avgPricePerEgg;
    const birdSalesRevenue = salesStats.total_revenue || 0;
    const totalRevenueGenerated = eggRevenue + birdSalesRevenue;
    const profit = calculateProfit(totalRevenueGenerated, totalExpenses);
    const mortalityRate = calculateMortalityRate(totalBirds.dead, totalBirds.total);
    const eggsPerBird = calculateEggsPerBird(usableEggs, totalBirds.total);
    
    return {
      batch_id: batch.id,
      batch_name: batch.name,
      current_birds: totalBirds.total,
      total_dead: totalBirds.dead,
      total_eggs: usableEggs,
      total_revenue: parseFloat(totalRevenueGenerated.toFixed(2)),
      total_expenses: totalExpenses,
      profit: parseFloat(profit.toFixed(2)),
      mortality_rate: mortalityRate,
      eggs_per_bird: eggsPerBird
    };
  });
  
  const overallStats = batchAnalytics.reduce((acc, batch) => ({
    total_birds: acc.total_birds + batch.current_birds,
    total_dead: acc.total_dead + batch.total_dead,
    total_eggs: acc.total_eggs + batch.total_eggs,
    total_revenue: acc.total_revenue + batch.total_revenue,
    total_expenses: acc.total_expenses + batch.total_expenses,
    total_profit: acc.total_profit + batch.profit
  }), { total_birds: 0, total_dead: 0, total_eggs: 0, total_revenue: 0, total_expenses: 0, total_profit: 0 });
  
  const overallMortalityRate = overallStats.total_birds > 0 ? calculateMortalityRate(overallStats.total_dead, overallStats.total_birds) : 0;
  const overallEggsPerBird = overallStats.total_birds > 0 ? calculateEggsPerBird(overallStats.total_eggs, overallStats.total_birds) : 0;
  
  return {
    batches: batchAnalytics,
    overall: {
      total_batches: batches.length,
      total_birds: overallStats.total_birds,
      total_dead: overallStats.total_dead,
      total_eggs: overallStats.total_eggs,
      total_revenue: parseFloat(overallStats.total_revenue.toFixed(2)),
      total_expenses: overallStats.total_expenses,
      total_profit: parseFloat(overallStats.total_profit.toFixed(2)),
      mortality_rate: overallMortalityRate,
      eggs_per_bird: overallEggsPerBird
    }
  };
};

const getEggsTrend = (filters) => {
  const { batch_id, start_date, end_date } = filters || {};
  const whereConditions = [];
  const params = [];
  
  if (batch_id) {
    whereConditions.push('batch_id = ?');
    params.push(batch_id);
  }
  if (start_date) {
    whereConditions.push('production_date >= ?');
    params.push(start_date);
  }
  if (end_date) {
    whereConditions.push('production_date <= ?');
    params.push(end_date);
  }
  
  const whereClause = whereConditions.length > 0 ? 'WHERE ' + whereConditions.join(' AND ') : '';
  
  const data = db.prepare(
    `SELECT production_date as date, SUM(eggs_collected) as eggs_collected 
     FROM egg_production ${whereClause} 
     GROUP BY production_date 
     ORDER BY production_date ASC`
  ).all(...params);
  
  return data.map(row => ({
    date: row.date,
    eggs_collected: row.eggs_collected
  }));
};

const getExpensesTrend = (filters) => {
  const { batch_id, start_date, end_date } = filters || {};
  
  const buildParams = () => {
    const params = [];
    if (batch_id) params.push(batch_id);
    if (start_date) params.push(start_date);
    if (end_date) params.push(end_date);
    return params;
  };
  
  const buildConditions = (dateField) => {
    const conds = [];
    if (batch_id) conds.push('batch_id = ?');
    if (start_date) conds.push(`${dateField} >= ?`);
    if (end_date) conds.push(`${dateField} <= ?`);
    return conds.length > 0 ? 'WHERE ' + conds.join(' AND ') : '';
  };
  
  const feedData = db.prepare(
    `SELECT feed_date as date, SUM(cost) as amount FROM feed ${buildConditions('feed_date')} GROUP BY feed_date`
  ).all(...buildParams());
  
  const huskData = db.prepare(
    `SELECT husks_date as date, SUM(cost) as amount FROM husks ${buildConditions('husks_date')} GROUP BY husks_date`
  ).all(...buildParams());
  
  const treatmentData = db.prepare(
    `SELECT treatment_date as date, SUM(cost) as amount FROM treatments ${buildConditions('treatment_date')} GROUP BY treatment_date`
  ).all(...buildParams());
  
  const otherData = db.prepare(
    `SELECT expense_date as date, SUM(amount) as amount FROM expenses ${buildConditions('expense_date')} GROUP BY expense_date`
  ).all(...buildParams());
  
  const expenseMap = {};
  [feedData, huskData, treatmentData, otherData].forEach(arr => {
    arr.forEach(e => {
      if (!expenseMap[e.date]) expenseMap[e.date] = 0;
      expenseMap[e.date] += e.amount;
    });
  });
  
  return Object.entries(expenseMap)
    .map(([date, total]) => ({ date, total: parseFloat(total.toFixed(2)) }))
    .sort((a, b) => a.date.localeCompare(b.date));
};

const getProfitTrend = (filters) => {
  const { batch_id, start_date, end_date } = filters || {};
  
  const buildParams = () => {
    const params = [];
    if (batch_id) params.push(batch_id);
    if (start_date) params.push(start_date);
    if (end_date) params.push(end_date);
    return params;
  };
  
  const eggsTrend = getEggsTrend(filters);
  const expensesTrend = getExpensesTrend(filters);
  
  const buildConditions = (dateField) => {
    const conds = [];
    if (batch_id) conds.push('batch_id = ?');
    if (start_date) conds.push(`${dateField} >= ?`);
    if (end_date) conds.push(`${dateField} <= ?`);
    return conds.length > 0 ? 'WHERE ' + conds.join(' AND ') : '';
  };
  
  const eggSales = db.prepare(
    `SELECT sale_date as date, SUM(total_revenue) as revenue FROM egg_production ${buildConditions('sale_date')} GROUP BY sale_date`
  ).all(...buildParams());
  
  const birdSales = db.prepare(
    `SELECT sale_date as date, SUM(total_revenue) as revenue FROM bird_sales ${buildConditions('sale_date')} GROUP BY sale_date`
  ).all(...buildParams());
  
  const revenueMap = {};
  eggSales.forEach(e => {
    if (!revenueMap[e.date]) revenueMap[e.date] = 0;
    revenueMap[e.date] += e.revenue;
  });
  birdSales.forEach(e => {
    if (!revenueMap[e.date]) revenueMap[e.date] = 0;
    revenueMap[e.date] += e.revenue;
  });
  
  const expenseMap = {};
  expensesTrend.forEach(e => {
    expenseMap[e.date] = e.total;
  });
  
  const allDates = new Set([
    ...eggsTrend.map(e => e.date),
    ...expensesTrend.map(e => e.date),
    ...Object.keys(revenueMap)
  ]);
  
  return Array.from(allDates).sort().map(date => {
    const revenue = revenueMap[date] || 0;
    const expenses = expenseMap[date] || 0;
    const profit = revenue - expenses;
    return {
      date,
      revenue: parseFloat(revenue.toFixed(2)),
      expenses: parseFloat(expenses.toFixed(2)),
      profit: parseFloat(profit.toFixed(2))
    };
  });
};

module.exports = {
  calculateMortalityRate,
  calculateProductivityRate,
  calculateSickPercentage,
  calculateEggsPerBird,
  calculateFeedPerBird,
  calculateFeedEggRatio,
  calculateProfit,
  calculateProfitMargin,
  getAnalytics,
  getMortality,
  getProductivity,
  getSickBirds,
  getBatchAnalytics,
  getAllBatchesAnalytics,
  getEggsTrend,
  getExpensesTrend,
  getProfitTrend
};

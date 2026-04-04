const express = require('express');
const router = express.Router();
const db = require('../models/database');

router.get('/', (req, res) => {
  try {
    const { start_date, end_date } = req.query;

    let feedWhere = '';
    let vaxWhere = '';
    const feedParams = [];
    const vaxParams = [];

    if (start_date) {
      feedWhere = ' feed_date >= ?';
      vaxWhere = ' vaccination_date >= ?';
      feedParams.push(start_date);
      vaxParams.push(start_date);
    }
    if (end_date) {
      feedWhere += (feedWhere ? ' AND' : '') + ' feed_date <= ?';
      vaxWhere += (vaxWhere ? ' AND' : '') + ' vaccination_date <= ?';
      feedParams.push(end_date);
      vaxParams.push(end_date);
    }

    const feedWhereStr = feedWhere ? `WHERE ${feedWhere}` : '';
    const vaxWhereStr = vaxWhere ? `WHERE ${vaxWhere}` : '';

    const feedTotal = db.prepare(`
      SELECT COALESCE(SUM(cost), 0) as total FROM feed ${feedWhereStr}
    `).get(...feedParams);

    const vaxTotal = db.prepare(`
      SELECT COALESCE(SUM(cost), 0) as total FROM vaccinations ${vaxWhereStr}
    `).get(...vaxParams);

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

    const vaxByVaccine = db.prepare(`
      SELECT vaccine_name, SUM(cost) as cost, COUNT(*) as times_administered
      FROM vaccinations ${vaxWhereStr}
      GROUP BY vaccine_name
    `).all(...vaxParams);

    const totalRevenue = (eggRevenue?.total || 0) + (birdRevenue?.total || 0);
    const totalExpenses = (feedTotal?.total || 0) + (vaxTotal?.total || 0);
    const profitLoss = totalRevenue - totalExpenses;

    res.json({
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
        vaccinations: {
          total: vaxTotal?.total || 0,
          by_vaccine: vaxByVaccine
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
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/revenue', (req, res) => {
  try {
    const { start_date, end_date } = req.query;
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

    res.json({
      eggs: {
        revenue: eggRevenue?.total || 0,
        quantity_sold: eggRevenue?.eggs_sold || 0
      },
      bird_sales: {
        revenue: birdRevenue?.total || 0,
        quantity_sold: birdRevenue?.birds_sold || 0
      },
      total_revenue: totalRevenue
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/expenses', (req, res) => {
  try {
    const { start_date, end_date } = req.query;
    const params = [];
    let whereClause = '';

    if (start_date) {
      whereClause = 'feed_date >= ?';
      params.push(start_date);
    }
    if (end_date) {
      whereClause += (whereClause ? ' AND' : '') + ' feed_date <= ?';
      params.push(end_date);
    }
    const whereStr = whereClause ? `WHERE ${whereClause}` : '';

    const feedExpenses = db.prepare(`
      SELECT COALESCE(SUM(cost), 0) as total, 
             COALESCE(SUM(quantity_kg), 0) as quantity_kg,
             COUNT(*) as records
      FROM feed ${whereStr}
    `).get(...params);

    const vaxParams = [];
    let vaxWhere = '';
    if (start_date) {
      vaxWhere = 'vaccination_date >= ?';
      vaxParams.push(start_date);
    }
    if (end_date) {
      vaxWhere += (vaxWhere ? ' AND' : '') + ' vaccination_date <= ?';
      vaxParams.push(end_date);
    }
    const vaxWhereStr = vaxWhere ? `WHERE ${vaxWhere}` : '';

    const vaxExpenses = db.prepare(`
      SELECT COALESCE(SUM(cost), 0) as total, COUNT(*) as records
      FROM vaccinations ${vaxWhereStr}
    `).get(...vaxParams);

    const totalExpenses = (feedExpenses?.total || 0) + (vaxExpenses?.total || 0);

    res.json({
      feed: {
        total: feedExpenses?.total || 0,
        quantity_kg: feedExpenses?.quantity_kg || 0,
        records: feedExpenses?.records || 0
      },
      vaccinations: {
        total: vaxExpenses?.total || 0,
        records: vaxExpenses?.records || 0
      },
      total_expenses: totalExpenses
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/profit-loss', (req, res) => {
  try {
    const { start_date, end_date } = req.query;
    const params = [];
    const revenueParams = [];
    let whereClause = '';
    let revenueWhere = '';

    if (start_date) {
      whereClause = 'feed_date >= ?';
      revenueWhere = 'production_date >= ?';
      params.push(start_date);
      revenueParams.push(start_date);
    }
    if (end_date) {
      whereClause += (whereClause ? ' AND' : '') + ' feed_date <= ?';
      revenueWhere += (revenueWhere ? ' AND' : '') + ' production_date <= ?';
      params.push(end_date);
      revenueParams.push(end_date);
    }

    const whereStr = whereClause ? `WHERE ${whereClause}` : '';
    const revenueWhereStr = revenueWhere ? `WHERE ${revenueWhere}` : '';

    const feedTotal = db.prepare(`SELECT COALESCE(SUM(cost), 0) as total FROM feed ${whereStr}`).get(...params);
    const vaxTotal = db.prepare(`SELECT COALESCE(SUM(cost), 0) as total FROM vaccinations ${whereStr}`).get(...params);
    const eggRevenue = db.prepare(`SELECT COALESCE(SUM(total_revenue), 0) as total FROM egg_production ${revenueWhereStr}`).get(...revenueParams);
    const birdRevenue = db.prepare(`SELECT COALESCE(SUM(total_revenue), 0) as total FROM bird_sales ${revenueWhereStr}`).get(...revenueParams);

    const totalRevenue = (eggRevenue?.total || 0) + (birdRevenue?.total || 0);
    const totalExpenses = (feedTotal?.total || 0) + (vaxTotal?.total || 0);
    const profitLoss = totalRevenue - totalExpenses;

    res.json({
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
          vaccinations: vaxTotal?.total || 0
        }
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;

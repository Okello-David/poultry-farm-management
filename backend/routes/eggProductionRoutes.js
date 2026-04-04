const express = require('express');
const router = express.Router();
const db = require('../models/database');

router.get('/', (req, res) => {
  try {
    const { start_date, end_date } = req.query;
    let query = 'SELECT * FROM egg_production WHERE 1=1';
    const params = [];

    if (start_date) {
      query += ' AND production_date >= ?';
      params.push(start_date);
    }
    if (end_date) {
      query += ' AND production_date <= ?';
      params.push(end_date);
    }

    query += ' ORDER BY production_date DESC';
    const production = db.prepare(query).all(...params);
    res.json(production);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/:id', (req, res) => {
  try {
    const production = db.prepare('SELECT * FROM egg_production WHERE id = ?').get(req.params.id);
    if (!production) {
      return res.status(404).json({ error: 'Egg production record not found' });
    }
    res.json(production);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/', (req, res) => {
  try {
    const { collected, sold, price_per_egg, production_date, notes } = req.body;
    const totalRevenue = (sold || 0) * (price_per_egg || 0);
    const stmt = db.prepare(`
      INSERT INTO egg_production (collected, sold, price_per_egg, total_revenue, production_date, notes)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const result = stmt.run(
      collected || 0,
      sold || 0,
      price_per_egg || 0,
      totalRevenue,
      production_date,
      notes || null
    );
    res.status(201).json({ id: result.lastInsertRowid, message: 'Egg production record created successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/:id', (req, res) => {
  try {
    const { collected, sold, price_per_egg, production_date, notes } = req.body;
    const totalRevenue = (sold || 0) * (price_per_egg || 0);
    const stmt = db.prepare(`
      UPDATE egg_production 
      SET collected = ?, sold = ?, price_per_egg = ?, total_revenue = ?, production_date = ?, notes = ?
      WHERE id = ?
    `);
    const result = stmt.run(collected, sold, price_per_egg, totalRevenue, production_date, notes, req.params.id);
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Egg production record not found' });
    }
    res.json({ message: 'Egg production record updated successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/:id', (req, res) => {
  try {
    const result = db.prepare('DELETE FROM egg_production WHERE id = ?').run(req.params.id);
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Egg production record not found' });
    }
    res.json({ message: 'Egg production record deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/summary/totals', (req, res) => {
  try {
    const { start_date, end_date } = req.query;
    let whereClause = '';
    const params = [];

    if (start_date) {
      whereClause += ' production_date >= ?';
      params.push(start_date);
    }
    if (end_date) {
      whereClause += (whereClause ? ' AND' : '') + ' production_date <= ?';
      params.push(end_date);
    }

    const whereStr = whereClause ? `WHERE ${whereClause}` : '';
    const totals = db.prepare(`
      SELECT 
        COALESCE(SUM(collected), 0) as total_collected,
        COALESCE(SUM(sold), 0) as total_sold,
        COALESCE(SUM(total_revenue), 0) as total_revenue,
        COALESCE(AVG(price_per_egg), 0) as avg_price,
        COUNT(*) as record_count
      FROM egg_production ${whereStr}
    `).all(...params);

    const unsold = totals[0].total_collected - totals[0].total_sold;

    res.json({
      total_collected: totals[0].total_collected,
      total_sold: totals[0].total_sold,
      total_unsold: unsold,
      total_revenue: totals[0].total_revenue,
      average_price_per_egg: totals[0].avg_price,
      record_count: totals[0].record_count
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;

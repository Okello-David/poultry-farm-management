const express = require('express');
const router = express.Router();
const db = require('../models/database');

router.get('/', (req, res) => {
  try {
    const { start_date, end_date } = req.query;
    let query = 'SELECT * FROM bird_sales WHERE 1=1';
    const params = [];

    if (start_date) {
      query += ' AND sale_date >= ?';
      params.push(start_date);
    }
    if (end_date) {
      query += ' AND sale_date <= ?';
      params.push(end_date);
    }

    query += ' ORDER BY sale_date DESC';
    const sales = db.prepare(query).all(...params);
    res.json(sales);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/:id', (req, res) => {
  try {
    const sale = db.prepare('SELECT * FROM bird_sales WHERE id = ?').get(req.params.id);
    if (!sale) {
      return res.status(404).json({ error: 'Bird sale record not found' });
    }
    res.json(sale);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/', (req, res) => {
  try {
    const { number_sold, price_per_bird, sale_date, buyer_name, notes } = req.body;
    const totalRevenue = (number_sold || 0) * (price_per_bird || 0);
    const stmt = db.prepare(`
      INSERT INTO bird_sales (number_sold, price_per_bird, total_revenue, sale_date, buyer_name, notes)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const result = stmt.run(
      number_sold,
      price_per_bird,
      totalRevenue,
      sale_date,
      buyer_name || null,
      notes || null
    );
    res.status(201).json({ id: result.lastInsertRowid, message: 'Bird sale record created successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/:id', (req, res) => {
  try {
    const { number_sold, price_per_bird, sale_date, buyer_name, notes } = req.body;
    const totalRevenue = (number_sold || 0) * (price_per_bird || 0);
    const stmt = db.prepare(`
      UPDATE bird_sales 
      SET number_sold = ?, price_per_bird = ?, total_revenue = ?, sale_date = ?, buyer_name = ?, notes = ?
      WHERE id = ?
    `);
    const result = stmt.run(number_sold, price_per_bird, totalRevenue, sale_date, buyer_name, notes, req.params.id);
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Bird sale record not found' });
    }
    res.json({ message: 'Bird sale record updated successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/:id', (req, res) => {
  try {
    const result = db.prepare('DELETE FROM bird_sales WHERE id = ?').run(req.params.id);
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Bird sale record not found' });
    }
    res.json({ message: 'Bird sale record deleted successfully' });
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
      whereClause += ' sale_date >= ?';
      params.push(start_date);
    }
    if (end_date) {
      whereClause += (whereClause ? ' AND' : '') + ' sale_date <= ?';
      params.push(end_date);
    }

    const whereStr = whereClause ? `WHERE ${whereClause}` : '';
    const totals = db.prepare(`
      SELECT 
        COALESCE(SUM(number_sold), 0) as total_birds_sold,
        COALESCE(SUM(total_revenue), 0) as total_revenue,
        COALESCE(AVG(price_per_bird), 0) as avg_price,
        COUNT(*) as record_count
      FROM bird_sales ${whereStr}
    `).all(...params);

    res.json({
      total_birds_sold: totals[0].total_birds_sold,
      total_revenue: totals[0].total_revenue,
      average_price_per_bird: totals[0].avg_price,
      record_count: totals[0].record_count
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;

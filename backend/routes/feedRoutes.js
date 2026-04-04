const express = require('express');
const router = express.Router();
const db = require('../models/database');

router.get('/', (req, res) => {
  try {
    const { start_date, end_date, feed_type } = req.query;
    let query = 'SELECT * FROM feed WHERE 1=1';
    const params = [];

    if (start_date) {
      query += ' AND feed_date >= ?';
      params.push(start_date);
    }
    if (end_date) {
      query += ' AND feed_date <= ?';
      params.push(end_date);
    }
    if (feed_type) {
      query += ' AND feed_type = ?';
      params.push(feed_type);
    }

    query += ' ORDER BY feed_date DESC';
    const feed = db.prepare(query).all(...params);
    res.json(feed);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/:id', (req, res) => {
  try {
    const feed = db.prepare('SELECT * FROM feed WHERE id = ?').get(req.params.id);
    if (!feed) {
      return res.status(404).json({ error: 'Feed record not found' });
    }
    res.json(feed);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/', (req, res) => {
  try {
    const { feed_type, quantity_kg, cost, feed_date, supplier, notes } = req.body;
    const stmt = db.prepare(`
      INSERT INTO feed (feed_type, quantity_kg, cost, feed_date, supplier, notes)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const result = stmt.run(feed_type, quantity_kg, cost, feed_date, supplier || null, notes || null);
    res.status(201).json({ id: result.lastInsertRowid, message: 'Feed record created successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/:id', (req, res) => {
  try {
    const { feed_type, quantity_kg, cost, feed_date, supplier, notes } = req.body;
    const stmt = db.prepare(`
      UPDATE feed 
      SET feed_type = ?, quantity_kg = ?, cost = ?, feed_date = ?, supplier = ?, notes = ?
      WHERE id = ?
    `);
    const result = stmt.run(feed_type, quantity_kg, cost, feed_date, supplier, notes, req.params.id);
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Feed record not found' });
    }
    res.json({ message: 'Feed record updated successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/:id', (req, res) => {
  try {
    const result = db.prepare('DELETE FROM feed WHERE id = ?').run(req.params.id);
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Feed record not found' });
    }
    res.json({ message: 'Feed record deleted successfully' });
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
      whereClause += ' feed_date >= ?';
      params.push(start_date);
    }
    if (end_date) {
      whereClause += (whereClause ? ' AND' : '') + ' feed_date <= ?';
      params.push(end_date);
    }

    const whereStr = whereClause ? `WHERE ${whereClause}` : '';
    const totals = db.prepare(`
      SELECT 
        COALESCE(SUM(quantity_kg), 0) as total_quantity,
        COALESCE(SUM(cost), 0) as total_cost,
        COUNT(*) as record_count
      FROM feed ${whereStr}
    `).all(...params);

    const byType = db.prepare(`
      SELECT 
        feed_type,
        SUM(quantity_kg) as quantity_kg,
        SUM(cost) as cost
      FROM feed ${whereStr}
      GROUP BY feed_type
    `).all(...params);

    res.json({
      total_quantity_kg: totals[0].total_quantity,
      total_cost: totals[0].total_cost,
      record_count: totals[0].record_count,
      by_type: byType
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;

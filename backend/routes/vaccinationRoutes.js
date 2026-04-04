const express = require('express');
const router = express.Router();
const db = require('../models/database');

router.get('/', (req, res) => {
  try {
    const { start_date, end_date } = req.query;
    let query = 'SELECT * FROM vaccinations WHERE 1=1';
    const params = [];

    if (start_date) {
      query += ' AND vaccination_date >= ?';
      params.push(start_date);
    }
    if (end_date) {
      query += ' AND vaccination_date <= ?';
      params.push(end_date);
    }

    query += ' ORDER BY vaccination_date DESC';
    const vaccinations = db.prepare(query).all(...params);
    res.json(vaccinations);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/:id', (req, res) => {
  try {
    const vaccination = db.prepare('SELECT * FROM vaccinations WHERE id = ?').get(req.params.id);
    if (!vaccination) {
      return res.status(404).json({ error: 'Vaccination record not found' });
    }
    res.json(vaccination);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/', (req, res) => {
  try {
    const { vaccine_name, cost, vaccination_date, administered_by, notes } = req.body;
    const stmt = db.prepare(`
      INSERT INTO vaccinations (vaccine_name, cost, vaccination_date, administered_by, notes)
      VALUES (?, ?, ?, ?, ?)
    `);
    const result = stmt.run(vaccine_name, cost || 0, vaccination_date, administered_by || null, notes || null);
    res.status(201).json({ id: result.lastInsertRowid, message: 'Vaccination record created successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/:id', (req, res) => {
  try {
    const { vaccine_name, cost, vaccination_date, administered_by, notes } = req.body;
    const stmt = db.prepare(`
      UPDATE vaccinations 
      SET vaccine_name = ?, cost = ?, vaccination_date = ?, administered_by = ?, notes = ?
      WHERE id = ?
    `);
    const result = stmt.run(vaccine_name, cost, vaccination_date, administered_by, notes, req.params.id);
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Vaccination record not found' });
    }
    res.json({ message: 'Vaccination record updated successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/:id', (req, res) => {
  try {
    const result = db.prepare('DELETE FROM vaccinations WHERE id = ?').run(req.params.id);
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Vaccination record not found' });
    }
    res.json({ message: 'Vaccination record deleted successfully' });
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
      whereClause += ' vaccination_date >= ?';
      params.push(start_date);
    }
    if (end_date) {
      whereClause += (whereClause ? ' AND' : '') + ' vaccination_date <= ?';
      params.push(end_date);
    }

    const whereStr = whereClause ? `WHERE ${whereClause}` : '';
    const totals = db.prepare(`
      SELECT 
        COALESCE(SUM(cost), 0) as total_cost,
        COUNT(*) as total_vaccinations
      FROM vaccinations ${whereStr}
    `).all(...params);

    const byVaccine = db.prepare(`
      SELECT 
        vaccine_name,
        COUNT(*) as times_administered,
        SUM(cost) as total_cost
      FROM vaccinations ${whereStr}
      GROUP BY vaccine_name
    `).all(...params);

    res.json({
      total_cost: totals[0].total_cost,
      total_vaccinations: totals[0].total_vaccinations,
      by_vaccine: byVaccine
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;

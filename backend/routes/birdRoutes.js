const express = require('express');
const router = express.Router();
const db = require('../models/database');

router.get('/', (req, res) => {
  try {
    const birds = db.prepare('SELECT * FROM birds ORDER BY record_date DESC').all();
    res.json(birds);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/:id', (req, res) => {
  try {
    const bird = db.prepare('SELECT * FROM birds WHERE id = ?').get(req.params.id);
    if (!bird) {
      return res.status(404).json({ error: 'Record not found' });
    }
    res.json(bird);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/', (req, res) => {
  try {
    const { record_date, total_birds, birds_added, birds_dead, birds_sick, notes } = req.body;
    const stmt = db.prepare(`
      INSERT INTO birds (record_date, total_birds, birds_added, birds_dead, birds_sick, notes)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const result = stmt.run(
      record_date,
      total_birds || 0,
      birds_added || 0,
      birds_dead || 0,
      birds_sick || 0,
      notes || null
    );
    res.status(201).json({ id: result.lastInsertRowid, message: 'Bird record created successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/:id', (req, res) => {
  try {
    const { record_date, total_birds, birds_added, birds_dead, birds_sick, notes } = req.body;
    const stmt = db.prepare(`
      UPDATE birds 
      SET record_date = ?, total_birds = ?, birds_added = ?, birds_dead = ?, birds_sick = ?, notes = ?
      WHERE id = ?
    `);
    const result = stmt.run(record_date, total_birds, birds_added, birds_dead, birds_sick, notes, req.params.id);
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Record not found' });
    }
    res.json({ message: 'Bird record updated successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/:id', (req, res) => {
  try {
    const result = db.prepare('DELETE FROM birds WHERE id = ?').run(req.params.id);
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Record not found' });
    }
    res.json({ message: 'Bird record deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/summary/current', (req, res) => {
  try {
    const latest = db.prepare('SELECT total_birds, birds_sick FROM birds ORDER BY record_date DESC LIMIT 1').get();
    const totalAdded = db.prepare('SELECT COALESCE(SUM(birds_added), 0) as total FROM birds').get();
    const totalDead = db.prepare('SELECT COALESCE(SUM(birds_dead), 0) as total FROM birds').get();
    
    res.json({
      current_birds: latest && latest.total_birds || 0,
      current_sick: latest && latest.birds_sick || 0,
      total_ever_added: totalAdded.total,
      total_ever_dead: totalDead.total
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;

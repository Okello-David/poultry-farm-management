const db = require('../models/database');

const getAllBirds = (batch_id) => {
  if (batch_id) {
    return db.prepare('SELECT * FROM birds WHERE batch_id = ? ORDER BY record_date DESC').all(batch_id);
  }
  return db.prepare('SELECT * FROM birds ORDER BY record_date DESC').all();
};

const getBirdById = (id) => {
  return db.prepare('SELECT * FROM birds WHERE id = ?').get(id);
};

const createBird = (data) => {
  const { batch_id, record_date, total_birds, birds_added, birds_dead, birds_sick, notes } = data;
  
  if (!batch_id) {
    throw new Error('Batch not selected');
  }
  
  const stmt = db.prepare(`
    INSERT INTO birds (batch_id, record_date, total_birds, birds_added, birds_dead, birds_sick, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const result = stmt.run(
    batch_id,
    record_date,
    total_birds || 0,
    birds_added || 0,
    birds_dead || 0,
    birds_sick || 0,
    notes || null
  );
  return { id: result.lastInsertRowid, message: 'Bird record created successfully' };
};

const updateBird = (id, data) => {
  const { record_date, total_birds, birds_added, birds_dead, birds_sick, notes } = data;
  const stmt = db.prepare(`
    UPDATE birds 
    SET record_date = ?, total_birds = ?, birds_added = ?, birds_dead = ?, birds_sick = ?, notes = ?
    WHERE id = ?
  `);
  const result = stmt.run(record_date, total_birds, birds_added, birds_dead, birds_sick, notes, id);
  return result.changes;
};

const deleteBird = (id) => {
  const result = db.prepare('DELETE FROM birds WHERE id = ?').run(id);
  return result.changes;
};

const getBirdSummary = () => {
  const latest = db.prepare('SELECT total_birds, birds_sick FROM birds ORDER BY record_date DESC LIMIT 1').get();
  const totalAdded = db.prepare('SELECT COALESCE(SUM(birds_added), 0) as total FROM birds').get();
  const totalDead = db.prepare('SELECT COALESCE(SUM(birds_dead), 0) as total FROM birds').get();
  
  return {
    current_birds: latest && latest.total_birds || 0,
    current_sick: latest && latest.birds_sick || 0,
    total_ever_added: totalAdded.total,
    total_ever_dead: totalDead.total
  };
};

module.exports = {
  getAllBirds,
  getBirdById,
  createBird,
  updateBird,
  deleteBird,
  getBirdSummary
};

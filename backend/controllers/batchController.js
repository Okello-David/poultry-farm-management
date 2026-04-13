const db = require('../models/database');

const getAllBatches = () => {
  return db.prepare('SELECT * FROM batches ORDER BY created_at DESC').all();
};

const getBatchById = (id) => {
  return db.prepare('SELECT * FROM batches WHERE id = ?').get(id);
};

const createBatch = (data) => {
  const { name, description } = data;
  const stmt = db.prepare(`
    INSERT INTO batches (name, description)
    VALUES (?, ?)
  `);
  const result = stmt.run(name, description || null);
  return { id: result.lastInsertRowid, message: 'Batch created successfully' };
};

const updateBatch = (id, data) => {
  const { name, description } = data;
  const stmt = db.prepare(`
    UPDATE batches 
    SET name = ?, description = ?
    WHERE id = ?
  `);
  const result = stmt.run(name, description || null, id);
  return result.changes;
};

const deleteBatch = (id) => {
  const result = db.prepare('DELETE FROM batches WHERE id = ?').run(id);
  return result.changes;
};

module.exports = {
  getAllBatches,
  getBatchById,
  createBatch,
  updateBatch,
  deleteBatch
};
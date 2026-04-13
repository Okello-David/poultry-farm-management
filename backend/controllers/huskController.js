const db = require('../models/database');

const getAllHusks = (filters) => {
  const { start_date, end_date, batch_id } = filters || {};
  let whereClause = '';
  const params = [];

  if (batch_id) {
    whereClause = 'batch_id = ?';
    params.push(batch_id);
  }
  if (start_date) {
    whereClause += (whereClause ? ' AND' : '') + ' husks_date >= ?';
    params.push(start_date);
  }
  if (end_date) {
    whereClause += (whereClause ? ' AND' : '') + ' husks_date <= ?';
    params.push(end_date);
  }

  const whereStr = whereClause ? `WHERE ${whereClause}` : '';
  return db.prepare(`
    SELECT * FROM husks ${whereStr} ORDER BY husks_date DESC
  `).all(...params);
};

const getHuskById = (id) => {
  return db.prepare('SELECT * FROM husks WHERE id = ?').get(id);
};

const createHusk = (data) => {
  const { batch_id, quantity, cost, husks_date, notes } = data;
  
  if (!batch_id) {
    throw new Error('Batch not selected');
  }
  
  const result = db.prepare(`
    INSERT INTO husks (batch_id, quantity, cost, husks_date, notes)
    VALUES (?, ?, ?, ?, ?)
  `).run(batch_id, quantity, cost, husks_date, notes || null);

  return {
    id: result.lastInsertRowid,
    success: true,
    message: 'Husk record created successfully'
  };
};

const updateHusk = (id, data) => {
  const { quantity, cost, husks_date, notes } = data;
  const result = db.prepare(`
    UPDATE husks SET quantity = ?, cost = ?, husks_date = ?, notes = ?
    WHERE id = ?
  `).run(quantity, cost, husks_date, notes || null, id);

  return result.changes;
};

const deleteHusk = (id) => {
  const result = db.prepare('DELETE FROM husks WHERE id = ?').run(id);
  return result.changes;
};

const getHusksTotals = (filters) => {
  const { start_date, end_date, batch_id } = filters || {};
  let whereClause = '';
  const params = [];

  if (batch_id) {
    whereClause = 'batch_id = ?';
    params.push(batch_id);
  }
  if (start_date) {
    whereClause += (whereClause ? ' AND' : '') + ' husks_date >= ?';
    params.push(start_date);
  }
  if (end_date) {
    whereClause += (whereClause ? ' AND' : '') + ' husks_date <= ?';
    params.push(end_date);
  }

  const whereStr = whereClause ? `WHERE ${whereClause}` : '';

  return db.prepare(`
    SELECT 
      COALESCE(SUM(quantity), 0) as total_quantity,
      COALESCE(SUM(cost), 0) as total_cost,
      COUNT(*) as records
    FROM husks ${whereStr}
  `).get(...params);
};

module.exports = {
  getAllHusks,
  getHuskById,
  createHusk,
  updateHusk,
  deleteHusk,
  getHusksTotals
};
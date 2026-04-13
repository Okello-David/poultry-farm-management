const db = require('../models/database');

const getAllTreatments = (filters) => {
  const { start_date, end_date, batch_id } = filters || {};
  let query = 'SELECT * FROM treatments WHERE 1=1';
  const params = [];

  if (batch_id) {
    query += ' AND batch_id = ?';
    params.push(batch_id);
  }
  if (start_date) {
    query += ' AND treatment_date >= ?';
    params.push(start_date);
  }
  if (end_date) {
    query += ' AND treatment_date <= ?';
    params.push(end_date);
  }

  query += ' ORDER BY treatment_date DESC';
  return db.prepare(query).all(...params);
};

const getTreatmentById = (id) => {
  return db.prepare('SELECT * FROM treatments WHERE id = ?').get(id);
};

const createTreatment = (data) => {
  const { batch_id, name, cost, treatment_date, notes } = data;
  
  if (!batch_id) {
    throw new Error('Batch not selected');
  }
  
  const stmt = db.prepare(`
    INSERT INTO treatments (batch_id, name, cost, treatment_date, notes)
    VALUES (?, ?, ?, ?, ?)
  `);
  const result = stmt.run(batch_id, name, cost || 0, treatment_date, notes || null);
  return { id: result.lastInsertRowid, message: 'Treatment record created successfully' };
};

const updateTreatment = (id, data) => {
  const { name, cost, treatment_date, notes } = data;
  const stmt = db.prepare(`
    UPDATE treatments 
    SET name = ?, cost = ?, treatment_date = ?, notes = ?
    WHERE id = ?
  `);
  const result = stmt.run(name, cost, treatment_date, notes, id);
  return result.changes;
};

const deleteTreatment = (id) => {
  const result = db.prepare('DELETE FROM treatments WHERE id = ?').run(id);
  return result.changes;
};

const getTreatmentTotals = (filters) => {
  const { start_date, end_date, batch_id } = filters || {};
  let whereClause = '';
  const params = [];

  if (batch_id) {
    whereClause = 'batch_id = ?';
    params.push(batch_id);
  }
  if (start_date) {
    whereClause += (whereClause ? ' AND' : '') + ' treatment_date >= ?';
    params.push(start_date);
  }
  if (end_date) {
    whereClause += (whereClause ? ' AND' : '') + ' treatment_date <= ?';
    params.push(end_date);
  }

  const whereStr = whereClause ? `WHERE ${whereClause}` : '';
  const totals = db.prepare(`
    SELECT 
      COALESCE(SUM(cost), 0) as total_cost,
      COUNT(*) as total_treatments
    FROM treatments ${whereStr}
  `).all(...params);

  const byTreatment = db.prepare(`
    SELECT 
      name,
      COUNT(*) as times_administered,
      SUM(cost) as total_cost
    FROM treatments ${whereStr}
    GROUP BY name
  `).all(...params);

  return {
    total_cost: totals[0].total_cost,
    total_treatments: totals[0].total_treatments,
    by_treatment: byTreatment
  };
};

module.exports = {
  getAllTreatments,
  getTreatmentById,
  createTreatment,
  updateTreatment,
  deleteTreatment,
  getTreatmentTotals
};
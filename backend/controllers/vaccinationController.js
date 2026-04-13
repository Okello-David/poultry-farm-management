const db = require('../models/database');

const getAllVaccinations = (filters) => {
  const { start_date, end_date } = filters || {};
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
  return db.prepare(query).all(...params);
};

const getVaccinationById = (id) => {
  return db.prepare('SELECT * FROM vaccinations WHERE id = ?').get(id);
};

const createVaccination = (data) => {
  const { vaccine_name, cost, vaccination_date, administered_by, notes } = data;
  const stmt = db.prepare(`
    INSERT INTO vaccinations (vaccine_name, cost, vaccination_date, administered_by, notes)
    VALUES (?, ?, ?, ?, ?)
  `);
  const result = stmt.run(vaccine_name, cost || 0, vaccination_date, administered_by || null, notes || null);
  return { id: result.lastInsertRowid, message: 'Vaccination record created successfully' };
};

const updateVaccination = (id, data) => {
  const { vaccine_name, cost, vaccination_date, administered_by, notes } = data;
  const stmt = db.prepare(`
    UPDATE vaccinations 
    SET vaccine_name = ?, cost = ?, vaccination_date = ?, administered_by = ?, notes = ?
    WHERE id = ?
  `);
  const result = stmt.run(vaccine_name, cost, vaccination_date, administered_by, notes, id);
  return result.changes;
};

const deleteVaccination = (id) => {
  const result = db.prepare('DELETE FROM vaccinations WHERE id = ?').run(id);
  return result.changes;
};

const getVaccinationTotals = (filters) => {
  const { start_date, end_date } = filters || {};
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

  return {
    total_cost: totals[0].total_cost,
    total_vaccinations: totals[0].total_vaccinations,
    by_vaccine: byVaccine
  };
};

module.exports = {
  getAllVaccinations,
  getVaccinationById,
  createVaccination,
  updateVaccination,
  deleteVaccination,
  getVaccinationTotals
};

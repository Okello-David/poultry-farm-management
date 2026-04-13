const db = require('../models/database');

const getAllEggProduction = (filters) => {
  const { start_date, end_date, batch_id } = filters || {};
  let query = 'SELECT * FROM egg_production WHERE 1=1';
  const params = [];

  if (batch_id) {
    query += ' AND batch_id = ?';
    params.push(batch_id);
  }
  if (start_date) {
    query += ' AND production_date >= ?';
    params.push(start_date);
  }
  if (end_date) {
    query += ' AND production_date <= ?';
    params.push(end_date);
  }

  query += ' ORDER BY production_date DESC';
  const records = db.prepare(query).all(...params);
  
  return records.map(r => ({
    ...r,
    trays_count: r.trays_count || Math.floor((r.eggs_collected || 0) / 30),
    extra_eggs: r.extra_eggs || ((r.eggs_collected || 0) % 30)
  }));
};

const getEggProductionById = (id) => {
  return db.prepare('SELECT * FROM egg_production WHERE id = ?').get(id);
};

const createEggProduction = (data) => {
  const { batch_id, eggs_collected, eggs_sold, broken_eggs, trays_count, extra_eggs, price_per_egg, production_date, notes } = data;
  
  if (!batch_id) {
    throw new Error('Batch not selected');
  }
  
  const collected = eggs_collected || 0;
  const sold = Math.min(eggs_sold || 0, collected);
  const broken = Math.min(broken_eggs || 0, collected);
  const trays = Math.floor(collected / 30);
  const extra = collected % 30;
  const totalRevenue = sold * (price_per_egg || 0);
  
  const stmt = db.prepare(`
    INSERT INTO egg_production (batch_id, eggs_collected, eggs_sold, broken_eggs, trays_count, extra_eggs, price_per_egg, total_revenue, production_date, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const result = stmt.run(
    batch_id,
    collected,
    sold,
    broken,
    trays,
    extra,
    price_per_egg || 0,
    totalRevenue,
    production_date,
    notes || null
  );
  return { id: result.lastInsertRowid, message: 'Egg production record created successfully' };
};

const updateEggProduction = (id, data) => {
  const { eggs_collected, eggs_sold, broken_eggs, trays_count, price_per_egg, production_date, notes } = data;
  
  const collected = eggs_collected || 0;
  const sold = Math.min(eggs_sold || 0, collected);
  const broken = Math.min(broken_eggs || 0, collected);
  const totalRevenue = sold * (price_per_egg || 0);
  
  const stmt = db.prepare(`
    UPDATE egg_production 
    SET eggs_collected = ?, eggs_sold = ?, broken_eggs = ?, trays_count = ?, price_per_egg = ?, total_revenue = ?, production_date = ?, notes = ?
    WHERE id = ?
  `);
  const result = stmt.run(collected, sold, broken, trays_count || 0, price_per_egg || 0, totalRevenue, production_date, notes, id);
  return result.changes;
};

const deleteEggProduction = (id) => {
  const result = db.prepare('DELETE FROM egg_production WHERE id = ?').run(id);
  return result.changes;
};

const getEggProductionTotals = (filters) => {
  const { start_date, end_date, batch_id } = filters || {};
  let whereClause = '';
  const params = [];

  if (batch_id) {
    whereClause = 'batch_id = ?';
    params.push(batch_id);
  }
  if (start_date) {
    whereClause += (whereClause ? ' AND' : '') + ' production_date >= ?';
    params.push(start_date);
  }
  if (end_date) {
    whereClause += (whereClause ? ' AND' : '') + ' production_date <= ?';
    params.push(end_date);
  }

  const whereStr = whereClause ? `WHERE ${whereClause}` : '';
  const totals = db.prepare(`
    SELECT 
      COALESCE(SUM(eggs_collected), 0) as total_collected,
      COALESCE(SUM(eggs_sold), 0) as total_sold,
      COALESCE(SUM(broken_eggs), 0) as total_broken,
      COALESCE(SUM(total_revenue), 0) as total_revenue,
      COALESCE(AVG(price_per_egg), 0) as avg_price,
      COUNT(*) as record_count
    FROM egg_production ${whereStr}
  `).all(...params);

  const collected = totals[0].total_collected || 0;
  const unsold = collected - totals[0].total_sold - totals[0].total_broken;

  return {
    total_collected: collected,
    total_sold: totals[0].total_sold,
    total_broken: totals[0].total_broken,
    total_trays: Math.floor(collected / 30),
    extra_eggs: collected % 30,
    total_unsold: unsold,
    total_revenue: totals[0].total_revenue,
    average_price_per_egg: totals[0].avg_price,
    record_count: totals[0].record_count
  };
};

module.exports = {
  getAllEggProduction,
  getEggProductionById,
  createEggProduction,
  updateEggProduction,
  deleteEggProduction,
  getEggProductionTotals
};
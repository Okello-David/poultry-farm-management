const db = require('../models/database');

const getAllFeed = (filters) => {
  const { start_date, end_date, feed_type, batch_id } = filters || {};
  let query = 'SELECT * FROM feed WHERE 1=1';
  const params = [];

  if (batch_id) {
    query += ' AND batch_id = ?';
    params.push(batch_id);
  }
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
  return db.prepare(query).all(...params);
};

const getFeedById = (id) => {
  return db.prepare('SELECT * FROM feed WHERE id = ?').get(id);
};

const createFeed = (data) => {
  const { batch_id, feed_type, quantity_kg, cost, feed_date, supplier, notes } = data;
  
  if (!batch_id) {
    throw new Error('Batch not selected');
  }
  
  const stmt = db.prepare(`
    INSERT INTO feed (batch_id, feed_type, quantity_kg, cost, feed_date, supplier, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const result = stmt.run(batch_id, feed_type, quantity_kg, cost, feed_date, supplier || null, notes || null);
  return { id: result.lastInsertRowid, message: 'Feed record created successfully' };
};

const updateFeed = (id, data) => {
  const { feed_type, quantity_kg, cost, feed_date, supplier, notes } = data;
  const stmt = db.prepare(`
    UPDATE feed 
    SET feed_type = ?, quantity_kg = ?, cost = ?, feed_date = ?, supplier = ?, notes = ?
    WHERE id = ?
  `);
  const result = stmt.run(feed_type, quantity_kg, cost, feed_date, supplier, notes, id);
  return result.changes;
};

const deleteFeed = (id) => {
  const result = db.prepare('DELETE FROM feed WHERE id = ?').run(id);
  return result.changes;
};

const getFeedTotals = (filters) => {
  const { start_date, end_date, batch_id } = filters || {};
  let whereClause = '';
  const params = [];

  if (batch_id) {
    whereClause = 'batch_id = ?';
    params.push(batch_id);
  }
  if (start_date) {
    whereClause += (whereClause ? ' AND' : '') + ' feed_date >= ?';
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

  return {
    total_quantity_kg: totals[0].total_quantity,
    total_cost: totals[0].total_cost,
    record_count: totals[0].record_count,
    by_type: byType
  };
};

module.exports = {
  getAllFeed,
  getFeedById,
  createFeed,
  updateFeed,
  deleteFeed,
  getFeedTotals
};

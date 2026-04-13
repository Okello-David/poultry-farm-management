const db = require('../models/database');

const getAllBirdSales = (filters) => {
  const { start_date, end_date, batch_id } = filters || {};
  let query = 'SELECT * FROM bird_sales WHERE 1=1';
  const params = [];

  if (batch_id) {
    query += ' AND batch_id = ?';
    params.push(batch_id);
  }
  if (start_date) {
    query += ' AND sale_date >= ?';
    params.push(start_date);
  }
  if (end_date) {
    query += ' AND sale_date <= ?';
    params.push(end_date);
  }

  query += ' ORDER BY sale_date DESC';
  return db.prepare(query).all(...params);
};

const getBirdSaleById = (id) => {
  return db.prepare('SELECT * FROM bird_sales WHERE id = ?').get(id);
};

const createBirdSale = (data) => {
  const { batch_id, number_sold, price_per_bird, sale_date, buyer_name, notes } = data;
  
  if (!batch_id) {
    throw new Error('Batch not selected');
  }
  
  const totalRevenue = (number_sold || 0) * (price_per_bird || 0);
  const stmt = db.prepare(`
    INSERT INTO bird_sales (batch_id, number_sold, price_per_bird, total_revenue, sale_date, buyer_name, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const result = stmt.run(
    batch_id,
    number_sold,
    price_per_bird,
    totalRevenue,
    sale_date,
    buyer_name || null,
    notes || null
  );
  return { id: result.lastInsertRowid, message: 'Bird sale record created successfully' };
};

const updateBirdSale = (id, data) => {
  const { number_sold, price_per_bird, sale_date, buyer_name, notes } = data;
  const totalRevenue = (number_sold || 0) * (price_per_bird || 0);
  const stmt = db.prepare(`
    UPDATE bird_sales 
    SET number_sold = ?, price_per_bird = ?, total_revenue = ?, sale_date = ?, buyer_name = ?, notes = ?
    WHERE id = ?
  `);
  const result = stmt.run(number_sold, price_per_bird, totalRevenue, sale_date, buyer_name, notes, id);
  return result.changes;
};

const deleteBirdSale = (id) => {
  const result = db.prepare('DELETE FROM bird_sales WHERE id = ?').run(id);
  return result.changes;
};

const getBirdSalesTotals = (filters) => {
  const { start_date, end_date, batch_id } = filters || {};
  let whereClause = '';
  const params = [];

  if (batch_id) {
    whereClause = 'batch_id = ?';
    params.push(batch_id);
  }
  if (start_date) {
    whereClause += (whereClause ? ' AND' : '') + ' sale_date >= ?';
    params.push(start_date);
  }
  if (end_date) {
    whereClause += (whereClause ? ' AND' : '') + ' sale_date <= ?';
    params.push(end_date);
  }

  const whereStr = whereClause ? `WHERE ${whereClause}` : '';
  const totals = db.prepare(`
    SELECT 
      COALESCE(SUM(number_sold), 0) as total_birds_sold,
      COALESCE(SUM(total_revenue), 0) as total_revenue,
      COALESCE(AVG(price_per_bird), 0) as avg_price,
      COUNT(*) as record_count
    FROM bird_sales ${whereStr}
  `).all(...params);

  return {
    total_birds_sold: totals[0].total_birds_sold,
    total_revenue: totals[0].total_revenue,
    average_price_per_bird: totals[0].avg_price,
    record_count: totals[0].record_count
  };
};

module.exports = {
  getAllBirdSales,
  getBirdSaleById,
  createBirdSale,
  updateBirdSale,
  deleteBirdSale,
  getBirdSalesTotals
};

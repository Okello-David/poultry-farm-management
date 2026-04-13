const db = require('../models/database');

const getAllExpenses = (filters) => {
  const { start_date, end_date, type, batch_id } = filters || {};
  let query = 'SELECT * FROM expenses WHERE 1=1';
  const params = [];

  if (batch_id) {
    query += ' AND batch_id = ?';
    params.push(batch_id);
  }
  if (start_date) {
    query += ' AND expense_date >= ?';
    params.push(start_date);
  }
  if (end_date) {
    query += ' AND expense_date <= ?';
    params.push(end_date);
  }
  if (type) {
    query += ' AND expense_type = ?';
    params.push(type);
  }

  query += ' ORDER BY expense_date DESC';
  return db.prepare(query).all(...params);
};

const getExpenseById = (id) => {
  return db.prepare('SELECT * FROM expenses WHERE id = ?').get(id);
};

const createExpense = (data) => {
  const { batch_id, expense_type, description, amount, expense_date } = data;
  
  if (!batch_id) {
    throw new Error('Batch not selected');
  }
  
  const stmt = db.prepare(`
    INSERT INTO expenses (batch_id, expense_type, description, amount, expense_date)
    VALUES (?, ?, ?, ?, ?)
  `);
  const result = stmt.run(batch_id, expense_type, description || null, amount || 0, expense_date);
  return { id: result.lastInsertRowid, message: 'Expense record created successfully' };
};

const updateExpense = (id, data) => {
  const { expense_type, description, amount, expense_date } = data;
  const stmt = db.prepare(`
    UPDATE expenses 
    SET expense_type = ?, description = ?, amount = ?, expense_date = ?
    WHERE id = ?
  `);
  const result = stmt.run(expense_type, description || null, amount || 0, expense_date, id);
  return result.changes;
};

const deleteExpense = (id) => {
  const result = db.prepare('DELETE FROM expenses WHERE id = ?').run(id);
  return result.changes;
};

const getExpenseTotals = (filters) => {
  const { start_date, end_date, batch_id } = filters || {};
  let whereClause = '';
  const params = [];

  if (batch_id) {
    whereClause = 'batch_id = ?';
    params.push(batch_id);
  }
  if (start_date) {
    whereClause += (whereClause ? ' AND' : '') + ' expense_date >= ?';
    params.push(start_date);
  }
  if (end_date) {
    whereClause += (whereClause ? ' AND' : '') + ' expense_date <= ?';
    params.push(end_date);
  }

  const whereStr = whereClause ? `WHERE ${whereClause}` : '';
  const totals = db.prepare(`
    SELECT 
      COALESCE(SUM(amount), 0) as total_amount,
      COUNT(*) as total_records
    FROM expenses ${whereStr}
  `).all(...params);

  const byType = db.prepare(`
    SELECT 
      expense_type,
      COUNT(*) as count,
      SUM(amount) as total
    FROM expenses ${whereStr}
    GROUP BY expense_type
  `).all(...params);

  return {
    total_amount: totals[0].total_amount,
    total_records: totals[0].total_records,
    by_type: byType
  };
};

module.exports = {
  getAllExpenses,
  getExpenseById,
  createExpense,
  updateExpense,
  deleteExpense,
  getExpenseTotals
};
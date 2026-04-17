const express = require('express');
const router = express.Router();
const expenseController = require('../controllers/expenseController');
const { requireBatch } = require('../middleware/batchMiddleware');

router.get('/', (req, res, next) => {
  const expenses = expenseController.getAllExpenses(req.query);
  res.json(expenses);
});

router.get('/:id', (req, res, next) => {
  const expense = expenseController.getExpenseById(req.params.id);
  if (!expense) {
    return res.status(404).json({ success: false, message: 'Expense record not found' });
  }
  res.json(expense);
});

router.post('/', requireBatch, (req, res, next) => {
  const { expense_type, description, amount, expense_date } = req.body;
  
  if (!expense_type || expense_type.trim() === '') {
    return res.status(400).json({ success: false, message: 'Expense type is required' });
  }
  if (amount === undefined || amount < 0) {
    return res.status(400).json({ success: false, message: 'Valid amount is required' });
  }
  if (!expense_date) {
    return res.status(400).json({ success: false, message: 'Date is required' });
  }

  const result = expenseController.createExpense(req.body);
  res.status(201).json(result);
});

router.put('/:id', requireBatch, (req, res, next) => {
  const { expense_type, description, amount, expense_date } = req.body;
  
  if (!expense_type || expense_type.trim() === '') {
    return res.status(400).json({ success: false, message: 'Expense type is required' });
  }
  if (amount === undefined || amount < 0) {
    return res.status(400).json({ success: false, message: 'Valid amount is required' });
  }
  if (!expense_date) {
    return res.status(400).json({ success: false, message: 'Date is required' });
  }

  const changes = expenseController.updateExpense(req.params.id, req.body);
  if (changes === 0) {
    return res.status(404).json({ success: false, message: 'Expense record not found' });
  }
  res.json({ success: true, message: 'Expense record updated successfully' });
});

router.delete('/:id', (req, res, next) => {
  const changes = expenseController.deleteExpense(req.params.id);
  if (changes === 0) {
    return res.status(404).json({ success: false, message: 'Expense record not found' });
  }
  res.json({ success: true, message: 'Expense record deleted successfully' });
});

router.get('/summary/totals', (req, res, next) => {
  const totals = expenseController.getExpenseTotals(req.query);
  res.json(totals);
});

module.exports = router;
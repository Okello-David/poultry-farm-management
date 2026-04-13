const express = require('express');
const router = express.Router();
const financialController = require('../controllers/financialController');

router.get('/', (req, res) => {
  try {
    const summary = financialController.getFinancialSummary(req.query);
    res.json(summary);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/revenue', (req, res) => {
  try {
    const revenue = financialController.getRevenue(req.query);
    res.json(revenue);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/expenses', (req, res) => {
  try {
    const expenses = financialController.getExpenses(req.query);
    res.json(expenses);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/profit-loss', (req, res) => {
  try {
    const profitLoss = financialController.getProfitLoss(req.query);
    res.json(profitLoss);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;

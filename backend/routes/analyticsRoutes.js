const express = require('express');
const router = express.Router();
const analyticsController = require('../controllers/analyticsController');

router.get('/', (req, res) => {
  try {
    const { batch_id, ...filters } = req.query;
    const analytics = analyticsController.getAnalytics(filters);
    res.json(analytics);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/batches', (req, res) => {
  try {
    const analytics = analyticsController.getAllBatchesAnalytics();
    res.json(analytics);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/batch/:id', (req, res) => {
  try {
    const analytics = analyticsController.getBatchAnalytics(req.params.id);
    res.json(analytics);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/mortality', (req, res) => {
  try {
    const mortality = analyticsController.getMortality(req.query);
    res.json(mortality);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/productivity', (req, res) => {
  try {
    const productivity = analyticsController.getProductivity(req.query);
    res.json(productivity);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/sick-birds', (req, res) => {
  try {
    const sickBirds = analyticsController.getSickBirds(req.query);
    res.json(sickBirds);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/eggs-trend', (req, res) => {
  try {
    const { batch_id, start_date, end_date } = req.query;
    const filters = { batch_id, start_date, end_date };
    const trend = analyticsController.getEggsTrend(filters);
    res.json(trend);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/expenses-trend', (req, res) => {
  try {
    const { batch_id, start_date, end_date } = req.query;
    const filters = { batch_id, start_date, end_date };
    const trend = analyticsController.getExpensesTrend(filters);
    res.json(trend);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/profit-trend', (req, res) => {
  try {
    const { batch_id, start_date, end_date } = req.query;
    const filters = { batch_id, start_date, end_date };
    const trend = analyticsController.getProfitTrend(filters);
    res.json(trend);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;

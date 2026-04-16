const express = require('express');
const router = express.Router();
const eggProductionController = require('../controllers/eggProductionController');
const feedController = require('../controllers/feedController');
const huskController = require('../controllers/huskController');
const treatmentController = require('../controllers/treatmentController');
const expenseController = require('../controllers/expenseController');
const birdSalesController = require('../controllers/birdSalesController');

router.get('/eggs', (req, res) => {
  try {
    const { batch_id, start_date, end_date } = req.query;
    const data = eggProductionController.getAllEggProduction({ batch_id, start_date, end_date });
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/feed', (req, res) => {
  try {
    const { batch_id, start_date, end_date } = req.query;
    const data = feedController.getAllFeed({ batch_id, start_date, end_date });
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/husks', (req, res) => {
  try {
    const { batch_id, start_date, end_date } = req.query;
    const data = huskController.getAllHusks({ batch_id, start_date, end_date });
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/treatments', (req, res) => {
  try {
    const { batch_id, start_date, end_date } = req.query;
    const data = treatmentController.getAllTreatments({ batch_id, start_date, end_date });
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/expenses', (req, res) => {
  try {
    const { batch_id, start_date, end_date } = req.query;
    const data = expenseController.getAllExpenses({ batch_id, start_date, end_date });
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/bird-sales', (req, res) => {
  try {
    const { batch_id, start_date, end_date } = req.query;
    const data = birdSalesController.getAllBirdSales({ batch_id, start_date, end_date });
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
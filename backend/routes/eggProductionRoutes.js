const express = require('express');
const router = express.Router();
const eggProductionController = require('../controllers/eggProductionController');
const validators = require('../utils/validators');
const { requireBatch } = require('../middleware/batchMiddleware');

router.get('/', (req, res, next) => {
  const production = eggProductionController.getAllEggProduction(req.query);
  res.json(production);
});

router.get('/:id', (req, res, next) => {
  const production = eggProductionController.getEggProductionById(req.params.id);
  if (!production) {
    return res.status(404).json({ success: false, message: 'Egg production record not found' });
  }
  res.json(production);
});

router.post('/', requireBatch, (req, res, next) => {
  const errors = validators.validateEggProductionRecord(req.body, false);
  if (errors.length > 0) {
    return res.status(400).json({ success: false, message: 'Validation failed', details: errors });
  }
  const result = eggProductionController.createEggProduction(req.body);
  res.status(201).json(result);
});

router.put('/:id', requireBatch, (req, res, next) => {
  const errors = validators.validateEggProductionRecord(req.body, true);
  if (errors.length > 0) {
    return res.status(400).json({ success: false, message: 'Validation failed', details: errors });
  }
  const changes = eggProductionController.updateEggProduction(req.params.id, req.body);
  if (changes === 0) {
    return res.status(404).json({ success: false, message: 'Egg production record not found' });
  }
  res.json({ success: true, message: 'Egg production record updated successfully' });
});

router.delete('/:id', (req, res, next) => {
  const changes = eggProductionController.deleteEggProduction(req.params.id);
  if (changes === 0) {
    return res.status(404).json({ success: false, message: 'Egg production record not found' });
  }
  res.json({ success: true, message: 'Egg production record deleted successfully' });
});

router.get('/summary/totals', (req, res, next) => {
  const totals = eggProductionController.getEggProductionTotals(req.query);
  res.json(totals);
});

module.exports = router;

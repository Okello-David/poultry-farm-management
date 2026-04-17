const express = require('express');
const router = express.Router();
const treatmentController = require('../controllers/treatmentController');
const { requireBatch } = require('../middleware/batchMiddleware');
const validators = require('../utils/validators');

router.get('/', (req, res, next) => {
  const treatments = treatmentController.getAllTreatments(req.query);
  res.json(treatments);
});

router.get('/:id', (req, res, next) => {
  const treatment = treatmentController.getTreatmentById(req.params.id);
  if (!treatment) {
    return res.status(404).json({ success: false, message: 'Treatment record not found' });
  }
  res.json(treatment);
});

router.post('/', requireBatch, (req, res, next) => {
  const { name, cost, treatment_date, notes } = req.body;
  
  if (!name || name.trim() === '') {
    return res.status(400).json({ success: false, message: 'Treatment name is required' });
  }
  if (cost === undefined || cost < 0) {
    return res.status(400).json({ success: false, message: 'Valid cost is required' });
  }
  if (!treatment_date) {
    return res.status(400).json({ success: false, message: 'Date is required' });
  }

  const result = treatmentController.createTreatment(req.body);
  res.status(201).json(result);
});

router.put('/:id', requireBatch, (req, res, next) => {
  const { name, cost, treatment_date, notes } = req.body;
  
  if (!name || name.trim() === '') {
    return res.status(400).json({ success: false, message: 'Treatment name is required' });
  }
  if (cost === undefined || cost < 0) {
    return res.status(400).json({ success: false, message: 'Valid cost is required' });
  }
  if (!treatment_date) {
    return res.status(400).json({ success: false, message: 'Date is required' });
  }

  const changes = treatmentController.updateTreatment(req.params.id, req.body);
  if (changes === 0) {
    return res.status(404).json({ success: false, message: 'Treatment record not found' });
  }
  res.json({ success: true, message: 'Treatment record updated successfully' });
});

router.delete('/:id', (req, res, next) => {
  const changes = treatmentController.deleteTreatment(req.params.id);
  if (changes === 0) {
    return res.status(404).json({ success: false, message: 'Treatment record not found' });
  }
  res.json({ success: true, message: 'Treatment record deleted successfully' });
});

router.get('/summary/totals', (req, res, next) => {
  const totals = treatmentController.getTreatmentTotals(req.query);
  res.json(totals);
});

module.exports = router;
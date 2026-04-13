const express = require('express');
const router = express.Router();
const birdSalesController = require('../controllers/birdSalesController');
const validators = require('../utils/validators');
const { requireBatch } = require('../middleware/batchMiddleware');

router.get('/', (req, res, next) => {
  const sales = birdSalesController.getAllBirdSales(req.query);
  res.json(sales);
});

router.get('/:id', (req, res, next) => {
  const sale = birdSalesController.getBirdSaleById(req.params.id);
  if (!sale) {
    return res.status(404).json({ success: false, message: 'Bird sale record not found' });
  }
  res.json(sale);
});

router.post('/', requireBatch, (req, res, next) => {
  const errors = validators.validateBirdSaleRecord(req.body, false);
  if (errors.length > 0) {
    return res.status(400).json({ success: false, message: 'Validation failed', details: errors });
  }
  const result = birdSalesController.createBirdSale(req.body);
  res.status(201).json(result);
});

router.put('/:id', requireBatch, (req, res, next) => {
  const errors = validators.validateBirdSaleRecord(req.body, true);
  if (errors.length > 0) {
    return res.status(400).json({ success: false, message: 'Validation failed', details: errors });
  }
  const changes = birdSalesController.updateBirdSale(req.params.id, req.body);
  if (changes === 0) {
    return res.status(404).json({ success: false, message: 'Bird sale record not found' });
  }
  res.json({ success: true, message: 'Bird sale record updated successfully' });
});

router.delete('/:id', (req, res, next) => {
  const changes = birdSalesController.deleteBirdSale(req.params.id);
  if (changes === 0) {
    return res.status(404).json({ success: false, message: 'Bird sale record not found' });
  }
  res.json({ success: true, message: 'Bird sale record deleted successfully' });
});

router.get('/summary/totals', (req, res, next) => {
  const totals = birdSalesController.getBirdSalesTotals(req.query);
  res.json(totals);
});

module.exports = router;

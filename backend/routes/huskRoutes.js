const express = require('express');
const router = express.Router();
const huskController = require('../controllers/huskController');
const { requireBatch } = require('../middleware/batchMiddleware');

router.get('/', (req, res, next) => {
  const husks = huskController.getAllHusks(req.query);
  res.json(husks);
});

router.get('/:id', (req, res, next) => {
  const husk = huskController.getHuskById(req.params.id);
  if (!husk) {
    return res.status(404).json({ success: false, message: 'Husk record not found' });
  }
  res.json(husk);
});

router.post('/', requireBatch, (req, res, next) => {
  const { quantity, cost, husks_date, notes } = req.body;
  
  if (!quantity || quantity <= 0) {
    return res.status(400).json({ success: false, message: 'Valid quantity is required' });
  }
  if (cost === undefined || cost < 0) {
    return res.status(400).json({ success: false, message: 'Valid cost is required' });
  }
  if (!husks_date) {
    return res.status(400).json({ success: false, message: 'Date is required' });
  }

  const result = huskController.createHusk(req.body);
  res.status(201).json(result);
});

router.put('/:id', requireBatch, (req, res, next) => {
  const { quantity, cost, husks_date, notes } = req.body;
  
  if (!quantity || quantity <= 0) {
    return res.status(400).json({ success: false, message: 'Valid quantity is required' });
  }
  if (cost === undefined || cost < 0) {
    return res.status(400).json({ success: false, message: 'Valid cost is required' });
  }
  if (!husks_date) {
    return res.status(400).json({ success: false, message: 'Date is required' });
  }

  const changes = huskController.updateHusk(req.params.id, req.body);
  if (changes === 0) {
    return res.status(404).json({ success: false, message: 'Husk record not found' });
  }
  res.json({ success: true, message: 'Husk record updated successfully' });
});

router.delete('/:id', (req, res, next) => {
  const changes = huskController.deleteHusk(req.params.id);
  if (changes === 0) {
    return res.status(404).json({ success: false, message: 'Husk record not found' });
  }
  res.json({ success: true, message: 'Husk record deleted successfully' });
});

router.get('/summary/totals', (req, res, next) => {
  const totals = huskController.getHusksTotals(req.query);
  res.json(totals);
});

module.exports = router;
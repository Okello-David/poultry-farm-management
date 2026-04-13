const express = require('express');
const router = express.Router();
const feedController = require('../controllers/feedController');
const validators = require('../utils/validators');
const { requireBatch } = require('../middleware/batchMiddleware');

router.get('/', (req, res, next) => {
  const feed = feedController.getAllFeed(req.query);
  res.json(feed);
});

router.get('/:id', (req, res, next) => {
  const feed = feedController.getFeedById(req.params.id);
  if (!feed) {
    return res.status(404).json({ success: false, message: 'Feed record not found' });
  }
  res.json(feed);
});

router.post('/', requireBatch, (req, res, next) => {
  const errors = validators.validateFeedRecord(req.body, false);
  if (errors.length > 0) {
    return res.status(400).json({ success: false, message: 'Validation failed', details: errors });
  }
  const result = feedController.createFeed(req.body);
  res.status(201).json(result);
});

router.put('/:id', requireBatch, (req, res, next) => {
  const errors = validators.validateFeedRecord(req.body, true);
  if (errors.length > 0) {
    return res.status(400).json({ success: false, message: 'Validation failed', details: errors });
  }
  const changes = feedController.updateFeed(req.params.id, req.body);
  if (changes === 0) {
    return res.status(404).json({ success: false, message: 'Feed record not found' });
  }
  res.json({ success: true, message: 'Feed record updated successfully' });
});

router.delete('/:id', (req, res, next) => {
  const changes = feedController.deleteFeed(req.params.id);
  if (changes === 0) {
    return res.status(404).json({ success: false, message: 'Feed record not found' });
  }
  res.json({ success: true, message: 'Feed record deleted successfully' });
});

router.get('/summary/totals', (req, res, next) => {
  const totals = feedController.getFeedTotals(req.query);
  res.json(totals);
});

module.exports = router;

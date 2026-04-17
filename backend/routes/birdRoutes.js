const express = require('express');
const router = express.Router();
const birdController = require('../controllers/birdController');
const validators = require('../utils/validators');
const { requireBatch } = require('../middleware/batchMiddleware');

router.get('/', (req, res, next) => {
  const { batch_id } = req.query;
  const birds = birdController.getAllBirds(batch_id);
  res.json(birds);
});

router.get('/:id', (req, res, next) => {
  const bird = birdController.getBirdById(req.params.id);
  if (!bird) {
    return res.status(404).json({ success: false, message: 'Record not found' });
  }
  res.json(bird);
});

router.post('/', requireBatch, (req, res, next) => {
  const errors = validators.validateBirdRecord(req.body, false);
  if (errors.length > 0) {
    return res.status(400).json({ success: false, message: 'Validation failed', details: errors });
  }
  const result = birdController.createBird(req.body);
  res.status(201).json(result);
});

router.put('/:id', requireBatch, (req, res, next) => {
  const errors = validators.validateBirdRecord(req.body, true);
  if (errors.length > 0) {
    return res.status(400).json({ success: false, message: 'Validation failed', details: errors });
  }
  const changes = birdController.updateBird(req.params.id, req.body);
  if (changes === 0) {
    return res.status(404).json({ success: false, message: 'Record not found' });
  }
  res.json({ success: true, message: 'Bird record updated successfully' });
});

router.delete('/:id', (req, res, next) => {
  const changes = birdController.deleteBird(req.params.id);
  if (changes === 0) {
    return res.status(404).json({ success: false, message: 'Record not found' });
  }
  res.json({ success: true, message: 'Bird record deleted successfully' });
});

router.get('/summary/current', (req, res, next) => {
  const { batch_id } = req.query;
  const summary = birdController.getBirdSummary(batch_id);
  res.json(summary);
});

module.exports = router;

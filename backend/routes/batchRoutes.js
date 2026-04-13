const express = require('express');
const router = express.Router();
const batchController = require('../controllers/batchController');

router.get('/', (req, res, next) => {
  const batches = batchController.getAllBatches();
  res.json(batches);
});

router.get('/:id', (req, res, next) => {
  const batch = batchController.getBatchById(req.params.id);
  if (!batch) {
    return res.status(404).json({ success: false, message: 'Batch not found' });
  }
  res.json(batch);
});

router.post('/', (req, res, next) => {
  const { name, description } = req.body;
  if (!name) {
    return res.status(400).json({ success: false, message: 'Batch name is required' });
  }
  const result = batchController.createBatch({ name, description });
  res.status(201).json(result);
});

router.put('/:id', (req, res, next) => {
  const { name, description } = req.body;
  if (!name) {
    return res.status(400).json({ success: false, message: 'Batch name is required' });
  }
  const changes = batchController.updateBatch(req.params.id, { name, description });
  if (changes === 0) {
    return res.status(404).json({ success: false, message: 'Batch not found' });
  }
  res.json({ success: true, message: 'Batch updated successfully' });
});

router.delete('/:id', (req, res, next) => {
  const changes = batchController.deleteBatch(req.params.id);
  if (changes === 0) {
    return res.status(404).json({ success: false, message: 'Batch not found' });
  }
  res.json({ success: true, message: 'Batch deleted successfully' });
});

module.exports = router;
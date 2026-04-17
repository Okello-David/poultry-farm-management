const db = require('../models/database');

const validateBatch = (req, res, next) => {
  const batch_id = req.body?.batch_id || req.params?.batch_id || req.query?.batch_id;
  
  if (!batch_id) {
    console.log('[BATCH] No batch_id provided:', req.method, req.path);
    return res.status(400).json({
      success: false,
      error: 'BATCH_REQUIRED',
      message: 'No batch selected. Please select a batch before performing this operation.'
    });
  }

  const batch = db.prepare('SELECT id, name FROM batches WHERE id = ?').get(batch_id);
  
  if (!batch) {
    console.log('[BATCH] Invalid batch:', req.method, req.path, 'batch_id:', batch_id);
    return res.status(400).json({
      success: false,
      error: 'INVALID_BATCH',
      message: 'The selected batch does not exist. Please refresh and select a valid batch.'
    });
  }

  console.log('[BATCH] Ok:', req.method, req.path, 'batch:', batch.name);
  req.validBatch = batch;
  next();
};

const validateBatchOptional = (req, res, next) => {
  const batch_id = req.body?.batch_id || req.params?.batch_id || req.query?.batch_id;
  
  if (!batch_id) {
    return next();
  }

  const batch = db.prepare('SELECT id, name FROM batches WHERE id = ?').get(batch_id);
  
  if (!batch) {
    console.log('[BATCH] Invalid batch (optional):', req.method, req.path, 'batch_id:', batch_id);
    return res.status(400).json({
      success: false,
      error: 'INVALID_BATCH',
      message: 'The selected batch does not exist. Please refresh and select a valid batch.'
    });
  }

  req.validBatch = batch;
  next();
};

const requireBatch = (req, res, next) => {
  const batch_id = req.body?.batch_id;
  
  if (!batch_id) {
    console.log('[BATCH] Missing batch_id:', req.method, req.path);
    return res.status(400).json({
      success: false,
      error: 'BATCH_REQUIRED',
      message: 'batch_id is required. Please select a batch before saving data.'
    });
  }

  const batch = db.prepare('SELECT id, name FROM batches WHERE id = ?').get(batch_id);
  
  if (!batch) {
    console.log('[BATCH] Invalid batch:', req.method, req.path, 'batch_id:', batch_id);
    return res.status(400).json({
      success: false,
      error: 'INVALID_BATCH',
      message: `Batch with ID ${batch_id} does not exist. Please refresh the page and select a valid batch.`
    });
  }

  console.log('[BATCH] Validated:', req.method, req.path, 'batch:', batch.name);
  next();
};

module.exports = {
  validateBatch,
  validateBatchOptional,
  requireBatch
};
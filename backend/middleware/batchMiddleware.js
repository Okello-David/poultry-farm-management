const db = require('../models/database');

// Confirms the request names a batch, and that the batch belongs to the caller.
//
// Two things changed here. The ownership check is new: previously any
// authenticated user could write records into any other user's batch simply by
// sending its id. And the existence check now actually works — it relied on
// `.get()` returning a falsy value for "no row", but the data layer used to
// return `{}`, so every batch_id passed validation, including ones that did not
// exist.
//
// validateBatch and validateBatchOptional used to live here too. Neither was
// ever imported anywhere, and both were near-duplicates of this function.
const requireBatch = (req, res, next) => {
  const batch_id = req.body?.batch_id;

  if (!batch_id) {
    return res.status(400).json({
      success: false,
      error: 'BATCH_REQUIRED',
      message: 'No batch selected. Please select a batch before saving data.'
    });
  }

  const batch = db.prepare(
    'SELECT id, name FROM batches WHERE id = ? AND user_id = ?'
  ).get(batch_id, req.user.userId);

  // A batch owned by someone else is reported as missing rather than forbidden,
  // so the response cannot be used to discover which batch ids exist.
  if (!batch) {
    return res.status(400).json({
      success: false,
      error: 'INVALID_BATCH',
      message: 'That batch does not exist. Please refresh the page and select a valid batch.'
    });
  }

  req.validBatch = batch;
  next();
};

module.exports = {
  requireBatch
};

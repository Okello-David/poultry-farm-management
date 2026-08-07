// The tenant boundary, expressed once.
//
// Every repository and service takes a `filters` object and every one of them
// requires `farm_id` — `buildFilter` throws without it rather than silently
// returning another farm's rows. This is the single place a request turns into
// that object, so there is one line to audit rather than fourteen.

/**
 * Filters for the report services (analytics, financial, recommendations).
 *
 * A whitelist, not a spread of req.query: these services pass the object
 * through to several repositories, and an attacker-supplied key that happened
 * to collide with a filter name would otherwise reach a query builder.
 */
const serviceFilters = (req) => {
  const { batch_id: batchId } = req.query;

  // Rejected here rather than deeper down, so `?batch_id=abc` is a 400 on every
  // endpoint. The report services look the flock up by id and would otherwise
  // report "flock not found" — a 404 that reads as "you deleted it" when the
  // real answer is that the request was malformed. buildFilter already returns
  // 400 for the list endpoints; this makes the two agree.
  if (batchId !== undefined && batchId !== '' && !/^\d+$/.test(String(batchId))) {
    const error = new Error('batch_id must be a whole number');
    error.statusCode = 400;
    throw error;
  }

  return {
    farm_id: req.farmId,
    batch_id: batchId,
    start_date: req.query.start_date,
    end_date: req.query.end_date
  };
};

module.exports = { serviceFilters };

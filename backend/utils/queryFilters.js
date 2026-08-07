// One filter builder for every table.
//
// This replaced fourteen hand-written copies that had drifted apart. Three of
// them interpolated request values straight into SQL (an injection hole), and
// four applied one table's date column to a different table, which silently
// returned zero rows and made money disappear from reports. Both classes of bug
// become impossible when there is a single builder and the date column is a
// required argument.

/**
 * Build a parameterized WHERE clause from the standard record filters.
 *
 * @param {object} filters      Usually req.query plus farm_id.
 * @param {string} dateColumn   The date column *on the table being queried*.
 * @param {object} [options]
 * @param {boolean} [options.batchScoped=true]  false for tables with no batch_id.
 * @param {boolean} [options.farmScoped=true]   false only for deliberately global queries.
 * @param {string} [options.alias]              Table alias to qualify columns with.
 * @returns {{ where: string, params: Array }} `where` is '' or 'WHERE ...'.
 */
function buildFilter(filters, dateColumn, options = {}) {
  const { batchScoped = true, farmScoped = true, alias } = options;
  const { batch_id, start_date, end_date, farm_id } = filters || {};

  // Qualify columns when the query joins. Passing an alias is how callers get
  // `c.farm_id` instead of an ambiguous `farm_id` — previously done by running a
  // regex over the generated SQL, which is exactly the kind of string surgery
  // that breaks the first time a column name appears somewhere unexpected.
  const column = (name) => (alias ? `${alias}.${name}` : name);

  const conditions = [];
  const params = [];

  // Fail closed. If a caller forgets the tenant filter, the request errors
  // rather than silently returning every farm's rows — which is what the whole
  // application did before ownership existed. Opting out requires spelling out
  // `{ farmScoped: false }` at the call site.
  if (farmScoped) {
    const numericFarmId = Number(farm_id);
    if (!Number.isInteger(numericFarmId) || numericFarmId <= 0) {
      throw new Error(
        'buildFilter: farm_id is required. Pass the authenticated farm, or set ' +
        '{ farmScoped: false } if this query is deliberately global.'
      );
    }
    conditions.push(`${column('farm_id')} = ?`);
    params.push(numericFarmId);
  }

  if (batchScoped && batch_id !== undefined && batch_id !== null && batch_id !== '') {
    const numericBatchId = Number(batch_id);
    // Reject rather than bind NaN. A malformed batch_id is a client error, and
    // silently matching zero rows would look like "this flock has no data".
    if (!Number.isInteger(numericBatchId) || numericBatchId <= 0) {
      const error = new Error('batch_id must be a positive integer');
      error.statusCode = 400;
      throw error;
    }
    conditions.push(`${column('batch_id')} = ?`);
    params.push(numericBatchId);
  }

  if (start_date) {
    conditions.push(`${column(dateColumn)} >= ?`);
    params.push(start_date);
  }

  if (end_date) {
    conditions.push(`${column(dateColumn)} <= ?`);
    params.push(end_date);
  }

  return {
    where: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '',
    params
  };
}

// The date column each table filters on. Naming them in one place makes a
// mismatch obvious in review; passing the wrong one used to produce silent zeros.
const DATE_COLUMNS = {
  batches: 'start_date',
  bird_events: 'event_date',
  health_observations: 'observed_on',
  egg_collections: 'collected_on',
  sales: 'sale_date',
  costs: 'incurred_on'
};

module.exports = {
  buildFilter,
  DATE_COLUMNS
};

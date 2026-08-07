// Safe partial updates.
//
// Every update function used to destructure the full column set and write all of
// it. Fields the client omitted arrived as `undefined`, were normalised to NULL
// by the data layer, and overwrote existing values — so
// `PUT /api/feed/1 {"cost": 50}` silently erased feed_type, quantity_kg and
// feed_date. The validators made this reachable by skipping required-field
// checks whenever isUpdate was true.
//
// The fix is read-merge-write: load the current row, overlay only the keys the
// client actually sent, and write the merged result. Omitted fields keep their
// stored values, and derived columns (total_revenue, trays_count) can be
// recomputed from the merged state rather than from a half-empty payload.

/**
 * Overlay a client patch onto the stored row.
 *
 * Only keys that are present in `patch` AND listed in `columns` are applied, so
 * a client cannot write to id, batch_id or created_at by including them.
 * `null` is a legitimate value (clearing a note); `undefined` means "not sent".
 *
 * @param {object} existing  The current row, as loaded from the database.
 * @param {object} patch     The client-supplied fields.
 * @param {string[]} columns The columns this resource allows updating.
 * @returns {object} The merged column values.
 */
function mergeDefined(existing, patch, columns) {
  const merged = {};
  for (const column of columns) {
    const supplied = patch && Object.prototype.hasOwnProperty.call(patch, column)
      && patch[column] !== undefined;
    merged[column] = supplied ? patch[column] : existing[column];
  }
  return merged;
}

/**
 * Build a parameterized UPDATE for the given columns.
 *
 * @returns {{ sql: string, params: Array }}
 */
function buildUpdate(table, values, columns, id) {
  const assignments = columns.map(column => `${column} = ?`);
  const params = columns.map(column => values[column]);
  params.push(id);

  return {
    sql: `UPDATE ${table} SET ${assignments.join(', ')} WHERE id = ?`,
    params
  };
}

/**
 * The whole read-merge-write cycle for a simple resource.
 *
 * Returns 0 when the row does not exist, which is what the routes already check
 * to produce a 404.
 *
 * @param {object} db
 * @param {object} options
 * @param {string} options.table
 * @param {string[]} options.columns   Updatable columns.
 * @param {number|string} options.id
 * @param {object} options.patch       Client-supplied fields.
 * @param {function} [options.derive]  (merged) => extra column values to write.
 * @param {string} [options.scopeColumn='farm_id']  Tenant column.
 * @param {number} options.scopeValue  Tenant id. Both the read and the write are
 *                                     scoped to it, so another tenant's row is
 *                                     indistinguishable from a missing one.
 * @param {object} [options.stamp]     Audit columns written alongside the update.
 * @returns {number} rows changed
 */
function applyUpdate(db, {
  table, columns, id, patch, derive,
  scopeColumn = 'farm_id', scopeValue, stamp
}) {
  if (!Number.isInteger(Number(scopeValue)) || Number(scopeValue) <= 0) {
    throw new Error(`applyUpdate: ${scopeColumn} is required for ${table}`);
  }

  const existing = db.prepare(
    `SELECT * FROM ${table} WHERE id = ? AND ${scopeColumn} = ?`
  ).get(id, scopeValue);
  if (!existing) return 0;

  const merged = mergeDefined(existing, patch, columns);
  const derived = derive ? derive(merged, existing) : {};
  const audit = stamp || {};
  const values = { ...merged, ...derived, ...audit };
  const writeColumns = [...columns, ...Object.keys(derived), ...Object.keys(audit)];

  const { sql, params } = buildUpdate(table, values, writeColumns, id);
  // The tenant column is repeated in the WHERE so the write cannot outrun the
  // check above.
  const scopedSql = `${sql} AND ${scopeColumn} = ?`;
  return db.prepare(scopedSql).run(...params, scopeValue).changes;
}

module.exports = {
  mergeDefined,
  buildUpdate,
  applyUpdate
};

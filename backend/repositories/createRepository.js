const db = require('../models/database');
const { buildFilter, DATE_COLUMNS } = require('../utils/queryFilters');
const { applyUpdate } = require('../utils/updateBuilder');

// One CRUD implementation for every record table.
//
// There used to be seven repositories implementing getAll/getById/create/update/
// delete/getTotals against different tables with the same structure and no
// shared base — so every cross-cutting concern (tenant scoping, audit stamps,
// soft delete) had to be added seven times, and would be missed at least once.
//
// Resources with derived columns or extra filters pass hooks rather than
// reimplementing the whole thing.

/**
 * @param {object} config
 * @param {string} config.table
 * @param {string[]} config.insertColumns    Columns accepted on create.
 * @param {string[]} config.updateColumns    Columns accepted on update.
 * @param {string} [config.orderBy]          Defaults to the date column, newest first.
 * @param {function} [config.derive]         (merged) => extra columns to write.
 * @param {function} [config.extraFilter]    (filters) => { sql, params } appended to WHERE.
 */
function createRepository(config) {
  const {
    table,
    insertColumns,
    updateColumns,
    derive,
    extraFilter,
    orderBy
  } = config;

  const dateColumn = DATE_COLUMNS[table];
  const defaultOrder = orderBy || `${dateColumn} DESC, id DESC`;

  const scopedWhere = (filters) => {
    const { where, params } = buildFilter(filters, dateColumn);
    if (!extraFilter) return { where, params };

    const extra = extraFilter(filters);
    if (!extra || !extra.sql) return { where, params };

    return {
      where: where ? `${where} AND ${extra.sql}` : `WHERE ${extra.sql}`,
      params: [...params, ...extra.params]
    };
  };

  return {
    table,
    dateColumn,

    getAll(filters) {
      const { where, params } = scopedWhere(filters);
      return db.prepare(
        `SELECT * FROM ${table} ${where} ORDER BY ${defaultOrder}`
      ).all(...params);
    },

    getById(id, farmId) {
      return db.prepare(
        `SELECT * FROM ${table} WHERE id = ? AND farm_id = ?`
      ).get(id, farmId);
    },

    create(data) {
      const columns = insertColumns.filter(column =>
        data[column] !== undefined && data[column] !== null
      );
      // farm_id and the audit stamp are never optional.
      const required = ['farm_id', 'created_by'].filter(column =>
        !columns.includes(column) && data[column] !== undefined
      );
      const all = [...new Set([...columns, ...required])];

      const placeholders = all.map(() => '?').join(', ');
      const values = all.map(column => data[column]);

      const result = db.prepare(
        `INSERT INTO ${table} (${all.join(', ')}) VALUES (${placeholders})`
      ).run(...values);

      return { id: result.lastInsertRowid };
    },

    // Read-merge-write, so omitted fields keep their stored values instead of
    // being nulled — the data-loss bug that made every partial edit destructive.
    update(id, patch, farmId, userId) {
      return applyUpdate(db, {
        table,
        columns: updateColumns,
        id,
        patch,
        derive,
        scopeColumn: 'farm_id',
        scopeValue: farmId,
        stamp: { updated_at: new Date().toISOString(), updated_by: userId }
      });
    },

    remove(id, farmId) {
      return db.prepare(
        `DELETE FROM ${table} WHERE id = ? AND farm_id = ?`
      ).run(id, farmId).changes;
    },

    count(filters) {
      const { where, params } = scopedWhere(filters);
      return db.prepare(
        `SELECT COUNT(*) as count FROM ${table} ${where}`
      ).get(...params).count;
    }
  };
}

module.exports = { createRepository };

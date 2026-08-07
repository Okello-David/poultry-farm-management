const { isProduction } = require('../config');

// A constraint violation is the caller sending data the schema refuses — a 4xx,
// not a server fault. Foreign keys and CHECK constraints were never enforced
// before `PRAGMA foreign_keys = ON`, so every one of these surfaced as a 500:
// a farmer entering the same day's eggs twice got "Internal server error" for
// what is an ordinary, expected mistake.
//
// Keyed on SQLite's extended result codes, which better-sqlite3 puts on
// `err.code` of the original error (preserved as `cause` by the query wrapper).
const CONSTRAINT_RESPONSES = {
  SQLITE_CONSTRAINT_UNIQUE: [409, 'A record already exists for that flock and date.'],
  SQLITE_CONSTRAINT_PRIMARYKEY: [409, 'A record with that identifier already exists.'],
  SQLITE_CONSTRAINT_FOREIGNKEY: [400, 'That flock, category or contact does not exist.'],
  SQLITE_CONSTRAINT_CHECK: [400, 'One of the values is outside the allowed range.'],
  SQLITE_CONSTRAINT_NOTNULL: [400, 'A required field is missing.'],
  // SQLite reports an ON DELETE RESTRICT violation as _TRIGGER, not _FOREIGNKEY.
  // It means the row is still referenced — a conflict, not a malformed request.
  SQLITE_CONSTRAINT_TRIGGER: [409, 'That record is still used by other records.']
};

const constraintResponse = (err) => {
  const code = err.cause && err.cause.code;
  if (!code) return null;
  if (CONSTRAINT_RESPONSES[code]) return CONSTRAINT_RESPONSES[code];
  // RESTRICT, and any future SQLITE_CONSTRAINT_* variant: still the caller's
  // fault, so 400 rather than falling through to 500.
  if (code.startsWith('SQLITE_CONSTRAINT')) {
    return [400, 'That change conflicts with existing records.'];
  }
  return null;
};

const errorHandler = (err, req, res, next) => {
  console.error(`Error on ${req.method} ${req.originalUrl}:`, err.message);
  if (err.sql) console.error('  SQL:', err.sql);
  if (!isProduction && err.stack) console.error(err.stack);

  const statusCode = err.statusCode || 500;
  const message = err.message || 'Internal server error';

  // A failed query is a server fault, and its message names tables and columns.
  // Log it in full above, but tell the client only that the request failed.
  if (err.name === 'DatabaseError') {
    const constraint = constraintResponse(err);
    if (constraint) {
      const [status, clientMessage] = constraint;
      return res.status(status).json({ success: false, message: clientMessage });
    }

    return res.status(500).json({
      success: false,
      message: isProduction
        ? 'A database error occurred. Please try again.'
        : message
    });
  }

  if (err.name === 'ValidationError' && err.errors) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      details: err.errors
    });
  }

  if (err.name === 'JsonWebTokenError') {
    return res.status(401).json({
      success: false,
      message: 'Invalid token'
    });
  }

  if (err.name === 'TokenExpiredError') {
    return res.status(401).json({
      success: false,
      message: 'Token expired'
    });
  }

  res.status(statusCode).json({
    success: false,
    message: statusCode >= 500 && isProduction ? 'Internal server error' : message
  });
};

const notFoundHandler = (req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found'
  });
};

module.exports = {
  errorHandler,
  notFoundHandler
};

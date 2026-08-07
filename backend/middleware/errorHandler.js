const { isProduction } = require('../config');

const errorHandler = (err, req, res, next) => {
  console.error(`Error on ${req.method} ${req.originalUrl}:`, err.message);
  if (err.sql) console.error('  SQL:', err.sql);
  if (!isProduction && err.stack) console.error(err.stack);

  const statusCode = err.statusCode || 500;
  const message = err.message || 'Internal server error';

  // A failed query is a server fault, and its message names tables and columns.
  // Log it in full above, but tell the client only that the request failed.
  if (err.name === 'DatabaseError') {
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

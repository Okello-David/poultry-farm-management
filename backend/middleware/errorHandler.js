const errorHandler = (err, req, res, next) => {
  console.error('[ERROR]', new Date().toISOString());
  console.error('  Path:', req.method, req.path);
  console.error('  Message:', err.message);
  if (err.stack) {
    console.error('  Stack:', err.stack.split('\n').slice(0, 3).join('\n'));
  }

  const statusCode = err.statusCode || 500;
  const message = err.message || 'Internal server error';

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
    message: message
  });
};

const notFoundHandler = (req, res) => {
  console.warn('[WARN]', new Date().toISOString(), 'Route not found:', req.method, req.path);
  res.status(404).json({
    success: false,
    message: 'Route not found'
  });
};

module.exports = {
  errorHandler,
  notFoundHandler
};

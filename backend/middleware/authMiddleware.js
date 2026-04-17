const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'poultry-farm-secret-key';

const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    console.log('[AUTH] No token provided:', req.method, req.path);
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      console.log('[AUTH] Token invalid:', req.method, req.path, err.message);
      return res.status(403).json({ error: 'Invalid or expired token' });
    }
    console.log('[AUTH] Ok:', req.method, req.path, 'user:', user.email || user.id);
    req.user = user;
    next();
  });
};

module.exports = {
  authenticateToken
};

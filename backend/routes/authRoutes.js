const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const validators = require('../utils/validators');
const db = require('../models/database');
const { authenticateToken } = require('../middleware/authMiddleware');

router.post('/register', (req, res, next) => {
  const errors = validators.validateUserRegistration(req.body);
  if (errors.length > 0) {
    return res.status(400).json({ success: false, message: 'Validation failed', details: errors });
  }
  authController.register(req, res, next);
});

router.post('/login', (req, res, next) => {
  const errors = validators.validateUserLogin(req.body);
  if (errors.length > 0) {
    return res.status(400).json({ success: false, message: 'Validation failed', details: errors });
  }
  authController.login(req, res, next);
});

// Token verification lives in authenticateToken; this route only confirms the
// user still exists, so a deleted account cannot keep using a valid token.
router.post('/validate', authenticateToken, (req, res) => {
  const dbUser = db.prepare('SELECT id, name, email FROM users WHERE id = ?').get(req.user.userId);

  if (!dbUser) {
    return res.status(401).json({ valid: false, message: 'User not found' });
  }

  res.json({ valid: true, user: dbUser });
});

module.exports = router;

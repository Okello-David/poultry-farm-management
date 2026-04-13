const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const validators = require('../utils/validators');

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

router.post('/validate', (req, res) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  
  if (!token) {
    return res.status(401).json({ valid: false, message: 'No token provided' });
  }
  
  const JWT_SECRET = process.env.JWT_SECRET || 'poultry-farm-secret-key';
  const jwt = require('jsonwebtoken');
  
  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(401).json({ valid: false, message: 'Invalid or expired token' });
    }
    
    const db = require('../models/database');
    const dbUser = db.prepare('SELECT id, name, email FROM users WHERE id = ?').get(user.userId);
    
    if (!dbUser) {
      return res.status(401).json({ valid: false, message: 'User not found' });
    }
    
    return res.json({ valid: true, user: dbUser });
  });
});

module.exports = router;

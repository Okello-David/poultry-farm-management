const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../models/database');

const JWT_SECRET = process.env.JWT_SECRET || 'poultry-farm-secret-key';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

const register = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;

    console.log('[REGISTER] Request body:', { name, email, password: password ? '[PROVIDED]' : undefined });

    const checkResult = db.prepare('SELECT id, email FROM users WHERE email = ?').get(email);
    
    if (checkResult && checkResult.email) {
      return res.status(400).json({ success: false, message: 'Email already registered' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    console.log('[REGISTER] Password hashed successfully, length:', hashedPassword.length);

    const result = db.prepare(
      'INSERT INTO users (name, email, password) VALUES (?, ?, ?)'
    ).run(name || email.split('@')[0], email, hashedPassword);

    console.log('[REGISTER] User inserted, id:', result.lastInsertRowid);

    const token = jwt.sign({ userId: result.lastInsertRowid, email }, JWT_SECRET, {
      expiresIn: JWT_EXPIRES_IN
    });
    console.log('[REGISTER] Success: User', result.lastInsertRowid, 'registered with email', email);

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      token,
      user: { id: result.lastInsertRowid, name: name || email.split('@')[0], email }
    });
  } catch (error) {
    next(error);
  }
};

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    console.log('[LOGIN] Request body:', { email, password: password ? '[PROVIDED]' : undefined });

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password required' });
    }

    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    console.log('[LOGIN] Fetched user:', user ? { id: user.id, email: user.email, hasPassword: !!user.password } : 'User not found');

    if (!user) {
      return res.status(401).json({ success: false, message: 'User not found' });
    }

    if (!user.password) {
      return res.status(401).json({ success: false, message: 'User not found' });
    }

    const isValidPassword = await bcrypt.compare(password, user.password);
    console.log('[LOGIN] Password comparison result:', isValidPassword);

    if (!isValidPassword) {
      return res.status(401).json({ success: false, message: 'Incorrect password' });
    }

    const token = jwt.sign({ userId: user.id, email: user.email }, JWT_SECRET, {
      expiresIn: JWT_EXPIRES_IN
    });
    console.log('[LOGIN] Success: User', user.id, 'authenticated, token generated');

    res.json({
      success: true,
      message: 'Login successful',
      token,
      user: { id: user.id, name: user.name || email.split('@')[0], email: user.email }
    });
  } catch (error) {
    console.error('[LOGIN] Error:', error.message);
    next(error);
  }
};

module.exports = {
  register,
  login
};

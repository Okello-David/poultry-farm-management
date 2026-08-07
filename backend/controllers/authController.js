const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../models/database');
const { JWT_SECRET, JWT_EXPIRES_IN, REGISTRATION_MODE } = require('../config');

const registrationIsAllowed = () => {
  if (REGISTRATION_MODE === 'open') return true;
  if (REGISTRATION_MODE === 'closed') return false;

  const existing = db.prepare('SELECT COUNT(*) as count FROM users').get();
  return (existing.count || 0) === 0;
};

const register = async (req, res, next) => {
  try {
    if (!registrationIsAllowed()) {
      return res.status(403).json({
        success: false,
        message: 'Registration is closed. Ask the farm owner to create an account for you.'
      });
    }

    const { name, email, password } = req.body;

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);

    if (existing) {
      return res.status(400).json({ success: false, message: 'Email already registered' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const result = db.prepare(
      'INSERT INTO users (name, email, password) VALUES (?, ?, ?)'
    ).run(name || email.split('@')[0], email, hashedPassword);

    const token = jwt.sign({ userId: result.lastInsertRowid, email }, JWT_SECRET, {
      expiresIn: JWT_EXPIRES_IN
    });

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

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password required' });
    }

    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);

    // One message for both "no such user" and "wrong password". Distinguishing
    // them turns the login form into an oracle for which emails have accounts.
    const INVALID_CREDENTIALS = { success: false, message: 'Incorrect email or password' };

    if (!user || !user.password) {
      // Spend comparable time to the success path so response timing does not
      // reveal whether the account exists.
      await bcrypt.compare(password, '$2a$10$invalidsaltinvalidsaltinvalidsaltinvalidsaltinvalidsalt.');
      return res.status(401).json(INVALID_CREDENTIALS);
    }

    const isValidPassword = await bcrypt.compare(password, user.password);

    if (!isValidPassword) {
      return res.status(401).json(INVALID_CREDENTIALS);
    }

    const token = jwt.sign({ userId: user.id, email: user.email }, JWT_SECRET, {
      expiresIn: JWT_EXPIRES_IN
    });

    res.json({
      success: true,
      message: 'Login successful',
      token,
      user: { id: user.id, name: user.name || email.split('@')[0], email: user.email }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  register,
  login
};

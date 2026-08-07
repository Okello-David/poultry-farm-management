const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const repos = require('../repositories');
const { JWT_SECRET, JWT_EXPIRES_IN, REGISTRATION_MODE } = require('../config');

const registrationIsAllowed = () => {
  if (REGISTRATION_MODE === 'open') return true;
  if (REGISTRATION_MODE === 'closed') return false;

  return repos.users.count() === 0;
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

    if (repos.users.findByEmail(email)) {
      return res.status(400).json({ success: false, message: 'Email already registered' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const displayName = name || email.split('@')[0];

    // Every record is scoped to a farm, so an account without one can read and
    // write nothing — it 403s NO_FARM on every route. Registration therefore
    // creates the farm too, and makes the registrant its owner.
    //
    // The default name matches migration 003's backfill exactly, so accounts
    // created before and after the restructure are indistinguishable.
    const { userId, farmId } = repos.users.createWithFarm({
      name: displayName,
      email,
      passwordHash: hashedPassword,
      farmName: req.body.farm_name || `${displayName}'s Farm`
    });

    const token = jwt.sign({ userId, email }, JWT_SECRET, {
      expiresIn: JWT_EXPIRES_IN
    });

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      token,
      user: { id: userId, name: displayName, email },
      farm: { id: farmId, name: req.body.farm_name || `${displayName}'s Farm` }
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

    const user = repos.users.findByEmail(email);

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

require('dotenv').config();

const crypto = require('crypto');
const path = require('path');

const NODE_ENV = process.env.NODE_ENV || 'development';
const isProduction = NODE_ENV === 'production';

// The JWT secret is the only thing standing between a stranger and every record
// in the database. It must never have a hardcoded fallback: a default that lives
// in the repository is a default anyone can forge tokens with.
//
// In production we refuse to start without one. In development we mint a random
// secret per boot, so local work needs no setup and no usable secret ever exists
// in the source tree. The cost is that dev tokens do not survive a restart.
function resolveJwtSecret() {
  const secret = process.env.JWT_SECRET;

  if (secret && secret.trim().length >= 32) {
    return secret;
  }

  if (secret && secret.trim().length > 0) {
    throw new Error(
      'JWT_SECRET is too short. Use at least 32 characters, e.g. `openssl rand -base64 48`.'
    );
  }

  if (isProduction) {
    throw new Error(
      'JWT_SECRET is not set. Refusing to start in production: without it, tokens ' +
      'would be signed with a guessable key and anyone could impersonate any user. ' +
      'Generate one with `openssl rand -base64 48`.'
    );
  }

  console.warn(
    '[config] JWT_SECRET is not set. Generating a random development secret; ' +
    'existing sessions will not survive a restart. Set JWT_SECRET in .env to keep them.'
  );
  return crypto.randomBytes(48).toString('base64');
}

// Comma-separated list, e.g. "https://farm.example.com,https://www.farm.example.com".
// Empty in development means "reflect the request origin", which keeps Vite's dev
// server working without listing its port here.
function resolveCorsOrigins() {
  const raw = process.env.CORS_ORIGINS;
  if (!raw || raw.trim() === '') {
    if (isProduction) {
      throw new Error(
        'CORS_ORIGINS is not set. Refusing to start in production: an open CORS ' +
        'policy lets any website make authenticated requests on a user\'s behalf. ' +
        'Set it to your site origin, e.g. https://farm.example.com'
      );
    }
    return true;
  }
  return raw.split(',').map(origin => origin.trim()).filter(Boolean);
}

// Registration was public and unauthenticated: anyone who could reach the URL
// could create an account. Combined with the (now fixed) absence of ownership
// scoping, that exposed the farm's entire financial history to the internet.
//
// 'first-user-only' is the default and the right setting for a single farm: the
// owner registers once, and the endpoint closes behind them. Set to 'open' only
// if you genuinely want public sign-up.
const REGISTRATION_MODE = process.env.REGISTRATION_MODE || 'first-user-only';

const VALID_REGISTRATION_MODES = ['open', 'first-user-only', 'closed'];
if (!VALID_REGISTRATION_MODES.includes(REGISTRATION_MODE)) {
  throw new Error(
    `REGISTRATION_MODE must be one of ${VALID_REGISTRATION_MODES.join(', ')} ` +
    `(got "${REGISTRATION_MODE}")`
  );
}

module.exports = {
  NODE_ENV,
  isProduction,
  REGISTRATION_MODE,
  PORT: parseInt(process.env.PORT, 10) || 5000,
  DB_PATH: process.env.DB_PATH || path.join(__dirname, 'poultry_farm.db'),
  JWT_SECRET: resolveJwtSecret(),
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  CORS_ORIGINS: resolveCorsOrigins(),
  JSON_BODY_LIMIT: process.env.JSON_BODY_LIMIT || '100kb'
};

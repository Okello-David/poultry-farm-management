const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const config = require('./config');
const { initDB } = require('./models/database');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');

const authRoutes = require('./routes/authRoutes');
const { authenticateToken } = require('./middleware/authMiddleware');
const birdRoutes = require('./routes/birdRoutes');
const feedRoutes = require('./routes/feedRoutes');
const treatmentRoutes = require('./routes/treatmentRoutes');
const huskRoutes = require('./routes/huskRoutes');
const expenseRoutes = require('./routes/expenseRoutes');
const eggProductionRoutes = require('./routes/eggProductionRoutes');
const birdSalesRoutes = require('./routes/birdSalesRoutes');
const financialRoutes = require('./routes/financialRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');
const recommendationsRoutes = require('./routes/recommendationsRoutes');
const alertsRoutes = require('./routes/alertsRoutes');
const batchRoutes = require('./routes/batchRoutes');

const app = express();
const PORT = config.PORT;

// Behind nginx/ALB, so req.ip must come from X-Forwarded-For or the rate limiter
// would see every request as originating from the proxy and throttle all users
// together. `1` = trust exactly one hop.
app.set('trust proxy', 1);

app.use(helmet());
app.use(cors({ origin: config.CORS_ORIGINS, credentials: true }));
app.use(express.json({ limit: config.JSON_BODY_LIMIT }));

// Credential endpoints are the one place an attacker gets unlimited free guesses,
// so they are limited far more tightly than the rest of the API.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: { success: false, message: 'Too many attempts. Please try again in 15 minutes.' }
});

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 1000,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests. Please slow down.' }
});

app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);
app.use('/api', apiLimiter);

app.use('/api/auth', authRoutes);

app.use('/api/birds', authenticateToken, birdRoutes);
app.use('/api/feed', authenticateToken, feedRoutes);
app.use('/api/treatments', authenticateToken, treatmentRoutes);
app.use('/api/husks', authenticateToken, huskRoutes);
app.use('/api/expenses', authenticateToken, expenseRoutes);
app.use('/api/eggs', authenticateToken, eggProductionRoutes);
app.use('/api/bird-sales', authenticateToken, birdSalesRoutes);
app.use('/api/financial', authenticateToken, financialRoutes);
app.use('/api/analytics', authenticateToken, analyticsRoutes);
app.use('/api/recommendations', authenticateToken, recommendationsRoutes);
app.use('/api/alerts', authenticateToken, alertsRoutes);
app.use('/api/batches', authenticateToken, batchRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Poultry Farm API is running' });
});

app.use(notFoundHandler);
app.use(errorHandler);

initDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}).catch(err => {
  console.error('Failed to initialize database:', err);
  process.exit(1);
});

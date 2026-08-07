const { authenticateToken } = require('../middleware/authMiddleware');
const { resolveFarm } = require('../middleware/farmScope');

const authRoutes = require('./authRoutes');
const resources = require('./resources');
const reference = require('./reference');
const reports = require('./reports');

// The whole HTTP surface, mounted in one place.
//
// Mounting is explicit per path rather than `app.use('/api', apiRouter)` with
// the auth middleware inside. The umbrella form applies auth to every unmatched
// /api/* path registered after it, which would make /api/health return 401 and
// turn every unknown path into a 401 instead of a 404. Per-path has no ordering
// trap, and each line reads as a statement about that resource's tenancy.
function mountApi(app) {
  // Everything below resolveFarm has req.farmId, and every repository refuses
  // to run without it.
  const scoped = [authenticateToken, resolveFarm];

  // Public: no token at all.
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', message: 'Poultry Farm API is running' });
  });

  // Authenticated but not farm-scoped. Registration and login obviously cannot
  // require a farm; /api/farms must work for a user who has none yet, or a
  // brand new account gets a 403 with nowhere to go.
  app.use('/api/auth', authRoutes);
  app.use('/api/farms', authenticateToken, reference.farms);

  // Record resources.
  for (const { path, router } of resources) {
    app.use(`/api/${path}`, scoped, router);
  }

  // Reference and support.
  app.use('/api/breeds', scoped, reference.breeds);
  app.use('/api/cost-categories', scoped, reference.costCategories);
  app.use('/api/contacts', scoped, reference.contacts);
  app.use('/api/settings', scoped, reference.settings);

  // Reporting.
  app.use('/api/analytics', scoped, reports.analytics);
  app.use('/api/financial', scoped, reports.financial);
  app.use('/api/recommendations', scoped, reports.recommendations);
  app.use('/api/alerts', scoped, reports.alerts);
}

module.exports = { mountApi };

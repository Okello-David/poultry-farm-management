const express = require('express');
const analyticsService = require('../services/analyticsService');
const financialService = require('../services/financialService');
const recommendationService = require('../services/recommendationService');
const alertsService = require('../services/alertsService');
const { serviceFilters } = require('../utils/requestScope');
const { canWrite } = require('../middleware/farmScope');

// Read-only reporting endpoints, each one line of routing over a service.
//
// The old API split these across sub-routes — /analytics/mortality,
// /analytics/productivity, /financial/revenue, /financial/profit-loss — each
// re-running most of the same aggregation to return a slice of it. They are
// gone: the consolidated response contains everything they did, in one round
// trip, computed once.

const handle = (fn) => (req, res, next) => {
  try {
    fn(req, res, next);
  } catch (error) {
    // Services set error.statusCode for a missing flock, and buildFilter sets
    // 400 for a malformed batch_id, so both arrive at the client as themselves
    // rather than as a 500.
    next(error);
  }
};

const analytics = express.Router();
analytics.get('/', handle((req, res) => {
  res.json(analyticsService.getAnalytics(serviceFilters(req)));
}));

const financial = express.Router();
financial.get('/', handle((req, res) => {
  res.json(financialService.getSummary(serviceFilters(req)));
}));

const recommendations = express.Router();
recommendations.get('/', handle((req, res) => {
  res.json(recommendationService.getRecommendations(serviceFilters(req)));
}));

const alerts = express.Router();

alerts.get('/', handle((req, res) => {
  res.json(alertsService.getAlerts(req.farmId));
}));

// Acknowledgement is why the alerts table exists. Alerts used to be recomputed
// on every poll and never stored, so dismissing one un-dismissed it thirty
// seconds later.
alerts.post('/:id/acknowledge', canWrite, handle((req, res) => {
  const changes = alertsService.acknowledge(req.params.id, req.farmId, req.user.userId);
  if (changes === 0) {
    return res.status(404).json({
      success: false,
      message: 'Alert not found, or already acknowledged'
    });
  }
  res.json({ success: true, message: 'Alert acknowledged' });
}));

module.exports = { analytics, financial, recommendations, alerts };

const alertsService = require('../services/alertsService');

const getAlerts = (req, res, next) => {
  const alerts = alertsService.getAlerts();
  res.json(alerts);
};

module.exports = {
  getAlerts
};

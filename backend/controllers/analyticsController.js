const analyticsService = require('../services/analyticsService');

const getAnalytics = (filters) => {
  return analyticsService.getAnalytics(filters);
};

const getMortality = (filters) => {
  return analyticsService.getMortality(filters);
};

const getProductivity = (filters) => {
  return analyticsService.getProductivity(filters);
};

const getSickBirds = (filters) => {
  return analyticsService.getSickBirds(filters);
};

const getBatchAnalytics = (batch_id) => {
  return analyticsService.getBatchAnalytics(batch_id);
};

const getAllBatchesAnalytics = () => {
  return analyticsService.getAllBatchesAnalytics();
};

const getEggsTrend = (filters) => {
  return analyticsService.getEggsTrend(filters);
};

const getExpensesTrend = (filters) => {
  return analyticsService.getExpensesTrend(filters);
};

const getProfitTrend = (filters) => {
  return analyticsService.getProfitTrend(filters);
};

module.exports = {
  getAnalytics,
  getMortality,
  getProductivity,
  getSickBirds,
  getBatchAnalytics,
  getAllBatchesAnalytics,
  getEggsTrend,
  getExpensesTrend,
  getProfitTrend
};

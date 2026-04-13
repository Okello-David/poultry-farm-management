const recommendationService = require('../services/recommendationService');

const getRecommendations = (filters) => {
  return recommendationService.getRecommendations(filters);
};

const getRecommendationsText = (filters) => {
  return recommendationService.getRecommendationsText(filters);
};

const getAllBatchRecommendations = () => {
  return recommendationService.getAllBatchRecommendations();
};

module.exports = {
  getRecommendations,
  getRecommendationsText,
  getAllBatchRecommendations
};

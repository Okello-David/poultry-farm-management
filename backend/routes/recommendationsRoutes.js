const express = require('express');
const router = express.Router();
const recommendationsController = require('../controllers/recommendationsController');

router.get('/', (req, res) => {
  try {
    const recommendations = recommendationsController.getRecommendations(req.query);
    res.json(recommendations);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/text', (req, res) => {
  try {
    const text = recommendationsController.getRecommendationsText(req.query);
    res.type('text/plain').send(text);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/batches', (req, res) => {
  try {
    const recommendations = recommendationsController.getAllBatchRecommendations();
    res.json(recommendations);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;

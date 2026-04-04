const express = require('express');
const cors = require('cors');
const { initDB, db } = require('./models/database');

const birdRoutes = require('./routes/birdRoutes');
const feedRoutes = require('./routes/feedRoutes');
const vaccinationRoutes = require('./routes/vaccinationRoutes');
const eggProductionRoutes = require('./routes/eggProductionRoutes');
const birdSalesRoutes = require('./routes/birdSalesRoutes');
const financialRoutes = require('./routes/financialRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');
const recommendationsRoutes = require('./routes/recommendationsRoutes');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

app.use('/api/birds', birdRoutes);
app.use('/api/feed', feedRoutes);
app.use('/api/vaccinations', vaccinationRoutes);
app.use('/api/eggs', eggProductionRoutes);
app.use('/api/bird-sales', birdSalesRoutes);
app.use('/api/financial', financialRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/recommendations', recommendationsRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Poultry Farm API is running' });
});

initDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}).catch(err => {
  console.error('Failed to initialize database:', err);
  process.exit(1);
});

const express = require('express');
const cors = require('cors');
const { initDB, db } = require('./models/database');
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
const historyRoutes = require('./routes/historyRoutes');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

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
app.use('/api/history', authenticateToken, historyRoutes);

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

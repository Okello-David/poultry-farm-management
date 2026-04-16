import React, { useState, useEffect } from 'react';
import { analyticsService, financialService, eggService, birdSalesService, huskService } from '../services/api';
import { useBatch } from '../context/BatchContext';
import { useReportFilters } from '../context/ReportFilterContext';
import { formatCurrency, formatDate } from '../utils/format';
import EggProductionChart from '../components/EggProductionChart';
import ExpensesChart from '../components/ExpensesChart';
import ProfitChart from '../components/ProfitChart';
import { ReportFilters } from '../context/ReportFilterContext';

function Dashboard() {
  const { selectedBatchId, getSelectedBatch } = useBatch();
  const { filters } = useReportFilters();
  const [analytics, setAnalytics] = useState(null);
  const [financial, setFinancial] = useState(null);
  const [recentEggs, setRecentEggs] = useState([]);
  const [huskTotals, setHuskTotals] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    loadDashboardData();
  }, [selectedBatchId, filters.batch_id, filters.start_date, filters.end_date]);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const filterParams = {};
      if (filters.batch_id) filterParams.batch_id = filters.batch_id;
      if (filters.start_date) filterParams.start_date = filters.start_date;
      if (filters.end_date) filterParams.end_date = filters.end_date;
      
      const [analyticsData, financialData, eggsData, huskTotalsData] = await Promise.all([
        analyticsService.getAll(filterParams),
        financialService.getProfitLoss(filterParams),
        eggService.getAll(filterParams),
        huskService.getTotals(filterParams)
      ]);
      
      setAnalytics(analyticsData);
      setFinancial(financialData);
      setRecentEggs(eggsData.slice(0, 7));
      setHuskTotals(huskTotalsData);
    } catch (err) {
      setError('Failed to load dashboard data. Make sure the backend is running.');
      console.error('Dashboard error:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="page-loading">
        <div className="spinner"></div>
        <p>Loading dashboard...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="page-error">
        <p>{error}</p>
        <button onClick={loadDashboardData} className="btn btn-primary">Retry</button>
      </div>
    );
  }

  const selectedBatch = getSelectedBatch();
  const stats = analytics?.bird_statistics || {};
  const metrics = analytics?.computed_metrics || {};
  const efficiency = analytics?.efficiency_metrics || {};
  const eggs = analytics?.egg_statistics || {};
  const revenue = analytics?.revenue_statistics || {};
  const profit = analytics?.profit_analysis || {};

  return (
    <div>
      {selectedBatch && (
        <div className="batch-indicator">
          <span className="batch-indicator-label">Currently viewing:</span>
          <span className="batch-indicator-badge">{selectedBatch.name}</span>
        </div>
      )}
      {!selectedBatch && (
        <div className="batch-indicator batch-indicator-warning">
          <span className="batch-indicator-label">Viewing:</span>
          <span className="batch-indicator-badge">All Batches</span>
        </div>
      )}
      <div className="page-header">
        <h1>Dashboard</h1>
        <p>Overview of your poultry farm operations</p>
      </div>

      <ReportFilters showBatch={true} compact={true} />

      <div className="charts-section">
        <div className="chart-full">
          <EggProductionChart />
        </div>
        <div className="charts-grid">
          <div className="chart-section">
            <ExpensesChart />
          </div>
          <div className="chart-section">
            <ProfitChart />
          </div>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon">🐔</div>
          <h3>Total Birds</h3>
          <div className="stat-value">{stats.current_birds || 0}</div>
          <div className="stat-detail">
            Sick: {stats.current_sick || 0} | Dead: {stats.total_dead || 0}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">🥚</div>
          <h3>Eggs Collected</h3>
          <div className="stat-value">{eggs.total_collected || 0}</div>
          <div className="stat-detail">
            Sold: {eggs.total_sold || 0} | Broken: {eggs.total_broken || 0} | {eggs.total_trays || 0} trays {eggs.extra_eggs || 0} eggs
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">📊</div>
          <h3>Productivity</h3>
          <div className="stat-value">{metrics.productivity_rate || 0}%</div>
          <div className="stat-detail">
            {efficiency.eggs_per_bird || 0} eggs/bird
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">⚠️</div>
          <h3>Mortality Rate</h3>
          <div className={`stat-value ${(metrics.mortality_rate || 0) > 5 ? 'warning' : ''}`}>
            {metrics.mortality_rate || 0}%
          </div>
          <div className="stat-detail">
            {(metrics.mortality_rate || 0) > 5 ? 'Above threshold' : 'Normal'}
          </div>
        </div>

        <div className="stat-card highlight-revenue">
          <div className="stat-icon">💰</div>
          <h3>Revenue</h3>
          <div className="stat-value">{formatCurrency(financial?.total_revenue || 0)}</div>
          <div className="stat-detail">
            Eggs: {formatCurrency(financial?.breakdown?.revenue?.eggs || 0)} | Birds: {formatCurrency(financial?.breakdown?.revenue?.bird_sales || 0)}
          </div>
        </div>

        <div className="stat-card highlight-expense">
          <div className="stat-icon">📤</div>
          <h3>Expenses</h3>
          <div className="stat-value">{formatCurrency(financial?.total_expenses || 0)}</div>
          <div className="stat-detail">
            Feed: {formatCurrency(financial?.breakdown?.expenses?.feed || 0)} | Treatments: {formatCurrency(financial?.breakdown?.expenses?.treatments || 0)} | Husks: {formatCurrency(financial?.breakdown?.expenses?.husks || 0)}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">🌬️</div>
          <h3>Husks Input</h3>
          <div className="stat-value">{huskTotals?.total_quantity || 0} kg</div>
          <div className="stat-detail">
            Cost: {formatCurrency(huskTotals?.total_cost || 0)}
          </div>
        </div>

        <div className={`stat-card ${(financial?.profit_loss || 0) >= 0 ? 'highlight-profit' : 'highlight-loss'}`}>
          <div className="stat-icon">{(financial?.profit_loss || 0) >= 0 ? '📈' : '📉'}</div>
          <h3>Net Profit/Loss</h3>
          <div className="stat-value">
            {(financial?.profit_loss || 0) >= 0 ? '+' : ''}{formatCurrency(financial?.profit_loss || 0)}
          </div>
          <div className="stat-detail">
            Margin: {financial?.profit_margin || 0}%
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">🏥</div>
          <h3>Sick Bird %</h3>
          <div className={`stat-value ${(metrics.sick_bird_percentage || 0) > 5 ? 'warning' : ''}`}>
            {metrics.sick_bird_percentage || 0}%
          </div>
          <div className="stat-detail">
            Current: {metrics.current_sick_percentage || 0}%
          </div>
        </div>
      </div>

      <div className="section">
        <h2>Efficiency Metrics</h2>
        <div className="metrics-grid">
          <div className="metric-card">
            <span className="metric-label">Feed per Bird</span>
            <span className="metric-value">{efficiency.feed_per_bird_kg || 0} kg</span>
          </div>
          <div className="metric-card">
            <span className="metric-label">Feed-Egg Ratio</span>
            <span className="metric-value">{efficiency.feed_egg_ratio || 0}</span>
          </div>
          <div className="metric-card">
            <span className="metric-label">Total Added</span>
            <span className="metric-value">{stats.total_added || 0}</span>
          </div>
          <div className="metric-card">
            <span className="metric-label">Records</span>
            <span className="metric-value">{stats.records_count || 0}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Dashboard;

import React, { useState, useEffect } from 'react';
import { analyticsService, financialService, eggService, birdSalesService } from '../services/api';

function Dashboard() {
  const [analytics, setAnalytics] = useState(null);
  const [financial, setFinancial] = useState(null);
  const [recentEggs, setRecentEggs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const [analyticsData, financialData, eggsData] = await Promise.all([
        analyticsService.getAll(),
        financialService.getProfitLoss(),
        eggService.getAll({})
      ]);
      
      setAnalytics(analyticsData);
      setFinancial(financialData);
      setRecentEggs(eggsData.slice(0, 7));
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

  const stats = analytics?.bird_statistics || {};
  const metrics = analytics?.computed_metrics || {};
  const efficiency = analytics?.efficiency_metrics || {};
  const eggs = analytics?.egg_statistics || {};

  return (
    <div>
      <div className="page-header">
        <h1>Dashboard</h1>
        <p>Overview of your poultry farm operations</p>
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
            Sold: {eggs.total_sold || 0} | Unsold: {eggs.unsold || 0}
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
          <div className="stat-value">${financial?.total_revenue || 0}</div>
          <div className="stat-detail">
            Eggs: ${financial?.breakdown?.revenue?.eggs || 0} | Birds: ${financial?.breakdown?.revenue?.bird_sales || 0}
          </div>
        </div>

        <div className="stat-card highlight-expense">
          <div className="stat-icon">📤</div>
          <h3>Expenses</h3>
          <div className="stat-value">${financial?.total_expenses || 0}</div>
          <div className="stat-detail">
            Feed: ${financial?.breakdown?.expenses?.feed || 0} | Vaccines: ${financial?.breakdown?.expenses?.vaccinations || 0}
          </div>
        </div>

        <div className={`stat-card ${(financial?.profit_loss || 0) >= 0 ? 'highlight-profit' : 'highlight-loss'}`}>
          <div className="stat-icon">{(financial?.profit_loss || 0) >= 0 ? '📈' : '📉'}</div>
          <h3>Net Profit/Loss</h3>
          <div className="stat-value">
            {(financial?.profit_loss || 0) >= 0 ? '+' : ''}{financial?.profit_loss || 0}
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

      {recentEggs.length > 0 && (
        <div className="section">
          <h2>Recent Egg Production Trend</h2>
          <div className="mini-chart">
            {recentEggs.map((egg, i) => {
              const maxEggs = Math.max(...recentEggs.map(e => e.collected), 1);
              const height = (egg.collected / maxEggs) * 100;
              return (
                <div key={i} className="chart-bar-wrapper">
                  <div className="chart-bar-value">{egg.collected}</div>
                  <div className="chart-bar-container">
                    <div 
                      className="chart-bar-fill" 
                      style={{ height: `${height}%` }}
                    ></div>
                  </div>
                  <div className="chart-bar-label">
                    {new Date(egg.production_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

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

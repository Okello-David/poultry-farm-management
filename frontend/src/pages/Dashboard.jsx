import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { analyticsService, financialService, eggService } from '../services/api';
import { useBatch } from '../context/BatchContext';
import { formatCurrency, formatDate } from '../utils/format';

// The grouped totals arrive as arrays of rows so a new category needs no
// frontend change. These pull one row out by name.
const byKind = (rows, kind) => (rows || []).find(row => row.kind === kind)?.amount || 0;
const byItem = (rows, itemType) => (rows || []).find(row => row.item_type === itemType) || {};
const byCategory = (rows, name) => (rows || []).find(row => row.name === name) || {};

function Dashboard() {
  const { selectedBatchId, getSelectedBatch, scope, settings, batches } = useBatch();
  const [analytics, setAnalytics] = useState(null);
  const [financial, setFinancial] = useState(null);
  const [recentEggs, setRecentEggs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    loadDashboardData();
  }, [selectedBatchId]);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      setError(null);

      // Two calls where there used to be four: the consolidated responses
      // already carry everything the old sub-routes returned.
      const [analyticsData, financialData, series] = await Promise.all([
        analyticsService.get(scope),
        financialService.get(scope),
        eggService.series({ ...scope, limit: 7 })
      ]);

      setAnalytics(analyticsData);
      setFinancial(financialData);
      setRecentEggs(series);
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
  const flock = analytics?.flock || {};
  const eggs = analytics?.eggs || {};
  const feed = analytics?.feed || {};
  const money = financial?.summary || {};
  const revenue = financial?.revenue || {};
  const costs = financial?.costs || {};
  const benchmark = analytics?.benchmark;

  const eggsPerTray = settings.eggs_per_tray || 30;
  const collected = eggs.collected || 0;
  // Trays are presentation, computed from the setting. They used to be stored
  // columns, so three numbers could disagree about one fact.
  const trays = Math.floor(collected / eggsPerTray);
  const extraEggs = collected % eggsPerTray;

  const mortalityThreshold = settings.mortality_threshold_pct ?? 5;
  const sickThreshold = settings.sick_threshold_pct ?? 5;
  const mortalityRate = flock.mortality_rate || 0;
  const sickRate = flock.sick_rate || 0;
  const profit = money.profit || 0;

  const eggsSold = byItem(revenue.by_item, 'eggs');
  const bedding = byCategory(costs.by_category, 'Bedding / Husks');

  return (
    <div>
      {/* "Viewing: All Flocks" over a grid of zeros is the wrong thing to tell
          a farm that has no flocks at all. */}
      {batches.length === 0 ? (
        <div className="batch-indicator batch-indicator-warning">
          <span className="batch-indicator-label">No flocks yet</span>
          <Link to="/input?tab=batch" className="batch-indicator-badge">
            Create your first flock
          </Link>
        </div>
      ) : (
        <div className={`batch-indicator ${selectedBatch ? '' : 'batch-indicator-warning'}`}>
          <span className="batch-indicator-label">
            {selectedBatch ? 'Currently viewing:' : 'Viewing:'}
          </span>
          <span className="batch-indicator-badge">
            {selectedBatch ? selectedBatch.name : 'All Flocks'}
          </span>
          {selectedBatch && analytics?.batch?.age_weeks != null && (
            <span className="batch-indicator-label">
              {analytics.batch.age_weeks} weeks old
            </span>
          )}
        </div>
      )}

      <div className="page-header">
        <h1>Dashboard</h1>
        <p>Overview of your poultry farm operations</p>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon">🐔</div>
          <h3>Birds</h3>
          <div className="stat-value">{flock.current_birds || 0}</div>
          <div className="stat-detail">
            Started with {flock.initial_birds ?? analytics?.batch?.initial_count ?? 0} |
            Sick: {flock.sick_count || 0}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">🥚</div>
          <h3>Eggs Collected</h3>
          <div className="stat-value">{collected}</div>
          <div className="stat-detail">
            {trays} trays {extraEggs} eggs | Sold: {eggsSold.quantity || 0} | Broken: {eggs.broken || 0}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">📊</div>
          <h3>Laying Rate</h3>
          <div className="stat-value">{eggs.hen_day_production || 0}%</div>
          <div className="stat-detail">
            {benchmark
              ? `${benchmark.expected_lay_rate_pct}% expected at week ${benchmark.week_of_age}`
              : `${eggs.eggs_per_bird || 0} eggs per bird`}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">⚠️</div>
          <h3>Losses</h3>
          <div className={`stat-value ${mortalityRate > mortalityThreshold ? 'warning' : ''}`}>
            {mortalityRate}%
          </div>
          <div className="stat-detail">
            {flock.total_losses || 0} birds died, culled or lost
          </div>
        </div>

        <div className="stat-card highlight-revenue">
          <div className="stat-icon">💰</div>
          <h3>Revenue</h3>
          <div className="stat-value">{formatCurrency(revenue.total || 0)}</div>
          <div className="stat-detail">
            Eggs: {formatCurrency(eggsSold.revenue || 0)} |
            Birds: {formatCurrency(byItem(revenue.by_item, 'birds').revenue || 0)}
          </div>
        </div>

        <div className="stat-card highlight-expense">
          <div className="stat-icon">📤</div>
          <h3>Costs</h3>
          <div className="stat-value">{formatCurrency(costs.total || 0)}</div>
          <div className="stat-detail">
            Feed: {formatCurrency(byKind(costs.by_kind, 'feed'))} |
            Treatment: {formatCurrency(byKind(costs.by_kind, 'treatment'))} |
            Birds: {formatCurrency(costs.acquisition || 0)}
          </div>
        </div>

        {/* Sales on credit used to be booked as cash, so this figure was always
            the full revenue and the farm looked better off than it was. */}
        <div className="stat-card">
          <div className="stat-icon">🧾</div>
          <h3>Money Owed to You</h3>
          <div className={`stat-value ${(revenue.outstanding || 0) > 0 ? 'warning' : ''}`}>
            {formatCurrency(revenue.outstanding || 0)}
          </div>
          <div className="stat-detail">
            Received: {formatCurrency(revenue.received || 0)}
          </div>
        </div>

        <div className={`stat-card ${profit >= 0 ? 'highlight-profit' : 'highlight-loss'}`}>
          <div className="stat-icon">{profit >= 0 ? '📈' : '📉'}</div>
          <h3>Net Profit/Loss</h3>
          <div className="stat-value">
            {profit >= 0 ? '+' : ''}{formatCurrency(profit)}
          </div>
          <div className="stat-detail">
            Margin: {money.profit_margin || 0}% | Cost per egg:{' '}
            {formatCurrency(analytics?.financials?.cost_per_egg || 0)}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">🏥</div>
          <h3>Sick Birds</h3>
          <div className={`stat-value ${sickRate > sickThreshold ? 'warning' : ''}`}>
            {sickRate}%
          </div>
          <div className="stat-detail">
            {flock.sick_count || 0} birds at the last check
          </div>
        </div>
      </div>

      {recentEggs.length > 0 && (
        <div className="section">
          <h2>Recent Egg Production Trend</h2>
          <div className="mini-chart">
            {recentEggs.map((egg, i) => {
              const maxEggs = Math.max(...recentEggs.map(e => e.eggs_collected), 1);
              const height = (egg.eggs_collected / maxEggs) * 100;
              return (
                <div key={i} className="chart-bar-wrapper">
                  <div className="chart-bar-value">{egg.eggs_collected}</div>
                  <div className="chart-bar-container">
                    <div className="chart-bar-fill" style={{ height: `${height}%` }}></div>
                  </div>
                  <div className="chart-bar-label">{formatDate(egg.collected_on)}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="section">
        <h2>Efficiency</h2>
        <div className="metrics-grid">
          <div className="metric-card">
            <span className="metric-label">Feed per Bird per Day</span>
            <span className="metric-value">{feed.g_per_bird_day || 0} g</span>
          </div>
          <div className="metric-card">
            <span className="metric-label">Feed per Dozen Eggs</span>
            <span className="metric-value">{feed.kg_per_dozen || 0} kg</span>
          </div>
          <div className="metric-card">
            <span className="metric-label">Eggs per Bird</span>
            <span className="metric-value">{eggs.eggs_per_bird || 0}</span>
          </div>
          <div className="metric-card">
            <span className="metric-label">Breakage</span>
            <span className="metric-value">{eggs.breakage_rate || 0}%</span>
          </div>
        </div>
      </div>

      {/* Only meaningful for one flock: the standard is per breed and age. */}
      {benchmark && (
        <div className="section">
          <h2>Against the {analytics.batch.breed || 'breed'} standard</h2>
          <div className="metrics-grid">
            <div className="metric-card">
              <span className="metric-label">Age</span>
              <span className="metric-value">{benchmark.week_of_age} weeks</span>
            </div>
            <div className="metric-card">
              <span className="metric-label">Laying vs Expected</span>
              <span className="metric-value">
                {benchmark.actual_lay_rate_pct}% of {benchmark.expected_lay_rate_pct}%
              </span>
            </div>
            <div className="metric-card">
              <span className="metric-label">Performance Index</span>
              <span className={`metric-value ${benchmark.lay_performance_index < 90 ? 'warning' : ''}`}>
                {benchmark.lay_performance_index ?? '-'}
              </span>
            </div>
            <div className="metric-card">
              <span className="metric-label">Losses vs Expected</span>
              <span className="metric-value">
                {benchmark.mortality_vs_expected > 0 ? '+' : ''}
                {benchmark.mortality_vs_expected ?? '-'} pts
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Dashboard;

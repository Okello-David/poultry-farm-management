import React, { useState, useEffect, useRef } from 'react';
import { analyticsService, financialService, eggService, birdService, feedService, birdSalesService, vaccinationService, huskService, expenseService } from '../services/api';
import { useBatch } from '../context/BatchContext';
import { formatCurrency, formatDate } from '../utils/format';

function Reports() {
  const { selectedBatchId, getSelectedBatch } = useBatch();
  const [activeTab, setActiveTab] = useState('overview');
  const [analytics, setAnalytics] = useState(null);
  const [financial, setFinancial] = useState(null);
  const [eggData, setEggData] = useState([]);
  const [birdData, setBirdData] = useState([]);
  const [huskData, setHuskData] = useState([]);
  const [expenseData, setExpenseData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    loadReportData();
  }, [selectedBatchId]);

  const loadReportData = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const [analyticsData, financialData, eggs, birds, husks, expenses] = await Promise.all([
        analyticsService.getAll(),
        financialService.getAll(),
        eggService.getAll({}),
        birdService.getAll(),
        huskService.getAll({}),
        expenseService.getAll({})
      ]);
      
      setAnalytics(analyticsData);
      setFinancial(financialData);
      setEggData(eggs);
      setBirdData(birds);
      setHuskData(husks);
      setExpenseData(expenses);
    } catch (err) {
      setError('Failed to load reports. Make sure the backend is running.');
      console.error('Reports error:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="page-loading">
        <div className="spinner"></div>
        <p>Loading reports...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="page-error">
        <p>{error}</p>
        <button onClick={loadReportData} className="btn btn-primary">Retry</button>
      </div>
    );
  }

  const metrics = analytics?.computed_metrics || {};
  const efficiency = analytics?.efficiency_metrics || {};
  const stats = analytics?.bird_statistics || {};
  const eggs = analytics?.egg_statistics || {};

  const maxEggs = Math.max(...eggData.map(e => e.eggs_collected), 1);
  const maxDead = Math.max(...birdData.map(b => b.birds_dead), 1);

  const selectedBatch = getSelectedBatch();

  return (
    <div>
      {selectedBatch && (
        <div className="batch-indicator">
          <span className="batch-indicator-label">Viewing:</span>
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
        <h1>Reports</h1>
        <p>Financial summary and analytics</p>
      </div>

      <div className="form-tabs">
        <button className={activeTab === 'overview' ? 'active' : ''} onClick={() => setActiveTab('overview')}>Overview</button>
        <button className={activeTab === 'financial' ? 'active' : ''} onClick={() => setActiveTab('financial')}>Financial</button>
        <button className={activeTab === 'husks' ? 'active' : ''} onClick={() => setActiveTab('husks')}>Husks</button>
        <button className={activeTab === 'expenses' ? 'active' : ''} onClick={() => setActiveTab('expenses')}>Other Expenses</button>
        <button className={activeTab === 'production' ? 'active' : ''} onClick={() => setActiveTab('production')}>Production</button>
        <button className={activeTab === 'birds' ? 'active' : ''} onClick={() => setActiveTab('birds')}>Bird Records</button>
      </div>

      {activeTab === 'overview' && (
        <div>
          <div className="stats-grid">
            <div className={`stat-card ${(metrics.mortality_rate || 0) > 5 ? 'alert' : ''}`}>
              <h3>Mortality Rate</h3>
              <div className={`stat-value ${(metrics.mortality_rate || 0) > 5 ? 'warning' : ''}`}>
                {metrics.mortality_rate || 0}%
              </div>
              <div className="stat-detail">
                {stats.total_dead || 0} dead birds tracked
              </div>
            </div>

            <div className="stat-card">
              <h3>Productivity Rate</h3>
              <div className="stat-value">{metrics.productivity_rate || 0}%</div>
              <div className="stat-detail">
                {efficiency.eggs_per_bird || 0} eggs per bird
              </div>
            </div>

            <div className={`stat-card ${(metrics.sick_bird_percentage || 0) > 5 ? 'alert' : ''}`}>
              <h3>Sick Bird %</h3>
              <div className={`stat-value ${(metrics.sick_bird_percentage || 0) > 5 ? 'warning' : ''}`}>
                {metrics.sick_bird_percentage || 0}%
              </div>
              <div className="stat-detail">
                {stats.total_sick || 0} total sick birds
              </div>
            </div>

            <div className={`stat-card ${(financial?.summary?.profit || 0) >= 0 ? 'highlight-profit' : 'highlight-loss'}`}>
              <h3>Net Profit/Loss</h3>
              <div className="stat-value">
                {(financial?.summary?.profit || 0) >= 0 ? '+' : ''}{financial?.summary?.profit || 0}
              </div>
              <div className="stat-detail">
                Margin: {financial?.summary?.profit_margin || 0}%
              </div>
            </div>
          </div>

          <div className="section">
            <h2>Efficiency Metrics</h2>
            <div className="metrics-grid">
              <div className="metric-card">
                <span className="metric-label">Eggs per Bird</span>
                <span className="metric-value">{efficiency.eggs_per_bird || 0}</span>
              </div>
              <div className="metric-card">
                <span className="metric-label">Feed per Bird</span>
                <span className="metric-value">{efficiency.feed_per_bird_kg || 0} kg</span>
              </div>
              <div className="metric-card">
                <span className="metric-label">Feed-Egg Ratio</span>
                <span className="metric-value">{efficiency.feed_egg_ratio || 0}</span>
              </div>
              <div className="metric-card">
                <span className="metric-label">Eggs Collected</span>
                <span className="metric-value">{eggs.total_collected || 0}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'financial' && (
        <div>
          <div className="section">
            <h2>Revenue Breakdown</h2>
            <div className="chart-card">
              <div className="chart-bar-container-large">
                <div 
                  className="chart-bar-fill-green" 
                  style={{ width: `${Math.min((financial?.revenue?.eggs || 0) / (financial?.revenue?.total || 1) * 100, 100)}%` }}
                ></div>
              </div>
              <div className="breakdown">
                <div className="breakdown-item">
                  <span>🥚 Egg Revenue</span>
                  <span>{formatCurrency(financial?.revenue?.eggs || 0)}</span>
                </div>
                <div className="breakdown-item">
                  <span>🐔 Bird Sales Revenue</span>
                  <span>{formatCurrency(financial?.revenue?.bird_sales || 0)}</span>
                </div>
                <div className="breakdown-item total">
                  <span>Total Revenue</span>
                  <span>{formatCurrency(financial?.revenue?.total || 0)}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="section">
            <h2>Expense Breakdown</h2>
            <div className="chart-card">
              <div className="breakdown">
                <div className="breakdown-item">
                  <span>🌾 Feed Costs</span>
                  <span>{formatCurrency(financial?.expenses?.feed?.total || 0)}</span>
                </div>
                <div className="breakdown-item">
                  <span>💉 Vaccination Costs</span>
                  <span>{formatCurrency(financial?.expenses?.treatments?.total || 0)}</span>
                </div>
                <div className="breakdown-item">
                  <span>🌬️ Husks Costs</span>
                  <span>{formatCurrency(financial?.expenses?.husks?.total || 0)}</span>
                </div>
                <div className="breakdown-item">
                  <span>📋 Other Expenses</span>
                  <span>{formatCurrency(financial?.expenses?.other?.total || 0)}</span>
                </div>
                <div className="breakdown-item total expense">
                  <span>Total Expenses</span>
                  <span>{formatCurrency(financial?.expenses?.total || 0)}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="section">
            <h2>Net Financial Position</h2>
            <div className={`financial-result ${financial?.summary?.status === 'profit' ? 'profit' : financial?.summary?.status === 'loss' ? 'loss' : 'neutral'}`}>
              <div className="result-label">
                {financial?.summary?.status === 'profit' && '📈 PROFIT'}
                {financial?.summary?.status === 'loss' && '📉 LOSS'}
                {financial?.summary?.status === 'break_even' && '⚖️ BREAK EVEN'}
              </div>
              <div className="result-amount">
                {formatCurrency(Math.abs(financial?.summary?.profit || 0))}
              </div>
              <div className="result-margin">
                Profit Margin: {financial?.summary?.profit_margin || 0}%
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'husks' && (
        <div className="section">
          <h2>Husks Records</h2>
          {huskData.length === 0 ? (
            <div className="empty-state">
              <p>No husk records available</p>
            </div>
          ) : (
            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Quantity (kg)</th>
                    <th>Cost ($)</th>
                    <th>Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {huskData.map((husk, i) => (
                    <tr key={i}>
                      <td>{husk.husks_date}</td>
                      <td className="highlight-primary">{husk.quantity}</td>
                      <td className="highlight-warning">{formatCurrency(husk.cost)}</td>
                      <td>{husk.notes || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {huskData.length > 0 && (
            <div className="stats-grid" style={{ marginTop: '1rem' }}>
              <div className="stat-card">
                <h3>Total Quantity</h3>
                <div className="stat-value">{huskData.reduce((sum, h) => sum + (h.quantity || 0), 0)} kg</div>
              </div>
              <div className="stat-card">
                <h3>Total Cost</h3>
                <div className="stat-value">{formatCurrency(huskData.reduce((sum, h) => sum + (h.cost || 0), 0))}</div>
              </div>
              <div className="stat-card">
                <h3>Records</h3>
                <div className="stat-value">{huskData.length}</div>
              </div>
            </div>
            )}
        </div>
      )}

      {activeTab === 'expenses' && (
        <div className="section">
          <h2>Other Expenses Records</h2>
          {expenseData.length === 0 ? (
            <div className="empty-state">
              <p>No expense records available</p>
            </div>
          ) : (
            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Type</th>
                    <th>Description</th>
                    <th>Amount ($)</th>
                  </tr>
                </thead>
                <tbody>
                  {expenseData.map((expense, i) => (
                    <tr key={i}>
                      <td>{expense.expense_date}</td>
                      <td className="highlight-primary">{expense.expense_type}</td>
                      <td>{expense.description || '-'}</td>
                      <td className="highlight-warning">{expense.amount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {expenseData.length > 0 && (
            <div className="stats-grid" style={{ marginTop: '1rem' }}>
              <div className="stat-card">
                <h3>Total Amount</h3>
                <div className="stat-value">{formatCurrency(expenseData.reduce((sum, e) => sum + (e.amount || 0), 0))}</div>
              </div>
              <div className="stat-card">
                <h3>Records</h3>
                <div className="stat-value">{expenseData.length}</div>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'production' && (
        <div className="section">
          <h2>Egg Production Chart</h2>
          {eggData.length === 0 ? (
            <div className="empty-state">
              <p>No egg production data available</p>
            </div>
          ) : (
            <div className="production-chart">
              {eggData.map((egg, i) => {
                const height = (egg.eggs_collected / maxEggs) * 100;
                return (
                  <div key={i} className="production-bar-wrapper">
                    <div className="production-bar-value">{egg.eggs_collected}</div>
                    <div className="production-bar-track">
                      <div 
                        className="production-bar-fill" 
                        style={{ height: `${height}%` }}
                      ></div>
                    </div>
                    <div className="production-bar-date">
                      {formatDate(egg.production_date)}
                    </div>
                    <div className="production-bar-sold">
                      Sold: {egg.eggs_sold} | Broken: {egg.broken_eggs || 0}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <h2 style={{ marginTop: '2rem' }}>Production Records</h2>
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Collected</th>
                  <th>Sold</th>
                  <th>Broken</th>
                  <th>Trays</th>
                  <th>Price/Egg</th>
                  <th>Revenue</th>
                </tr>
              </thead>
              <tbody>
                {eggData.map((egg, i) => (
                  <tr key={i}>
                    <td>{egg.production_date}</td>
                    <td className="highlight-primary">{egg.eggs_collected}</td>
                    <td>{egg.eggs_sold}</td>
                    <td className={egg.broken_eggs > 0 ? 'highlight-danger' : ''}>{egg.broken_eggs || 0}</td>
                    <td>{egg.trays_count || 0} trays {egg.extra_eggs || 0} eggs</td>
                    <td>{formatCurrency(egg.price_per_egg)}</td>
                    <td className="highlight-success">{formatCurrency(egg.total_revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'birds' && (
        <div className="section">
          <h2>Bird Mortality Chart</h2>
          {birdData.length === 0 ? (
            <div className="empty-state">
              <p>No bird records available</p>
            </div>
          ) : (
            <div className="production-chart">
              {birdData.slice(0, 10).map((bird, i) => {
                const height = maxDead > 0 ? (bird.birds_dead / maxDead) * 100 : 0;
                return (
                  <div key={i} className="production-bar-wrapper">
                    <div className="production-bar-value danger">{bird.birds_dead}</div>
                    <div className="production-bar-track">
                      <div 
                        className="production-bar-fill danger" 
                        style={{ height: `${height}%` }}
                      ></div>
                    </div>
                    <div className="production-bar-date">
                      {formatDate(bird.record_date)}
                    </div>
                    <div className="production-bar-sick">
                      Sick: {bird.birds_sick}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <h2 style={{ marginTop: '2rem' }}>Bird Records</h2>
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Total</th>
                  <th>Added</th>
                  <th>Dead</th>
                  <th>Sick</th>
                  <th>Notes</th>
                </tr>
              </thead>
              <tbody>
                {birdData.map((bird, i) => (
                  <tr key={i}>
                    <td>{bird.record_date}</td>
                    <td className="highlight-primary">{bird.total_birds}</td>
                    <td className="highlight-success">+{bird.birds_added}</td>
                    <td className={bird.birds_dead > 0 ? 'highlight-danger' : ''}>{bird.birds_dead}</td>
                    <td className={bird.birds_sick > 0 ? 'highlight-warning' : ''}>{bird.birds_sick}</td>
                    <td>{bird.notes || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export default Reports;

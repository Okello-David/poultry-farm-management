import React, { useState, useEffect } from 'react';
import {
  analyticsService, financialService, eggService, birdEventService,
  healthService, saleService, costService
} from '../services/api';
import { useBatch } from '../context/BatchContext';
import { formatCurrency, formatDate } from '../utils/format';

const KIND_LABELS = {
  feed: '🌾 Feed',
  treatment: '💉 Treatment',
  bedding: '🌬️ Bedding / Husks',
  labour: '👷 Labour',
  utilities: '💡 Utilities',
  transport: '🚚 Transport',
  equipment: '🔧 Equipment',
  other: '📋 Other'
};

const ITEM_LABELS = {
  eggs: '🥚 Eggs',
  birds: '🐔 Birds',
  manure: '🌱 Manure',
  other: '📦 Other'
};

const COST_FILTERS = [
  { id: '', label: 'All' },
  { id: 'feed', label: 'Feed' },
  { id: 'treatment', label: 'Treatment' },
  { id: 'bedding', label: 'Bedding' },
  { id: 'other', label: 'Other' }
];

function Reports() {
  const { selectedBatchId, getSelectedBatch, scope, settings } = useBatch();
  const [activeTab, setActiveTab] = useState('overview');
  const [costKind, setCostKind] = useState('');

  const [analytics, setAnalytics] = useState(null);
  const [financial, setFinancial] = useState(null);
  const [eggData, setEggData] = useState([]);
  const [movements, setMovements] = useState([]);
  const [healthChecks, setHealthChecks] = useState([]);
  const [sales, setSales] = useState([]);
  const [costs, setCosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    loadReportData();
  }, [selectedBatchId]);

  useEffect(() => {
    if (!loading) {
      costService.list({ ...scope, kind: costKind }).then(setCosts).catch(console.error);
    }
  }, [costKind]);

  const loadReportData = async () => {
    try {
      setLoading(true);
      setError(null);

      const [
        analyticsData, financialData, eggs, birdRows, healthRows, saleRows, costRows
      ] = await Promise.all([
        analyticsService.get(scope),
        financialService.get(scope),
        eggService.list(scope),
        birdEventService.list(scope),
        healthService.list(scope),
        saleService.list(scope),
        costService.list({ ...scope, kind: costKind })
      ]);

      setAnalytics(analyticsData);
      setFinancial(financialData);
      setEggData(eggs);
      setMovements(birdRows);
      setHealthChecks(healthRows);
      setSales(saleRows);
      setCosts(costRows);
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

  const flock = analytics?.flock || {};
  const eggs = analytics?.eggs || {};
  const feed = analytics?.feed || {};
  const benchmark = analytics?.benchmark;
  const revenue = financial?.revenue || {};
  const costTotals = financial?.costs || {};
  const summary = financial?.summary || {};

  const mortalityThreshold = settings.mortality_threshold_pct ?? 5;
  const eggsPerTray = settings.eggs_per_tray || 30;
  const maxEggs = Math.max(...eggData.map(e => e.eggs_collected), 1);

  const selectedBatch = getSelectedBatch();

  return (
    <div>
      <div className={`batch-indicator ${selectedBatch ? '' : 'batch-indicator-warning'}`}>
        <span className="batch-indicator-label">Viewing:</span>
        <span className="batch-indicator-badge">
          {selectedBatch ? selectedBatch.name : 'All Flocks'}
        </span>
      </div>

      <div className="page-header">
        <h1>Reports</h1>
        <p>Financial summary and analytics</p>
      </div>

      <div className="form-tabs">
        <button className={activeTab === 'overview' ? 'active' : ''} onClick={() => setActiveTab('overview')}>Overview</button>
        <button className={activeTab === 'financial' ? 'active' : ''} onClick={() => setActiveTab('financial')}>Financial</button>
        <button className={activeTab === 'costs' ? 'active' : ''} onClick={() => setActiveTab('costs')}>Costs</button>
        <button className={activeTab === 'sales' ? 'active' : ''} onClick={() => setActiveTab('sales')}>Sales</button>
        <button className={activeTab === 'production' ? 'active' : ''} onClick={() => setActiveTab('production')}>Production</button>
        <button className={activeTab === 'birds' ? 'active' : ''} onClick={() => setActiveTab('birds')}>Bird Records</button>
      </div>

      {activeTab === 'overview' && (
        <div>
          <div className="stats-grid">
            <div className={`stat-card ${(flock.mortality_rate || 0) > mortalityThreshold ? 'alert' : ''}`}>
              <h3>Losses</h3>
              <div className={`stat-value ${(flock.mortality_rate || 0) > mortalityThreshold ? 'warning' : ''}`}>
                {flock.mortality_rate || 0}%
              </div>
              <div className="stat-detail">
                {flock.total_losses || 0} of {flock.initial_birds ?? analytics?.batch?.initial_count ?? 0} birds
              </div>
            </div>

            <div className="stat-card">
              <h3>Laying Rate</h3>
              <div className="stat-value">{eggs.hen_day_production || 0}%</div>
              <div className="stat-detail">{eggs.eggs_per_bird || 0} eggs per bird</div>
            </div>

            <div className="stat-card">
              <h3>Birds Now</h3>
              <div className="stat-value">{flock.current_birds || 0}</div>
              <div className="stat-detail">
                {flock.active_batches != null
                  ? `${flock.active_batches} active flocks`
                  : `${analytics?.batch?.age_weeks ?? '-'} weeks old`}
              </div>
            </div>

            <div className="stat-card">
              <h3>Breakage</h3>
              <div className="stat-value">{eggs.breakage_rate || 0}%</div>
              <div className="stat-detail">{eggs.broken || 0} broken eggs</div>
            </div>
          </div>

          {/* The comparison the flat thresholds could never make: 60% lay is
              excellent at week 20 and poor at week 30. */}
          {benchmark && (
            <div className="section">
              <h2>Against the {analytics.batch.breed || 'breed'} standard</h2>
              <div className="chart-card">
                <p>
                  Laying <strong>{benchmark.actual_lay_rate_pct}%</strong> at week{' '}
                  <strong>{benchmark.week_of_age}</strong>, against{' '}
                  <strong>{benchmark.expected_lay_rate_pct}%</strong> expected —
                  an index of <strong>{benchmark.lay_performance_index ?? '-'}</strong>.
                </p>
                <p>
                  Losses are{' '}
                  <strong>
                    {benchmark.mortality_vs_expected > 0 ? '+' : ''}
                    {benchmark.mortality_vs_expected ?? '-'}
                  </strong>{' '}
                  points against the {benchmark.expected_cumulative_mortality_pct}% expected by now.
                </p>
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
                <span className="metric-label">Feed Bought</span>
                <span className="metric-value">{feed.total_kg || 0} kg</span>
              </div>
              <div className="metric-card">
                <span className="metric-label">Eggs Collected</span>
                <span className="metric-value">{eggs.collected || 0}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'financial' && (
        <div>
          <div className="section">
            <h2>Revenue</h2>
            <div className="chart-card">
              <div className="breakdown">
                {(revenue.by_item || []).map(row => (
                  <div className="breakdown-item" key={row.item_type}>
                    <span>{ITEM_LABELS[row.item_type] || row.item_type}</span>
                    <span>{formatCurrency(row.revenue)}</span>
                  </div>
                ))}
                <div className="breakdown-item total">
                  <span>Total Revenue</span>
                  <span>{formatCurrency(revenue.total || 0)}</span>
                </div>
                <div className="breakdown-item">
                  <span>✅ Received</span>
                  <span>{formatCurrency(revenue.received || 0)}</span>
                </div>
                {/* Credit sales were previously booked as collected cash, which
                    overstated the farm's actual position. */}
                <div className="breakdown-item">
                  <span>⏳ Still owed to you</span>
                  <span>{formatCurrency(revenue.outstanding || 0)}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="section">
            <h2>Costs</h2>
            <div className="chart-card">
              <div className="breakdown">
                {(costTotals.by_kind || []).map(row => (
                  <div className="breakdown-item" key={row.kind}>
                    <span>{KIND_LABELS[row.kind] || row.kind}</span>
                    <span>{formatCurrency(row.amount)}</span>
                  </div>
                ))}
                <div className="breakdown-item">
                  <span>Running costs</span>
                  <span>{formatCurrency(costTotals.operating || 0)}</span>
                </div>
                {/* What the birds cost had nowhere to go in the old schema, so
                    per-flock profit was overstated by the largest single outlay. */}
                <div className="breakdown-item">
                  <span>🐣 Cost of the birds</span>
                  <span>{formatCurrency(costTotals.acquisition || 0)}</span>
                </div>
                <div className="breakdown-item total expense">
                  <span>Total Costs</span>
                  <span>{formatCurrency(costTotals.total || 0)}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="section">
            <h2>Net Financial Position</h2>
            <div className={`financial-result ${summary.status === 'profit' ? 'profit' : summary.status === 'loss' ? 'loss' : 'neutral'}`}>
              <div className="result-label">
                {summary.status === 'profit' && '📈 PROFIT'}
                {summary.status === 'loss' && '📉 LOSS'}
                {summary.status === 'break_even' && '⚖️ BREAK EVEN'}
              </div>
              <div className="result-amount">
                {formatCurrency(Math.abs(summary.profit || 0))}
              </div>
              <div className="result-margin">
                Profit Margin: {summary.profit_margin || 0}%
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Feed, treatments, husks and other expenses were four tables built from
          four near-identical schemas. One table, filtered. */}
      {activeTab === 'costs' && (
        <div className="section">
          <h2>Cost Records</h2>
          <div className="form-tabs">
            {COST_FILTERS.map(filter => (
              <button
                key={filter.id}
                className={costKind === filter.id ? 'active' : ''}
                onClick={() => setCostKind(filter.id)}
              >
                {filter.label}
              </button>
            ))}
          </div>

          {costs.length === 0 ? (
            <div className="empty-state"><p>No cost records</p></div>
          ) : (
            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Category</th>
                    <th>Description</th>
                    <th>Quantity</th>
                    <th>Amount</th>
                    <th>Supplier</th>
                  </tr>
                </thead>
                <tbody>
                  {costs.map(cost => (
                    <tr key={cost.id}>
                      <td>{formatDate(cost.incurred_on)}</td>
                      <td>{cost.category_name}</td>
                      <td>
                        {cost.description || '-'}
                        {cost.is_capital ? ' (equipment)' : ''}
                      </td>
                      <td className="highlight-primary">
                        {cost.quantity ? `${cost.quantity} ${cost.unit || ''}` : '-'}
                      </td>
                      <td className="highlight-warning">{formatCurrency(cost.amount)}</td>
                      <td>{cost.contact_name || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Revenue had no listing anywhere before: egg sales were buried inside
          the production record and bird sales were on their own page. */}
      {activeTab === 'sales' && (
        <div className="section">
          <h2>Sales</h2>
          {sales.length === 0 ? (
            <div className="empty-state"><p>No sales recorded</p></div>
          ) : (
            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Item</th>
                    <th>Quantity</th>
                    <th>Unit Price</th>
                    <th>Total</th>
                    <th>Received</th>
                    <th>Buyer</th>
                  </tr>
                </thead>
                <tbody>
                  {sales.map(sale => (
                    <tr key={sale.id}>
                      <td>{formatDate(sale.sale_date)}</td>
                      <td>{ITEM_LABELS[sale.item_type] || sale.item_type}</td>
                      <td>{sale.quantity} {sale.unit}</td>
                      <td>{formatCurrency(sale.unit_price)}</td>
                      <td className="highlight-primary">{formatCurrency(sale.total)}</td>
                      <td className={sale.amount_paid < sale.total ? 'highlight-warning' : ''}>
                        {formatCurrency(sale.amount_paid)}
                        {sale.amount_paid < sale.total && ' (owing)'}
                      </td>
                      <td>{sale.contact_name || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'production' && (
        <div className="section">
          <h2>Egg Collections</h2>
          {eggData.length === 0 ? (
            <div className="empty-state"><p>No egg records available</p></div>
          ) : (
            <>
              <div className="table-container">
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Collected</th>
                      <th>Broken</th>
                      <th>Saleable</th>
                      <th>Trays</th>
                      <th>Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {eggData.map(egg => {
                      const saleable = egg.eggs_collected - (egg.eggs_broken || 0);
                      return (
                        <tr key={egg.id}>
                          <td>{formatDate(egg.collected_on)}</td>
                          <td className="highlight-primary">{egg.eggs_collected}</td>
                          <td>{egg.eggs_broken || 0}</td>
                          <td>{saleable}</td>
                          <td>
                            {Math.floor(saleable / eggsPerTray)} + {saleable % eggsPerTray}
                          </td>
                          <td>{egg.notes || '-'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="form-hint">
                Eggs you sold are on the Sales tab — one collection can be sold over several
                days at different prices.
              </p>
            </>
          )}
        </div>
      )}

      {activeTab === 'birds' && (
        <div>
          <div className="section">
            <h2>Flock Movements</h2>
            {movements.length === 0 ? (
              <div className="empty-state"><p>No movements recorded</p></div>
            ) : (
              <div className="table-container">
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>What Happened</th>
                      <th>Birds</th>
                      <th>Cause</th>
                      <th>Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {movements.map(event => (
                      <tr key={event.id}>
                        <td>{formatDate(event.event_date)}</td>
                        <td>{event.event_type}</td>
                        <td className={event.event_type === 'added' ? 'highlight-primary' : 'highlight-warning'}>
                          {event.quantity}
                        </td>
                        <td>{event.cause || '-'}</td>
                        <td>{event.notes || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="section">
            <h2>Health Checks</h2>
            {healthChecks.length === 0 ? (
              <div className="empty-state"><p>No health checks recorded</p></div>
            ) : (
              <div className="table-container">
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Sick Birds</th>
                      <th>Symptoms</th>
                      <th>Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {healthChecks.map(check => (
                      <tr key={check.id}>
                        <td>{formatDate(check.observed_on)}</td>
                        <td className="highlight-warning">{check.sick_count}</td>
                        <td>{check.symptoms || '-'}</td>
                        <td>{check.notes || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default Reports;

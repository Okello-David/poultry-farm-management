import React, { useState, useEffect } from 'react';
import { recommendationsService, analyticsService } from '../services/api';
import { useBatch } from '../context/BatchContext';
import { formatCurrency } from '../utils/format';

/**
 * Renders the structured `finding` each rule returns.
 *
 * Rules used to build display strings server-side — emoji, ASCII banners and a
 * hardcoded `$` — which froze presentation somewhere the client could not
 * correct it, on a farm that deals in shillings. They emit data now, and this
 * is the one place that decides how it reads.
 */
const formatFinding = (finding) => {
  if (!finding) return null;
  const { metric, actual, expected, threshold, index, week_of_age } = finding;

  switch (metric) {
    case 'mortality_rate':
      return threshold !== undefined
        ? `Losses are ${actual}% against your ${threshold}% threshold — ${finding.birds_lost} of ${finding.of} birds.`
        : `Losses are ${actual}%, against ${expected}% normal for this breed by week ${week_of_age}.`;

    case 'hen_day_production':
      return `Laying ${actual}% at week ${week_of_age}, against ${expected}% expected` +
        (index != null ? ` — an index of ${index}.` : '.');

    case 'age_weeks':
      return `This flock is ${actual} weeks old; laying usually starts around ${expected} weeks.`;

    case 'breakage_rate':
      return `${actual}% of eggs are breaking, against a ${threshold}% threshold.`;

    case 'feed_g_per_bird_day':
      return `Feeding ${actual}g per bird per day, against ${expected}g expected for this breed and age.`;

    case 'profit':
      return `Running at a loss of ${formatCurrency(Math.abs(actual))} — ` +
        `${formatCurrency(finding.revenue)} in against ${formatCurrency(finding.cost)} out, ` +
        `costing ${formatCurrency(finding.cost_per_egg)} per egg.`;

    case 'outstanding':
      return `${formatCurrency(actual)} of ${formatCurrency(finding.of)} in sales has not been paid for.`;

    case 'recording_days':
      return `Only ${actual} days have been recorded in this period.`;

    default:
      return null;
  }
};

const CATEGORY_ICONS = {
  health: '🏥',
  production: '🥚',
  feed: '🌾',
  financial: '💰',
  data: '📋'
};

function Recommendations() {
  const { selectedBatchId, scope } = useBatch();
  const [data, setData] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    load();
  }, [selectedBatchId]);

  const load = async () => {
    try {
      setLoading(true);
      setError(null);
      // The recommendations response is grouped by flock and carries no farm
      // totals, so the stat cards come from analytics alongside it.
      const [recommendations, analyticsData] = await Promise.all([
        recommendationsService.get(scope),
        analyticsService.get(scope)
      ]);
      setData(recommendations);
      setAnalytics(analyticsData);
    } catch (err) {
      setError('Failed to load recommendations. Make sure the backend is running.');
      console.error('Recommendations error:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="page-loading">
        <div className="spinner"></div>
        <p>Loading recommendations...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="page-error">
        <p>{error}</p>
        <button onClick={load} className="btn btn-primary">Retry</button>
      </div>
    );
  }

  const flocks = data?.batches || [];
  const flock = analytics?.flock || {};
  const money = analytics?.financials || {};
  const profit = money.profit || 0;

  return (
    <div>
      <div className="page-header">
        <h1>Recommendations</h1>
        <p>What your records suggest you should look at</p>
      </div>

      <div className="stats-grid" style={{ marginBottom: '1.5rem' }}>
        <div className={`stat-card ${data?.high_priority_count > 0 ? 'alert' : ''}`}>
          <h3>High Priority</h3>
          <div className={`stat-value ${data?.high_priority_count > 0 ? 'warning' : ''}`}>
            {data?.high_priority_count || 0}
          </div>
          <div className="stat-detail">Worth acting on now</div>
        </div>
        <div className="stat-card">
          <h3>Total Suggestions</h3>
          <div className="stat-value">{data?.recommendations_count || 0}</div>
          <div className="stat-detail">Across {flocks.length} flocks</div>
        </div>
        <div className="stat-card highlight-revenue">
          <h3>Birds</h3>
          <div className="stat-value">{flock.current_birds || 0}</div>
          <div className="stat-detail">Losses: {flock.mortality_rate || 0}%</div>
        </div>
        <div className={`stat-card ${profit >= 0 ? 'highlight-profit' : 'highlight-loss'}`}>
          <h3>Net Profit</h3>
          <div className="stat-value">
            {profit >= 0 ? '+' : ''}{formatCurrency(profit)}
          </div>
          <div className="stat-detail">Margin: {money.profit_margin || 0}%</div>
        </div>
      </div>

      {flocks.length === 0 && (
        <div className="empty-state">
          <p>No active flocks yet. Create one on the Input Forms page to get advice.</p>
        </div>
      )}

      {/* Grouped per flock: advice is only meaningful against a flock's breed
          and age, so it cannot sensibly be shown as one flat list. */}
      {flocks.map(entry => (
        <div className="section" key={entry.batch.id}>
          <h2>
            {entry.batch.name}
            <span className="batch-indicator-label" style={{ marginLeft: '0.75rem' }}>
              {entry.batch.breed || 'breed not set'}
              {entry.batch.age_weeks != null ? ` · ${entry.batch.age_weeks} weeks` : ''}
              {` · ${entry.batch.initial_count} started`}
            </span>
          </h2>

          {entry.recommendations.length === 0 ? (
            <div className="chart-card">
              <p>Nothing to flag — this flock is tracking normally.</p>
            </div>
          ) : (
            <div className="recommendations-list">
            {entry.recommendations.map(rec => (
              <div className={`recommendation-card ${rec.priority}`} key={rec.id}>
                <div className="rec-header">
                  <h3>{CATEGORY_ICONS[rec.category] || '💡'} {rec.title}</h3>
                  <span className="rec-category">{rec.priority}</span>
                </div>

                {formatFinding(rec.finding) && (
                  <p className="rec-insight">{formatFinding(rec.finding)}</p>
                )}

                <p className="rec-action"><strong>What to do:</strong> {rec.action}</p>
              </div>
            ))}
            </div>
          )}

          {!entry.batch.breed && (
            <p className="form-hint">
              Set a breed for this flock and its production can be compared against what
              the bird should be doing at its age, rather than a flat target.
            </p>
          )}
        </div>
      ))}
    </div>
  );
}

export default Recommendations;

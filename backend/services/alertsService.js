const metrics = require('../domain/metrics');
const repos = require('../repositories');
const analytics = require('./analyticsService');

// Alerts are now persisted rather than recomputed on every poll.
//
// Previously they existed only for the length of a request, so acknowledging one
// was undone thirty seconds later by the next poll — and they were computed
// across the whole database rather than per farm.

const todayISO = () => new Date().toISOString().slice(0, 10);

/**
 * Percentage fall in daily collection against the previous seven days.
 * Returns null when there is no prior week to compare against.
 */
function productionDrop(farmId, batchId) {
  const day = 86400000;
  const now = new Date();
  const iso = (d) => d.toISOString().slice(0, 10);

  const recentStart = new Date(now.getTime() - 6 * day);
  const priorEnd = new Date(now.getTime() - 7 * day);
  const priorStart = new Date(now.getTime() - 13 * day);

  const recent = repos.eggCollections.totals({
    farm_id: farmId, batch_id: batchId,
    start_date: iso(recentStart), end_date: iso(now)
  });
  const prior = repos.eggCollections.totals({
    farm_id: farmId, batch_id: batchId,
    start_date: iso(priorStart), end_date: iso(priorEnd)
  });

  if (!prior.records || prior.collected === 0) return null;

  const recentAvg = (recent.collected || 0) / 7;
  const priorAvg = prior.collected / 7;

  // Only the prior average needs to be positive. Requiring both meant a
  // collapse to zero — the worst case — reported a 0% drop and alerted nobody.
  return metrics.round(((priorAvg - recentAvg) / priorAvg) * 100);
}

/** Evaluate every rule for a farm and record anything newly triggered. */
function evaluate(farmId) {
  const settings = repos.settings.get(farmId) || {
    mortality_threshold_pct: 5,
    sick_threshold_pct: 5,
    production_drop_threshold_pct: 20
  };

  const triggered_on = todayISO();
  const batches = repos.batches.getAll({ farm_id: farmId, status: 'active' });
  const raised = [];

  for (const batch of batches) {
    const view = analytics.batchAnalytics(batch.id, { farm_id: farmId });
    if (!view) continue;

    // Mortality against the flock's true starting count.
    if (view.flock.mortality_rate > settings.mortality_threshold_pct) {
      raised.push({
        farm_id: farmId,
        batch_id: batch.id,
        alert_type: 'mortality',
        severity: view.flock.mortality_rate > settings.mortality_threshold_pct * 2
          ? 'critical' : 'warning',
        triggered_on,
        value: view.flock.mortality_rate,
        threshold: settings.mortality_threshold_pct,
        message: `${batch.name}: ${view.flock.mortality_rate}% of birds lost, ` +
                 `above the ${settings.mortality_threshold_pct}% threshold.`
      });
    }

    if (view.flock.sick_rate > settings.sick_threshold_pct) {
      raised.push({
        farm_id: farmId,
        batch_id: batch.id,
        alert_type: 'sick',
        severity: view.flock.sick_rate > settings.sick_threshold_pct * 2
          ? 'critical' : 'warning',
        triggered_on,
        value: view.flock.sick_rate,
        threshold: settings.sick_threshold_pct,
        message: `${batch.name}: ${view.flock.sick_count} birds sick ` +
                 `(${view.flock.sick_rate}% of the flock).`
      });
    }

    // Laying well below what this breed should manage at this age. A flat
    // threshold could not tell a 12-week flock from an 80-week one.
    if (view.benchmark && view.benchmark.lay_performance_index !== null &&
        view.benchmark.expected_lay_rate_pct > 0 &&
        view.benchmark.lay_performance_index < 80) {
      raised.push({
        farm_id: farmId,
        batch_id: batch.id,
        alert_type: 'underproduction',
        severity: view.benchmark.lay_performance_index < 60 ? 'critical' : 'warning',
        triggered_on,
        value: view.benchmark.actual_lay_rate_pct,
        threshold: view.benchmark.expected_lay_rate_pct,
        message: `${batch.name}: laying ${view.benchmark.actual_lay_rate_pct}% at ` +
                 `week ${view.benchmark.week_of_age}, against ` +
                 `${view.benchmark.expected_lay_rate_pct}% expected for ` +
                 `${batch.breed_name || 'this breed'}.`
      });
    }

    const drop = productionDrop(farmId, batch.id);
    if (drop !== null && drop > settings.production_drop_threshold_pct) {
      raised.push({
        farm_id: farmId,
        batch_id: batch.id,
        alert_type: 'production_drop',
        severity: drop > 30 ? 'critical' : 'warning',
        triggered_on,
        value: drop,
        threshold: settings.production_drop_threshold_pct,
        message: `${batch.name}: egg collection down ${drop}% against the previous week.`
      });
    }
  }

  for (const alert of raised) {
    repos.alerts.raise(alert);
  }

  return raised.length;
}

function getAlerts(farmId) {
  evaluate(farmId);
  const open = repos.alerts.open(farmId);

  return {
    hasAlerts: open.length > 0,
    alertCount: open.length,
    criticalCount: open.filter(a => a.severity === 'critical').length,
    alerts: open
  };
}

function acknowledge(id, farmId, userId) {
  return repos.alerts.acknowledge(id, farmId, userId);
}

module.exports = { getAlerts, acknowledge, evaluate, productionDrop };

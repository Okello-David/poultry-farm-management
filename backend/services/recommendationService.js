const repos = require('../repositories');
const analytics = require('./analyticsService');

// Advice, as a registry of independent rules.
//
// Three things changed. It was a 160-line if-chain in one function, so a rule
// could not be tested or added in isolation. It compared every flock to the same
// flat constants regardless of age or breed, which is meaningless for a 12-week
// flock and for an 80-week one. And it built display strings server-side —
// emoji, ASCII banners and a hardcoded `$` — freezing presentation where the
// client could not correct or localise it.
//
// Each rule now returns structured data and one concrete next step. Rendering,
// including currency, belongs to the client.

const rules = [
  {
    id: 'mortality-high',
    category: 'health',
    applies: ({ view, settings }) =>
      view.flock.mortality_rate > settings.mortality_threshold_pct,
    build: ({ view, settings }) => ({
      priority: view.flock.mortality_rate > settings.mortality_threshold_pct * 2
        ? 'high' : 'medium',
      title: 'Losses above your threshold',
      finding: {
        metric: 'mortality_rate',
        actual: view.flock.mortality_rate,
        threshold: settings.mortality_threshold_pct,
        birds_lost: view.flock.total_losses,
        of: view.batch.initial_count
      },
      action: 'Check ventilation and stocking density, and look for disease in the affected pen.'
    })
  },

  {
    id: 'mortality-vs-breed',
    category: 'health',
    applies: ({ view }) =>
      view.benchmark && view.benchmark.mortality_vs_expected !== null &&
      view.benchmark.mortality_vs_expected > 2,
    build: ({ view }) => ({
      priority: 'medium',
      title: 'Losses higher than normal for this breed',
      finding: {
        metric: 'mortality_rate',
        actual: view.flock.mortality_rate,
        expected: view.benchmark.expected_cumulative_mortality_pct,
        week_of_age: view.benchmark.week_of_age
      },
      action: 'Compare against your last flock at the same age to see if this is a pattern.'
    })
  },

  {
    id: 'laying-below-standard',
    category: 'production',
    applies: ({ view }) =>
      view.benchmark &&
      view.benchmark.expected_lay_rate_pct > 0 &&
      view.benchmark.lay_performance_index !== null &&
      view.benchmark.lay_performance_index < 90,
    build: ({ view }) => ({
      priority: view.benchmark.lay_performance_index < 70 ? 'high' : 'medium',
      title: 'Laying below the breed standard for this age',
      finding: {
        metric: 'hen_day_production',
        actual: view.benchmark.actual_lay_rate_pct,
        expected: view.benchmark.expected_lay_rate_pct,
        index: view.benchmark.lay_performance_index,
        week_of_age: view.benchmark.week_of_age
      },
      action: 'Check feed quantity and quality first, then water supply, then lighting hours.'
    })
  },

  {
    id: 'not-yet-laying',
    category: 'production',
    applies: ({ view }) =>
      view.batch.bird_type !== 'broiler' &&
      view.batch.age_weeks !== null && view.batch.age_weeks < 18 &&
      view.eggs.collected === 0,
    build: ({ view }) => ({
      priority: 'low',
      title: 'Too young to lay yet',
      finding: {
        metric: 'age_weeks',
        actual: view.batch.age_weeks,
        expected: 18
      },
      action: `Nothing to do. Expect the first eggs at around week 18 — roughly ` +
              `${Math.max(0, 18 - view.batch.age_weeks)} weeks away.`
    })
  },

  {
    id: 'breakage-high',
    category: 'quality',
    applies: ({ view }) => view.eggs.breakage_rate > 3 && view.eggs.collected > 50,
    build: ({ view }) => ({
      priority: view.eggs.breakage_rate > 8 ? 'high' : 'medium',
      title: 'More eggs breaking than expected',
      finding: {
        metric: 'breakage_rate',
        actual: view.eggs.breakage_rate,
        threshold: 3,
        broken: view.eggs.broken,
        of: view.eggs.collected
      },
      action: 'Add or refresh nest bedding and collect more often during peak laying.'
    })
  },

  {
    id: 'feed-above-standard',
    category: 'efficiency',
    applies: ({ view }) =>
      view.benchmark && view.benchmark.expected_feed_g_per_bird_day > 0 &&
      view.feed.g_per_bird_day >
        view.benchmark.expected_feed_g_per_bird_day * 1.15,
    build: ({ view }) => ({
      priority: 'medium',
      title: 'Feeding more than the breed needs',
      finding: {
        metric: 'feed_g_per_bird_day',
        actual: view.feed.g_per_bird_day,
        expected: view.benchmark.expected_feed_g_per_bird_day
      },
      action: 'Check for spillage and rodents, and confirm feeders are not overfilled.'
    })
  },

  {
    id: 'operating-at-a-loss',
    category: 'financial',
    applies: ({ view }) => view.financials.profit < 0 && view.financials.revenue.total > 0,
    build: ({ view }) => ({
      priority: 'high',
      title: 'This flock is running at a loss',
      finding: {
        metric: 'profit',
        actual: view.financials.profit,
        revenue: view.financials.revenue.total,
        cost: view.financials.costs.total,
        cost_per_egg: view.financials.cost_per_egg
      },
      action: 'Feed is usually the largest cost — compare your feed price per kg against other suppliers.'
    })
  },

  {
    id: 'money-owed',
    category: 'financial',
    applies: ({ view }) => view.financials.outstanding > 0,
    build: ({ view }) => ({
      priority: view.financials.outstanding > view.financials.revenue.total * 0.3
        ? 'high' : 'low',
      title: 'Money owed to you',
      finding: {
        metric: 'outstanding',
        actual: view.financials.outstanding,
        of: view.financials.revenue.total
      },
      action: 'Follow up the unpaid sales on the Sales page.'
    })
  },

  {
    id: 'no-recent-records',
    category: 'recording',
    applies: ({ view }) =>
      view.batch.status === 'active' &&
      view.period.days > 7 && view.eggs.recording_days < view.period.days * 0.5,
    build: ({ view }) => ({
      priority: 'medium',
      title: 'Gaps in your records',
      finding: {
        metric: 'recording_days',
        actual: view.eggs.recording_days,
        expected: view.period.days
      },
      action: 'Averages are calculated from the days you record, so gaps make them unreliable.'
    })
  }
];

const PRIORITY_ORDER = { high: 0, medium: 1, low: 2 };

function forBatch(batchId, filters) {
  const view = analytics.batchAnalytics(batchId, filters);
  if (!view) return null;

  const settings = repos.settings.get(filters.farm_id) || {
    mortality_threshold_pct: 5,
    sick_threshold_pct: 5,
    production_drop_threshold_pct: 20
  };

  const context = { view, settings };

  const recommendations = rules
    .filter(rule => {
      try {
        return rule.applies(context);
      } catch (e) {
        // A rule that cannot evaluate (missing benchmark, no records yet) simply
        // does not fire. One broken rule must not take the whole page down.
        return false;
      }
    })
    .map(rule => ({
      id: rule.id,
      category: rule.category,
      ...rule.build(context)
    }))
    .sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]);

  return {
    batch: view.batch,
    recommendations_count: recommendations.length,
    high_priority_count: recommendations.filter(r => r.priority === 'high').length,
    recommendations
  };
}

function getRecommendations(filters) {
  if (filters.batch_id) {
    const single = forBatch(filters.batch_id, filters);
    if (!single) {
      const error = new Error('Batch not found');
      error.statusCode = 404;
      throw error;
    }
    return { batches: [single], ...counts([single]) };
  }

  const batches = repos.batches.getAll({ farm_id: filters.farm_id, status: 'active' });
  const results = batches
    .map(batch => forBatch(batch.id, filters))
    .filter(Boolean);

  return { batches: results, ...counts(results) };
}

const counts = (results) => ({
  recommendations_count: results.reduce((n, r) => n + r.recommendations_count, 0),
  high_priority_count: results.reduce((n, r) => n + r.high_priority_count, 0)
});

module.exports = { getRecommendations, forBatch, rules };

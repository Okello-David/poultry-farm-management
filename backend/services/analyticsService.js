const metrics = require('../domain/metrics');
const repos = require('../repositories');

// Analytics over the event-ledger schema.
//
// Every rate here now has an honest denominator. The previous implementation
// summed a per-record `total_birds` snapshot column and divided by it, so the
// mortality rate fell as more days were recorded — the farmer's own diligence
// made the farm look healthier.

const todayISO = () => new Date().toISOString().slice(0, 10);

/**
 * Flock population and losses for one batch, as at a date.
 * Losses come from bird_events; sales come from `sales`, because a bird sale is
 * one commercial event and is recorded once, in the revenue table.
 */
function flockState(batch, filters) {
  const asOf = filters.end_date || todayISO();
  const scope = { farm_id: filters.farm_id, batch_id: batch.id, end_date: asOf };

  const movements = repos.birdEvents.movementTotals(scope);
  movements.sold = repos.sales.birdsSold(scope);

  return {
    asOf,
    movements,
    current: metrics.population(batch.initial_count, movements),
    losses: metrics.totalLosses(movements),
    mortalityRate: metrics.mortalityRate(batch.initial_count, movements),
    ageWeeks: metrics.ageInWeeks(batch.start_date, asOf, batch.age_at_start_days)
  };
}

/**
 * Bird-days over the reporting window — the correct denominator for hen-day
 * production when the flock changes size mid-period.
 *
 * Approximated as the mean of the opening and closing population times the
 * number of days. Exact day-by-day integration would need a row per day and is
 * not worth it at this precision.
 */
function birdDays(batch, filters) {
  const end = filters.end_date || todayISO();
  const start = filters.start_date || batch.start_date;

  const startState = repos.birdEvents.movementTotals({
    farm_id: filters.farm_id, batch_id: batch.id, end_date: start
  });
  startState.sold = repos.sales.birdsSold({
    farm_id: filters.farm_id, batch_id: batch.id, end_date: start
  });

  const endState = repos.birdEvents.movementTotals({
    farm_id: filters.farm_id, batch_id: batch.id, end_date: end
  });
  endState.sold = repos.sales.birdsSold({
    farm_id: filters.farm_id, batch_id: batch.id, end_date: end
  });

  const opening = metrics.population(batch.initial_count, startState);
  const closing = metrics.population(batch.initial_count, endState);

  const days = Math.max(
    1,
    Math.floor(
      (new Date(`${end}T00:00:00Z`) - new Date(`${start}T00:00:00Z`)) / 86400000
    ) + 1
  );

  return { days, opening, closing, birdDays: ((opening + closing) / 2) * days };
}

/**
 * Costs, revenue and profit for a scope. One grouped query per side.
 *
 * `by_kind` and `by_item` are arrays of rows, deliberately the same shape
 * financialService.getSummary returns. They used to be keyed maps here and
 * arrays there — two encodings of one concept, so the frontend needed two
 * formatters for the same table and a category added in one place appeared in
 * only one of them.
 */
function financials(filters, batch) {
  const costRows = repos.costs.totalsByKind(filters);
  const saleRows = repos.sales.totalsByItem(filters);

  const totalCostFromRows = costRows.reduce((sum, row) => sum + row.amount, 0);

  // The birds themselves are a real cost of the flock. It previously had nowhere
  // to go, so per-flock profit was overstated by the largest single outlay.
  const acquisition = batch ? (batch.acquisition_cost || 0) : 0;
  const totalCost = totalCostFromRows + acquisition;

  const totalRevenue = saleRows.reduce((sum, row) => sum + row.revenue, 0);
  const totalPaid = saleRows.reduce((sum, row) => sum + row.paid, 0);

  return {
    costs: {
      by_kind: costRows,
      operating: totalCostFromRows,
      acquisition,
      total: totalCost
    },
    revenue: {
      by_item: saleRows.map(row => ({
        item_type: row.item_type,
        revenue: row.revenue,
        quantity: row.quantity,
        records: row.records
      })),
      total: totalRevenue,
      received: totalPaid,
      outstanding: totalRevenue - totalPaid
    },
    // Kept at the top level too: recommendationService reads these directly.
    received: totalPaid,
    outstanding: totalRevenue - totalPaid,
    profit: metrics.profit(totalRevenue, totalCost),
    profit_margin: metrics.profitMargin(totalRevenue, totalCost)
  };
}

/** Full analytics for a single flock. */
function batchAnalytics(batchId, filters) {
  const batch = repos.batches.getById(batchId, filters.farm_id);
  if (!batch) return null;

  const scope = { ...filters, batch_id: batch.id };
  const state = flockState(batch, scope);
  const window = birdDays(batch, scope);
  const eggs = repos.eggCollections.totals(scope);
  const money = financials(scope, batch);
  const feedKg = repos.costs.feedKg(scope);
  const health = repos.healthObservations.latest(scope);

  const saleable = (eggs.collected || 0) - (eggs.broken || 0);

  const standards = batch.breed_id ? repos.breeds.standardsFor(batch.breed_id) : [];
  const expected = state.ageWeeks !== null
    ? metrics.expectedForWeek(standards, state.ageWeeks)
    : null;

  const henDay = metrics.henDayProduction(eggs.collected || 0, window.birdDays);

  return {
    batch: {
      id: batch.id,
      name: batch.name,
      breed: batch.breed_name,
      bird_type: batch.bird_type,
      status: batch.status,
      start_date: batch.start_date,
      initial_count: batch.initial_count,
      age_weeks: state.ageWeeks
    },
    period: {
      start_date: filters.start_date || batch.start_date,
      end_date: state.asOf,
      days: window.days,
      // Exposed so the farm-level roll-up can sum bird-days across flocks
      // without re-running every movement query.
      bird_days: window.birdDays
    },
    flock: {
      current_birds: state.current,
      opening_birds: window.opening,
      added: state.movements.added,
      died: state.movements.died,
      culled: state.movements.culled,
      lost: state.movements.lost,
      sold: state.movements.sold,
      total_losses: state.losses,
      mortality_rate: state.mortalityRate,
      sick_count: health ? health.sick_count : 0,
      sick_rate: metrics.sickRate(health ? health.sick_count : 0, state.current)
    },
    eggs: {
      collected: eggs.collected || 0,
      broken: eggs.broken || 0,
      saleable,
      breakage_rate: metrics.breakageRate(eggs.collected || 0, eggs.broken || 0),
      hen_day_production: henDay,
      eggs_per_bird: metrics.eggsPerBird(eggs.collected || 0, state.current),
      recording_days: eggs.records || 0
    },
    feed: {
      total_kg: feedKg,
      g_per_bird_day: metrics.feedPerBirdPerDay(feedKg, window.birdDays),
      kg_per_dozen: metrics.feedConversionPerDozen(feedKg, saleable)
    },
    financials: {
      ...money,
      cost_per_egg: metrics.costPerEgg(money.costs.total, saleable)
    },
    // Actual against what this breed should be doing at this age. A flat
    // threshold judged a 12-week flock and an 80-week flock identically.
    benchmark: expected ? {
      week_of_age: state.ageWeeks,
      expected_lay_rate_pct: expected.expected_lay_rate_pct,
      actual_lay_rate_pct: henDay,
      lay_performance_index: metrics.performanceIndex(henDay, expected.expected_lay_rate_pct),
      expected_feed_g_per_bird_day: expected.expected_feed_g_per_bird_day,
      expected_cumulative_mortality_pct: expected.expected_cumulative_mortality_pct,
      mortality_vs_expected: expected.expected_cumulative_mortality_pct
        ? metrics.round(state.mortalityRate - expected.expected_cumulative_mortality_pct)
        : null
    } : null
  };
}

/** Analytics across every flock, or one when batch_id is supplied. */
function getAnalytics(filters) {
  if (filters.batch_id) {
    const single = batchAnalytics(filters.batch_id, filters);
    if (!single) {
      const error = new Error('Batch not found');
      error.statusCode = 404;
      throw error;
    }
    return single;
  }

  const batches = repos.batches.getAll({ farm_id: filters.farm_id });
  const perBatch = batches
    .map(batch => batchAnalytics(batch.id, filters))
    .filter(Boolean);

  // financials() only knows a flock's acquisition cost when given one batch, so
  // at farm level it is summed across every flock and folded in here.
  const money = financials(filters, null);
  const acquisition = batches.reduce((sum, b) => sum + (b.acquisition_cost || 0), 0);
  money.costs.acquisition = acquisition;
  money.costs.total = money.costs.operating + acquisition;
  money.profit = metrics.profit(money.revenue.total, money.costs.total);
  money.profit_margin = metrics.profitMargin(money.revenue.total, money.costs.total);

  const eggs = repos.eggCollections.totals(filters);
  const saleable = (eggs.collected || 0) - (eggs.broken || 0);
  const feedKg = repos.costs.feedKg(filters);

  const totals = perBatch.reduce((acc, b) => ({
    current_birds: acc.current_birds + b.flock.current_birds,
    initial_birds: acc.initial_birds + b.batch.initial_count,
    losses: acc.losses + b.flock.total_losses,
    sick: acc.sick + b.flock.sick_count,
    // Bird-days are additive across flocks, which is what makes hen-day
    // production and feed-per-bird meaningful at farm level rather than
    // per-flock only.
    bird_days: acc.bird_days + b.period.bird_days
  }), { current_birds: 0, initial_birds: 0, losses: 0, sick: 0, bird_days: 0 });

  return {
    period: {
      start_date: filters.start_date || 'all',
      end_date: filters.end_date || todayISO()
    },
    flock: {
      active_batches: batches.filter(b => b.status === 'active').length,
      total_batches: batches.length,
      current_birds: totals.current_birds,
      initial_birds: totals.initial_birds,
      total_losses: totals.losses,
      mortality_rate: metrics.round(
        metrics.safeDivide(totals.losses, totals.initial_birds) * 100
      ),
      sick_count: totals.sick,
      sick_rate: metrics.sickRate(totals.sick, totals.current_birds)
    },
    eggs: {
      collected: eggs.collected || 0,
      broken: eggs.broken || 0,
      saleable,
      breakage_rate: metrics.breakageRate(eggs.collected || 0, eggs.broken || 0),
      hen_day_production: metrics.henDayProduction(eggs.collected || 0, totals.bird_days),
      eggs_per_bird: metrics.eggsPerBird(eggs.collected || 0, totals.current_birds),
      recording_days: eggs.records || 0
    },
    feed: {
      total_kg: feedKg,
      g_per_bird_day: metrics.feedPerBirdPerDay(feedKg, totals.bird_days),
      kg_per_dozen: metrics.feedConversionPerDozen(feedKg, saleable)
    },
    financials: {
      ...money,
      cost_per_egg: metrics.costPerEgg(money.costs.total, saleable)
    },
    batches: perBatch.map(b => ({
      batch_id: b.batch.id,
      batch_name: b.batch.name,
      status: b.batch.status,
      age_weeks: b.batch.age_weeks,
      current_birds: b.flock.current_birds,
      mortality_rate: b.flock.mortality_rate,
      hen_day_production: b.eggs.hen_day_production,
      lay_performance_index: b.benchmark ? b.benchmark.lay_performance_index : null,
      profit: b.financials.profit
    }))
  };
}

module.exports = {
  getAnalytics,
  batchAnalytics,
  flockState,
  birdDays,
  financials
};

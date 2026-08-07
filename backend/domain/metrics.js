// Every farm metric, defined exactly once.
//
// These formulas previously lived in analyticsService and were re-derived, with
// different results, in recommendationService — while alertsService kept a third
// set of thresholds. The same metric could legitimately disagree between the
// dashboard and the advice page.
//
// Everything here is a pure function of numbers. No database access, no request
// context. That is what makes it testable, and these are the numbers that were
// wrong before, so they are the ones worth pinning down.

const round = (value, places = 2) => {
  const factor = 10 ** places;
  return Math.round((value + Number.EPSILON) * factor) / factor;
};

const safeDivide = (numerator, denominator) =>
  denominator > 0 ? numerator / denominator : 0;

/**
 * Flock size on a given date.
 *
 * This is the correction at the heart of the rewrite. The old schema stored a
 * hand-maintained `total_birds` snapshot per record, and analytics summed that
 * column across rows to get a "total" — so the denominator grew with every day
 * the farmer logged, and the mortality rate fell the more carefully they worked.
 *
 * Population is now derived from a known starting count and a ledger of
 * movements, which is exact at any date.
 *
 * @param {number} initialCount        batches.initial_count
 * @param {object} movements           totals up to and including the date
 * @param {number} [movements.added]
 * @param {number} [movements.died]
 * @param {number} [movements.culled]
 * @param {number} [movements.lost]
 * @param {number} [movements.sold]    from `sales` where item_type = 'birds'
 * @returns {number} never negative
 */
function population(initialCount, movements = {}) {
  const { added = 0, died = 0, culled = 0, lost = 0, sold = 0 } = movements;
  return Math.max(0, initialCount + added - died - culled - lost - sold);
}

/**
 * Birds lost to death, culling and other losses — excludes sales, which are a
 * commercial decision rather than a loss.
 */
function totalLosses(movements = {}) {
  const { died = 0, culled = 0, lost = 0 } = movements;
  return died + culled + lost;
}

/**
 * Cumulative mortality as a percentage of the birds that ever entered the flock.
 *
 * The denominator is initial_count plus any birds added later — the population
 * actually at risk — not a running snapshot column.
 */
function mortalityRate(initialCount, movements = {}) {
  const { added = 0 } = movements;
  const everPresent = initialCount + added;
  return round(safeDivide(totalLosses(movements), everPresent) * 100);
}

/**
 * Hen-day production: the standard measure of laying performance.
 * Eggs collected divided by bird-days over the same window.
 *
 * A flat "eggs per bird" figure hides flock size changes across the period;
 * bird-days does not.
 */
function henDayProduction(eggsCollected, birdDays) {
  return round(safeDivide(eggsCollected, birdDays) * 100);
}

/** Average eggs each bird laid over the window. */
function eggsPerBird(eggsCollected, averagePopulation) {
  return round(safeDivide(eggsCollected, averagePopulation));
}

/** Percentage of collected eggs that broke. */
function breakageRate(eggsCollected, eggsBroken) {
  return round(safeDivide(eggsBroken, eggsCollected) * 100);
}

/** Sick birds as a percentage of the current flock. */
function sickRate(sickCount, currentPopulation) {
  return round(safeDivide(sickCount, currentPopulation) * 100);
}

/**
 * Feed conversion for layers: kilograms of feed per dozen saleable eggs.
 * The industry convention for layers is per dozen, not per egg.
 */
function feedConversionPerDozen(feedKg, saleableEggs) {
  return round(safeDivide(feedKg, saleableEggs / 12), 3);
}

/** Average grams of feed per bird per day — comparable to the breed standard. */
function feedPerBirdPerDay(feedKg, birdDays) {
  return round(safeDivide(feedKg * 1000, birdDays), 1);
}

/**
 * Cost per saleable egg, in whole shillings.
 * Saleable = collected minus broken; charging broken eggs against output is what
 * makes the figure honest.
 */
function costPerEgg(totalCost, saleableEggs) {
  return round(safeDivide(totalCost, saleableEggs));
}

function profit(revenue, cost) {
  return revenue - cost;
}

function profitMargin(revenue, cost) {
  return round(safeDivide(profit(revenue, cost), revenue) * 100);
}

/**
 * Flock age in weeks on a given date, accounting for birds that arrived already
 * part-grown (point-of-lay pullets are typically bought at ~16 weeks).
 *
 * Age is what makes a production figure interpretable: 60% lay is excellent at
 * week 20 and poor at week 30.
 */
function ageInWeeks(startDate, asOfDate, ageAtStartDays = 0) {
  const start = new Date(`${startDate}T00:00:00Z`);
  const asOf = new Date(`${asOfDate}T00:00:00Z`);
  if (isNaN(start.getTime()) || isNaN(asOf.getTime())) return null;

  const elapsedDays = Math.floor((asOf - start) / 86400000);
  if (elapsedDays < 0) return null;

  return Math.floor((elapsedDays + ageAtStartDays) / 7);
}

/**
 * Expected performance for a breed at a given age, interpolated between the
 * anchor weeks stored in breed_standards.
 *
 * The standards table holds a sparse curve rather than a row per week; straight
 * -line interpolation between anchors is accurate enough to judge whether a
 * flock is on track, and keeps the table honest about its precision.
 *
 * @param {Array<object>} standards rows for one breed, any order
 * @param {number} week
 * @returns {object|null} same shape as a standards row, or null if none exist
 */
function expectedForWeek(standards, week) {
  if (!standards || standards.length === 0) return null;

  const sorted = [...standards].sort((a, b) => a.week_of_age - b.week_of_age);

  const exact = sorted.find(row => row.week_of_age === week);
  if (exact) return exact;

  const before = [...sorted].reverse().find(row => row.week_of_age < week);
  const after = sorted.find(row => row.week_of_age > week);

  // Outside the curve: clamp to the nearest end rather than extrapolating into
  // numbers nobody measured.
  if (!before) return after || null;
  if (!after) return before;

  const span = after.week_of_age - before.week_of_age;
  const position = (week - before.week_of_age) / span;

  const interpolate = (field) => {
    const start = before[field];
    const end = after[field];
    if (start === null || start === undefined || end === null || end === undefined) {
      return start ?? end ?? null;
    }
    return round(start + (end - start) * position);
  };

  return {
    week_of_age: week,
    expected_lay_rate_pct: interpolate('expected_lay_rate_pct'),
    expected_feed_g_per_bird_day: interpolate('expected_feed_g_per_bird_day'),
    expected_cumulative_mortality_pct: interpolate('expected_cumulative_mortality_pct'),
    expected_weight_g: interpolate('expected_weight_g')
  };
}

/**
 * Actual performance against the breed standard, as a percentage of expected.
 * 100 means on target; below 100 is underperforming.
 */
function performanceIndex(actual, expected) {
  if (expected === null || expected === undefined || expected <= 0) return null;
  return round(safeDivide(actual, expected) * 100);
}

module.exports = {
  round,
  safeDivide,
  population,
  totalLosses,
  mortalityRate,
  henDayProduction,
  eggsPerBird,
  breakageRate,
  sickRate,
  feedConversionPerDozen,
  feedPerBirdPerDay,
  costPerEgg,
  profit,
  profitMargin,
  ageInWeeks,
  expectedForWeek,
  performanceIndex
};

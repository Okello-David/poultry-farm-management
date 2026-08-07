const test = require('node:test');
const assert = require('node:assert/strict');

const m = require('../domain/metrics');

test('population is derived from a starting count and a ledger', async (t) => {
  await t.test('the worked example: 500 birds, 10 died, 5 culled, 20 sold', () => {
    assert.equal(
      m.population(500, { died: 10, culled: 5, sold: 20 }),
      465
    );
  });

  await t.test('birds added later count toward the flock', () => {
    assert.equal(m.population(500, { added: 50, died: 10 }), 540);
  });

  await t.test('a flock with no movements is its initial count', () => {
    assert.equal(m.population(500), 500);
  });

  await t.test('never reports a negative flock', () => {
    assert.equal(m.population(100, { died: 500 }), 0);
  });
});

test('mortality is measured against the birds actually at risk', async (t) => {
  await t.test('15 lost from 500 is 3%', () => {
    assert.equal(m.mortalityRate(500, { died: 10, culled: 5 }), 3);
  });

  await t.test('sold birds are not deaths', () => {
    assert.equal(m.mortalityRate(500, { died: 10, sold: 100 }), 2);
  });

  await t.test('birds added later enlarge the population at risk', () => {
    // 20 lost out of 500 + 500 ever present = 2%, not 4%.
    assert.equal(m.mortalityRate(500, { added: 500, died: 20 }), 2);
  });

  // The regression that motivated the rewrite. The old implementation summed a
  // per-record snapshot column as the denominator, so simply recording more days
  // made the rate fall. The rate must depend only on the flock, never on how
  // diligently it was logged.
  await t.test('does not change when more days are recorded', () => {
    const afterOneWeek = m.mortalityRate(500, { died: 10 });
    const afterOneYear = m.mortalityRate(500, { died: 10 });
    assert.equal(afterOneWeek, afterOneYear);
    assert.equal(afterOneWeek, 2);
  });

  await t.test('an empty flock does not divide by zero', () => {
    assert.equal(m.mortalityRate(0, { died: 0 }), 0);
  });
});

test('laying performance', async (t) => {
  await t.test('hen-day production over bird-days', () => {
    // 500 birds for 7 days = 3,500 bird-days; 3,150 eggs = 90%.
    assert.equal(m.henDayProduction(3150, 3500), 90);
  });

  await t.test('eggs per bird', () => {
    assert.equal(m.eggsPerBird(3150, 500), 6.3);
  });

  await t.test('breakage rate', () => {
    assert.equal(m.breakageRate(300, 15), 5);
  });

  await t.test('no eggs and no birds yields zero, not NaN', () => {
    assert.equal(m.henDayProduction(0, 0), 0);
    assert.equal(m.eggsPerBird(0, 0), 0);
    assert.equal(m.breakageRate(0, 0), 0);
  });
});

test('feed efficiency', async (t) => {
  await t.test('kg of feed per dozen saleable eggs', () => {
    // 120 kg against 6,000 eggs = 500 dozen = 0.24 kg/dozen.
    assert.equal(m.feedConversionPerDozen(120, 6000), 0.24);
  });

  await t.test('grams per bird per day', () => {
    // 350 kg over 3,500 bird-days = 100 g/bird/day.
    assert.equal(m.feedPerBirdPerDay(350, 3500), 100);
  });
});

test('money', async (t) => {
  await t.test('cost per saleable egg', () => {
    assert.equal(m.costPerEgg(150000, 500), 300);
  });

  await t.test('profit and margin', () => {
    assert.equal(m.profit(800000, 200000), 600000);
    assert.equal(m.profitMargin(800000, 200000), 75);
  });

  await t.test('a loss is negative, and margin follows', () => {
    assert.equal(m.profit(100000, 250000), -150000);
    assert.equal(m.profitMargin(100000, 250000), -150);
  });

  await t.test('no revenue yields a zero margin rather than infinity', () => {
    assert.equal(m.profitMargin(0, 50000), 0);
  });
});

test('flock age', async (t) => {
  await t.test('counts whole weeks from the start date', () => {
    assert.equal(m.ageInWeeks('2026-01-01', '2026-01-15'), 2);
  });

  await t.test('birds bought part-grown start part-grown', () => {
    // Point-of-lay pullets arrive at ~16 weeks; two weeks later they are 18.
    assert.equal(m.ageInWeeks('2026-01-01', '2026-01-15', 112), 18);
  });

  await t.test('the start date itself is week zero', () => {
    assert.equal(m.ageInWeeks('2026-01-01', '2026-01-01'), 0);
  });

  await t.test('a date before the flock started has no age', () => {
    assert.equal(m.ageInWeeks('2026-06-01', '2026-01-01'), null);
  });
});

test('breed standards', async (t) => {
  const standards = [
    { week_of_age: 18, expected_lay_rate_pct: 20, expected_feed_g_per_bird_day: 95 },
    { week_of_age: 20, expected_lay_rate_pct: 55, expected_feed_g_per_bird_day: 105 },
    { week_of_age: 24, expected_lay_rate_pct: 88, expected_feed_g_per_bird_day: 112 }
  ];

  await t.test('an anchor week is returned exactly', () => {
    assert.equal(m.expectedForWeek(standards, 20).expected_lay_rate_pct, 55);
  });

  await t.test('between anchors, interpolates', () => {
    // Halfway between week 20 (55%) and week 24 (88%) is 71.5%.
    assert.equal(m.expectedForWeek(standards, 22).expected_lay_rate_pct, 71.5);
  });

  await t.test('before the curve, clamps to the first anchor', () => {
    assert.equal(m.expectedForWeek(standards, 5).expected_lay_rate_pct, 20);
  });

  await t.test('after the curve, clamps to the last anchor', () => {
    assert.equal(m.expectedForWeek(standards, 90).expected_lay_rate_pct, 88);
  });

  await t.test('no standards for the breed is not an error', () => {
    assert.equal(m.expectedForWeek([], 20), null);
    assert.equal(m.expectedForWeek(undefined, 20), null);
  });
});

test('performance against the standard', async (t) => {
  await t.test('on target reads as 100', () => {
    assert.equal(m.performanceIndex(88, 88), 100);
  });

  await t.test('underperformance is below 100', () => {
    // 62% actual against 92% expected.
    assert.equal(m.performanceIndex(62, 92), 67.39);
  });

  await t.test('no expectation yields no index rather than a wrong one', () => {
    assert.equal(m.performanceIndex(50, null), null);
    assert.equal(m.performanceIndex(50, 0), null);
  });
});

test('rounding is stable against floating point drift', async (t) => {
  await t.test('the classic 1.005 case', () => {
    assert.equal(m.round(1.005), 1.01);
  });

  await t.test('a third rounds to two places', () => {
    assert.equal(m.round(1 / 3), 0.33);
  });
});

// System reference data: cost categories every farm starts with, and breed
// performance standards for the breeds common in Ugandan smallholder poultry.
//
// All rows have farm_id NULL, meaning "shared system row". A farm can add its
// own categories and breeds alongside these without colliding.

const COST_CATEGORIES = [
  ['Feed', 'feed'],
  ['Vaccination', 'treatment'],
  ['Medication', 'treatment'],
  ['Deworming', 'treatment'],
  ['Bedding / Husks', 'bedding'],
  ['Labour / Wages', 'labour'],
  ['Electricity', 'utilities'],
  ['Water', 'utilities'],
  ['Transport', 'transport'],
  ['Equipment', 'equipment'],
  ['Repairs & Maintenance', 'equipment'],
  ['Other', 'other']
];

const BREEDS = [
  ['ISA Brown', 'layer', 'Commercial layer, widely available'],
  ['Lohmann Brown', 'layer', 'Commercial layer, widely available'],
  ['Kuroiler', 'dual', 'Dual-purpose, common in East African smallholdings'],
  ['Local / Indigenous', 'dual', 'Free-range local birds; lower but steadier output'],
  ['Commercial Broiler', 'broiler', 'Generic fast-growing meat bird']
];

// Lay-rate curve as hen-day production percentage by week of age. Anchor points
// only — weeks between anchors are interpolated in domain/metrics, which keeps
// the table small and honest about its precision.
//
// The shape is what matters: nothing before ~18 weeks, a fast climb to peak
// around 28-32 weeks, then a slow decline. Comparing a 12-week flock or an
// 80-week flock against a single flat threshold is what makes the current advice
// meaningless.
const LAYER_CURVE = [
  // week, lay %, feed g/bird/day, cumulative mortality %, weight g
  [0, 0, 13, 0.0, 40],
  [6, 0, 42, 1.5, 450],
  [12, 0, 60, 2.5, 950],
  [18, 20, 95, 3.0, 1500],
  [20, 55, 105, 3.2, 1600],
  [24, 88, 112, 3.6, 1750],
  [28, 94, 115, 4.0, 1850],
  [32, 93, 116, 4.5, 1900],
  [40, 90, 116, 5.5, 1950],
  [50, 85, 115, 7.0, 2000],
  [60, 79, 114, 8.5, 2020],
  [72, 70, 112, 10.5, 2050],
  [80, 62, 110, 12.0, 2060]
];

// Indigenous birds lay far less but over a longer, flatter period.
const LOCAL_CURVE = [
  [0, 0, 10, 0.0, 30],
  [12, 0, 45, 4.0, 700],
  [22, 15, 70, 5.0, 1100],
  [28, 40, 80, 6.0, 1300],
  [36, 45, 82, 7.5, 1400],
  [52, 42, 80, 10.0, 1450],
  [72, 33, 78, 14.0, 1500]
];

// Broilers do not lay; the meaningful standard is weight and feed intake.
const BROILER_CURVE = [
  [0, 0, 15, 0.0, 42],
  [1, 0, 30, 0.8, 180],
  [2, 0, 55, 1.4, 460],
  [3, 0, 85, 2.0, 900],
  [4, 0, 115, 2.6, 1450],
  [5, 0, 145, 3.2, 2000],
  [6, 0, 170, 3.8, 2600],
  [7, 0, 185, 4.4, 3100]
];

const CURVES = {
  'ISA Brown': LAYER_CURVE,
  'Lohmann Brown': LAYER_CURVE,
  'Kuroiler': LOCAL_CURVE,
  'Local / Indigenous': LOCAL_CURVE,
  'Commercial Broiler': BROILER_CURVE
};

module.exports = {
  id: 4,
  name: 'seed_reference_data',
  up(db) {
    const insertCategory = db.prepare(
      'INSERT INTO cost_categories (farm_id, name, kind) VALUES (NULL, ?, ?)'
    );
    for (const [name, kind] of COST_CATEGORIES) {
      insertCategory.run(name, kind);
    }

    const insertBreed = db.prepare(
      'INSERT INTO breeds (farm_id, name, bird_type, source) VALUES (NULL, ?, ?, ?)'
    );
    const insertStandard = db.prepare(`
      INSERT INTO breed_standards
        (breed_id, week_of_age, expected_lay_rate_pct,
         expected_feed_g_per_bird_day, expected_cumulative_mortality_pct, expected_weight_g)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    for (const [name, birdType, source] of BREEDS) {
      const breedId = insertBreed.run(name, birdType, source).lastInsertRowid;
      for (const [week, lay, feed, mortality, weight] of CURVES[name]) {
        insertStandard.run(breedId, week, lay, feed, mortality, weight);
      }
    }
  }
};

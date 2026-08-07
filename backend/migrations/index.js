// Migrations run in id order. Add new ones here; never renumber or edit an
// existing migration once it has run anywhere.

module.exports = [
  require('./001_initial_schema'),
  require('./002_add_user_ownership'),
  require('./003_restructure_schema'),
  require('./004_seed_reference_data')
];

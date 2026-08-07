const express = require('express');
const repos = require('../repositories');
const validators = require('../utils/validators');
const { requireRole, canWrite } = require('../middleware/farmScope');

// Reference and support resources.
//
// These do not go through createCrudRouter: their repositories are hand-written
// with list(farmId) / get(id, farmId) signatures rather than the
// getAll(filters) contract the factory expects, and most of them are read-only
// by design. Forcing them through the factory would mean inventing update and
// delete methods nothing needs.

const handle = (fn) => (req, res, next) => {
  try {
    fn(req, res, next);
  } catch (error) {
    next(error);
  }
};

const invalid = (res, errors) =>
  res.status(400).json({ success: false, message: 'Validation failed', details: errors });

// --- Breeds (system reference data, read-only) ------------------------------

const breeds = express.Router();

breeds.get('/', handle((req, res) => {
  res.json(repos.breeds.list(req.farmId));
}));

breeds.get('/:id/standards', handle((req, res) => {
  res.json(repos.breeds.standardsFor(req.params.id));
}));

// --- Cost categories --------------------------------------------------------

const costCategories = express.Router();

costCategories.get('/', handle((req, res) => {
  res.json(repos.costCategories.list(req.farmId));
}));

// Manager, not worker. costs.category_id is ON DELETE RESTRICT, so a category
// with any spend against it can never be removed — a careless name is permanent
// and pollutes every future report.
costCategories.post('/', requireRole('manager'), handle((req, res) => {
  const errors = validators.validateCostCategory(req.body);
  if (errors.length > 0) return invalid(res, errors);

  const result = repos.costCategories.create({ ...req.body, farm_id: req.farmId });
  res.status(201).json({ success: true, ...result });
}));

// --- Contacts (suppliers and buyers) ----------------------------------------

const contacts = express.Router();

contacts.get('/', handle((req, res) => {
  res.json(repos.contacts.list(req.farmId));
}));

contacts.post('/', canWrite, handle((req, res) => {
  const errors = validators.validateContact(req.body);
  if (errors.length > 0) return invalid(res, errors);

  const result = repos.contacts.create({ ...req.body, farm_id: req.farmId });
  res.status(201).json({ success: true, ...result });
}));

// --- Farm settings ----------------------------------------------------------

// Mirrors the column defaults in migration 003, and the fallbacks alertsService
// and recommendationService already apply. Returned when the row is somehow
// missing, so the client always gets a usable object rather than an empty body.
const SETTINGS_DEFAULTS = {
  eggs_per_tray: 30,
  mortality_threshold_pct: 5,
  sick_threshold_pct: 5,
  production_drop_threshold_pct: 20
};

const settings = express.Router();

settings.get('/', handle((req, res) => {
  res.json(repos.settings.get(req.farmId) || { farm_id: req.farmId, ...SETTINGS_DEFAULTS });
}));

// Manager, not worker. These thresholds decide which alerts fire for the whole
// farm, and eggs_per_tray changes how every egg count is displayed. Someone
// entering the day's records has no business changing them.
settings.put('/', requireRole('manager'), handle((req, res) => {
  const errors = validators.validateSettings(req.body);
  if (errors.length > 0) return invalid(res, errors);

  repos.settings.update(req.farmId, req.body);
  res.json({ success: true, settings: repos.settings.get(req.farmId) });
}));

// --- Farms ------------------------------------------------------------------
//
// Mounted with authenticateToken only, deliberately without resolveFarm: a user
// with no membership must be able to see an empty list rather than the 403 that
// would leave them nowhere to go.

const farms = express.Router();

farms.get('/', handle((req, res) => {
  res.json(repos.farms.forUser(req.user.userId));
}));

module.exports = { breeds, costCategories, contacts, settings, farms };

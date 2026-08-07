const express = require('express');
const { canWrite } = require('../middleware/farmScope');

// One CRUD router for every record resource.
//
// There used to be nine route files that were ~80% identical — the same six
// handlers with a different noun in the 404 message. Adding a field meant
// touching nine files the same way, and a fix applied to one was silently
// absent from the other eight.

/**
 * @param {object} config
 * @param {object} config.repo        Repository from repositories/index.js
 * @param {string} config.label       Used in 404 messages, e.g. 'Egg collection'
 * @param {function} config.validate  (body, isUpdate) => string[] of errors
 * @param {function} [config.beforeCreate] (body, req) => body
 * @param {function} [config.beforeUpdate] (body, req) => body
 * @param {object[]} [config.extraRoutes]  [{ method, path, handler }]
 */
function createCrudRouter({ repo, label, validate, beforeCreate, beforeUpdate, extraRoutes = [] }) {
  const router = express.Router();

  const scope = (req) => ({ ...req.query, farm_id: req.farmId });

  const notFound = (res) =>
    res.status(404).json({ success: false, message: `${label} not found` });

  const invalid = (res, errors) =>
    res.status(400).json({ success: false, message: 'Validation failed', details: errors });

  // Every handler is wrapped so a thrown error reaches the shared error handler
  // rather than hanging the request. The old routes relied on Express catching
  // synchronous throws, which would have silently broken the moment any handler
  // became async.
  const handle = (fn) => (req, res, next) => {
    try {
      fn(req, res, next);
    } catch (error) {
      next(error);
    }
  };

  // Custom routes are registered first so a literal path is never captured by
  // the '/:id' parameter.
  for (const route of extraRoutes) {
    router[route.method](route.path, handle(route.handler));
  }

  router.get('/', handle((req, res) => {
    res.json(repo.getAll(scope(req)));
  }));

  router.get('/:id', handle((req, res) => {
    const record = repo.getById(req.params.id, req.farmId);
    if (!record) return notFound(res);
    res.json(record);
  }));

  router.post('/', canWrite, handle((req, res) => {
    const body = beforeCreate ? beforeCreate(req.body, req) : req.body;
    const errors = validate(body, false);
    if (errors.length > 0) return invalid(res, errors);

    const result = repo.create({
      ...body,
      farm_id: req.farmId,
      created_by: req.user.userId
    });
    res.status(201).json({ success: true, ...result });
  }));

  router.put('/:id', canWrite, handle((req, res) => {
    const body = beforeUpdate ? beforeUpdate(req.body, req) : req.body;
    const errors = validate(body, true);
    if (errors.length > 0) return invalid(res, errors);

    const changes = repo.update(req.params.id, body, req.farmId, req.user.userId);
    if (changes === 0) return notFound(res);
    res.json({ success: true, message: `${label} updated` });
  }));

  router.delete('/:id', canWrite, handle((req, res) => {
    const changes = repo.remove(req.params.id, req.farmId);
    if (changes === 0) return notFound(res);
    res.json({ success: true, message: `${label} deleted` });
  }));

  return router;
}

module.exports = { createCrudRouter };

const { farms } = require('../repositories');

// Resolves the caller's farm and attaches it to the request.
//
// Ownership used to be per-user, which cannot express the ordinary case of an
// owner and a worker sharing one farm's data. Every repository is scoped by
// farm_id, and buildFilter throws when it is missing — so this middleware is the
// single place the tenant boundary is established.
const resolveFarm = (req, res, next) => {
  const memberships = farms.forUser(req.user.userId);

  if (memberships.length === 0) {
    return res.status(403).json({
      success: false,
      error: 'NO_FARM',
      message: 'Your account is not linked to a farm yet.'
    });
  }

  // A user belongs to exactly one farm today. When that changes, the client
  // picks via a header and this is the one place that has to learn about it.
  const requested = req.headers['x-farm-id'];
  const farm = requested
    ? memberships.find(m => String(m.id) === String(requested))
    : memberships[0];

  if (!farm) {
    return res.status(403).json({
      success: false,
      error: 'NOT_A_MEMBER',
      message: 'You do not have access to that farm.'
    });
  }

  req.farm = farm;
  req.farmId = farm.id;
  req.role = farm.role;
  next();
};

// Roles are ordered; a check passes if the caller is at or above the required
// level. Viewers can read but not write.
const RANK = { viewer: 0, worker: 1, manager: 2, owner: 3 };

const requireRole = (minimum) => (req, res, next) => {
  if ((RANK[req.role] ?? -1) < RANK[minimum]) {
    return res.status(403).json({
      success: false,
      message: `This action requires ${minimum} access.`
    });
  }
  next();
};

const canWrite = requireRole('worker');

module.exports = { resolveFarm, requireRole, canWrite };

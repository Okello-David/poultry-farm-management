// Validation rules, one definition per resource.
//
// The originals were spread between this file and hand-written blocks pasted
// twice each into three route files. Those inline copies used `amount < 0` on
// unparsed input, so `amount: "abc"` passed validation ("abc" < 0 is false) and
// NaN reached the database.

const isNonNegative = (value, fieldName) => {
  if (value === undefined || value === null) return null;
  const num = Number(value);
  if (isNaN(num) || num < 0) return `${fieldName} must be a non-negative number`;
  return null;
};

const isPositive = (value, fieldName) => {
  if (value === undefined || value === null) return null;
  const num = Number(value);
  if (isNaN(num) || num <= 0) return `${fieldName} must be greater than zero`;
  return null;
};

const isInteger = (value, fieldName) => {
  if (value === undefined || value === null) return null;
  if (!Number.isInteger(Number(value))) return `${fieldName} must be a whole number`;
  return null;
};

const isRequired = (value, fieldName) => {
  if (value === undefined || value === null || value === '') return `${fieldName} is required`;
  return null;
};

const isNonEmptyText = (value, fieldName) => {
  const required = isRequired(value, fieldName);
  if (required) return required;
  if (typeof value !== 'string' || value.trim() === '') return `${fieldName} cannot be blank`;
  return null;
};

const MAX_TEXT = 2000;

const isWithinLength = (value, fieldName, max = MAX_TEXT) => {
  if (value === undefined || value === null) return null;
  if (String(value).length > max) return `${fieldName} must be ${max} characters or fewer`;
  return null;
};

const isOneOf = (value, fieldName, allowed) => {
  if (value === undefined || value === null) return null;
  if (!allowed.includes(value)) {
    return `${fieldName} must be one of: ${allowed.join(', ')}`;
  }
  return null;
};

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

// Dates are stored as TEXT and filtered by lexical comparison, so a malformed
// value does not error — it silently falls outside every date range and quietly
// distorts reports. Previously any string was accepted, including "tomorrow".
const isValidDate = (value, fieldName, { allowFuture = false } = {}) => {
  if (value === undefined || value === null || value === '') return null;

  if (!ISO_DATE.test(value)) return `${fieldName} must be a date in YYYY-MM-DD format`;

  const parsed = new Date(`${value}T00:00:00Z`);
  if (isNaN(parsed.getTime())) return `${fieldName} is not a real date`;
  // Round-trip guard: catches values that parse but roll over, e.g. 2026-02-31.
  if (parsed.toISOString().slice(0, 10) !== value) return `${fieldName} is not a real date`;

  if (!allowFuture) {
    const todayEnd = new Date();
    todayEnd.setUTCHours(23, 59, 59, 999);
    if (parsed > todayEnd) return `${fieldName} cannot be in the future`;
  }

  return null;
};

const collect = (...results) => results.filter(Boolean);

const checkDate = (value, fieldName, { required, allowFuture } = {}) => {
  if (required) {
    const missing = isRequired(value, fieldName);
    if (missing) return missing;
  }
  return isValidDate(value, fieldName, { allowFuture });
};

// --- Resources ---------------------------------------------------------------

const validateBatch = (data, isUpdate = false) => collect(
  (!isUpdate || data.name !== undefined) && isNonEmptyText(data.name, 'Flock name'),
  isWithinLength(data.name, 'Flock name', 100),
  checkDate(data.start_date, 'Start date', { required: !isUpdate }),
  checkDate(data.end_date, 'End date', { required: false }),
  !isUpdate && isRequired(data.initial_count, 'Number of birds'),
  isPositive(data.initial_count, 'Number of birds'),
  isInteger(data.initial_count, 'Number of birds'),
  isNonNegative(data.age_at_start_days, 'Age at arrival'),
  isNonNegative(data.acquisition_cost, 'Cost of birds'),
  isOneOf(data.status, 'Status', ['active', 'closed']),
  isWithinLength(data.description, 'Description', 500),
  isWithinLength(data.notes, 'Notes')
);

const validateBirdEvent = (data, isUpdate = false) => collect(
  !isUpdate && isRequired(data.batch_id, 'Flock'),
  checkDate(data.event_date, 'Date', { required: !isUpdate }),
  (!isUpdate || data.event_type !== undefined) &&
    isRequired(data.event_type, 'Event type'),
  isOneOf(data.event_type, 'Event type', ['added', 'died', 'culled', 'lost']),
  !isUpdate && isRequired(data.quantity, 'Number of birds'),
  isPositive(data.quantity, 'Number of birds'),
  isInteger(data.quantity, 'Number of birds'),
  isWithinLength(data.cause, 'Cause', 200),
  isWithinLength(data.notes, 'Notes')
);

const validateHealthObservation = (data, isUpdate = false) => collect(
  !isUpdate && isRequired(data.batch_id, 'Flock'),
  checkDate(data.observed_on, 'Date', { required: !isUpdate }),
  isNonNegative(data.sick_count, 'Sick birds'),
  isInteger(data.sick_count, 'Sick birds'),
  isWithinLength(data.symptoms, 'Symptoms', 500),
  isWithinLength(data.notes, 'Notes')
);

const validateEggCollection = (data, isUpdate = false) => {
  const errors = collect(
    !isUpdate && isRequired(data.batch_id, 'Flock'),
    checkDate(data.collected_on, 'Date', { required: !isUpdate }),
    !isUpdate && isRequired(data.eggs_collected, 'Eggs collected'),
    isNonNegative(data.eggs_collected, 'Eggs collected'),
    isInteger(data.eggs_collected, 'Eggs collected'),
    isNonNegative(data.eggs_broken, 'Broken eggs'),
    isInteger(data.eggs_broken, 'Broken eggs'),
    isWithinLength(data.notes, 'Notes')
  );

  // Only checkable when both are present; the database CHECK enforces it against
  // the merged row on partial updates.
  if (data.eggs_collected !== undefined && data.eggs_broken !== undefined &&
      Number(data.eggs_broken) > Number(data.eggs_collected)) {
    errors.push('Broken eggs cannot exceed eggs collected');
  }

  return errors;
};

const validateSale = (data, isUpdate = false) => {
  const errors = collect(
    checkDate(data.sale_date, 'Date', { required: !isUpdate }),
    (!isUpdate || data.item_type !== undefined) && isRequired(data.item_type, 'What was sold'),
    isOneOf(data.item_type, 'What was sold', ['eggs', 'birds', 'manure', 'other']),
    (!isUpdate || data.unit !== undefined) && isRequired(data.unit, 'Unit'),
    isOneOf(data.unit, 'Unit', ['egg', 'tray', 'bird', 'kg']),
    !isUpdate && isRequired(data.quantity, 'Quantity'),
    isPositive(data.quantity, 'Quantity'),
    !isUpdate && isRequired(data.unit_price, 'Price'),
    isNonNegative(data.unit_price, 'Price'),
    isNonNegative(data.amount_paid, 'Amount paid'),
    isWithinLength(data.notes, 'Notes')
  );

  if (data.item_type === 'birds' && data.unit !== undefined && data.unit !== 'bird') {
    errors.push('Bird sales must be measured in birds');
  }
  if (data.item_type === 'eggs' && data.unit !== undefined &&
      !['egg', 'tray'].includes(data.unit)) {
    errors.push('Egg sales must be measured in eggs or trays');
  }

  return errors;
};

const validateCost = (data, isUpdate = false) => collect(
  checkDate(data.incurred_on, 'Date', { required: !isUpdate }),
  !isUpdate && isRequired(data.category_id, 'Category'),
  isInteger(data.category_id, 'Category'),
  !isUpdate && isRequired(data.amount, 'Amount'),
  isNonNegative(data.amount, 'Amount'),
  isPositive(data.quantity, 'Quantity'),
  isWithinLength(data.unit, 'Unit', 20),
  isWithinLength(data.description, 'Description', 500),
  isOneOf(data.is_capital, 'Capital purchase', [0, 1, true, false]),
  isWithinLength(data.notes, 'Notes')
);

const validateContact = (data, isUpdate = false) => collect(
  (!isUpdate || data.name !== undefined) && isNonEmptyText(data.name, 'Name'),
  isWithinLength(data.name, 'Name', 200),
  isOneOf(data.kind, 'Type', ['supplier', 'buyer', 'both']),
  isWithinLength(data.phone, 'Phone', 40),
  isWithinLength(data.notes, 'Notes', 500)
);

// The eight kinds cost_categories accepts. Duplicated from the schema CHECK on
// purpose: the constraint is the guarantee, this is the readable error.
const COST_KINDS = ['feed', 'treatment', 'bedding', 'labour',
                    'utilities', 'transport', 'equipment', 'other'];

const validateCostCategory = (data, isUpdate = false) => collect(
  (!isUpdate || data.name !== undefined) && isNonEmptyText(data.name, 'Name'),
  isWithinLength(data.name, 'Name', 100),
  !isUpdate && isRequired(data.kind, 'Kind'),
  isOneOf(data.kind, 'Kind', COST_KINDS)
);

const isPercentage = (value, fieldName) => {
  if (value === undefined || value === null || value === '') return null;
  const number = Number(value);
  if (!Number.isFinite(number)) return `${fieldName} must be a number`;
  if (number < 0 || number > 100) return `${fieldName} must be between 0 and 100`;
  return null;
};

// Every field is optional — settings are patched one at a time from the UI.
const validateSettings = (data) => collect(
  isPositive(data.eggs_per_tray, 'Eggs per tray'),
  isInteger(data.eggs_per_tray, 'Eggs per tray'),
  isPercentage(data.mortality_threshold_pct, 'Mortality threshold'),
  isPercentage(data.sick_threshold_pct, 'Sick bird threshold'),
  isPercentage(data.production_drop_threshold_pct, 'Production drop threshold')
);

const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const validateUserRegistration = (data) => {
  const errors = [];
  const emailError = isRequired(data.email, 'Email');
  if (emailError) errors.push(emailError);
  else if (!isValidEmail(data.email)) errors.push('Invalid email format');

  const passwordError = isRequired(data.password, 'Password');
  if (passwordError) errors.push(passwordError);
  else if (String(data.password).length < 8) {
    errors.push('Password must be at least 8 characters');
  }

  const nameError = isWithinLength(data.name, 'Name', 100);
  if (nameError) errors.push(nameError);

  return errors;
};

const validateUserLogin = (data) => collect(
  isRequired(data.email, 'Email'),
  isRequired(data.password, 'Password')
);

module.exports = {
  isNonNegative,
  isPositive,
  isInteger,
  isRequired,
  isNonEmptyText,
  isWithinLength,
  isOneOf,
  isValidDate,
  validateBatch,
  validateBirdEvent,
  validateHealthObservation,
  validateEggCollection,
  validateSale,
  validateCost,
  validateContact,
  validateCostCategory,
  validateSettings,
  validateUserRegistration,
  validateUserLogin
};

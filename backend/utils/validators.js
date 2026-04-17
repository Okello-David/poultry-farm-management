const ValidationError = require('../errors/ValidationError');

const isNonNegative = (value, fieldName) => {
  if (value === undefined || value === null) return null;
  const num = Number(value);
  if (isNaN(num) || num < 0) {
    return `${fieldName} must be a non-negative number`;
  }
  return null;
};

const isRequired = (value, fieldName) => {
  if (value === undefined || value === null || value === '') {
    return `${fieldName} is required`;
  }
  return null;
};

const validateBirdRecord = (data, isUpdate = false) => {
  const errors = [];

  if (!isUpdate) {
    const dateError = isRequired(data.record_date, 'record_date');
    if (dateError) errors.push(dateError);
  }

  const totalBirdsError = isNonNegative(data.total_birds, 'total_birds');
  if (totalBirdsError) errors.push(totalBirdsError);

  const birdsAddedError = isNonNegative(data.birds_added, 'birds_added');
  if (birdsAddedError) errors.push(birdsAddedError);

  const birdsDeadError = isNonNegative(data.birds_dead, 'birds_dead');
  if (birdsDeadError) errors.push(birdsDeadError);

  const birdsSickError = isNonNegative(data.birds_sick, 'birds_sick');
  if (birdsSickError) errors.push(birdsSickError);

  if (data.birds_dead !== undefined && data.total_birds !== undefined) {
    if (Number(data.birds_dead) > Number(data.total_birds)) {
      errors.push('Dead birds cannot exceed total birds');
    }
  }

  if (data.birds_sick !== undefined && data.total_birds !== undefined) {
    if (Number(data.birds_sick) > Number(data.total_birds)) {
      errors.push('Sick birds cannot exceed total birds');
    }
  }

  return errors;
};

const validateFeedRecord = (data, isUpdate = false) => {
  const errors = [];

  if (!isUpdate) {
    const feedTypeError = isRequired(data.feed_type, 'feed_type');
    if (feedTypeError) errors.push(feedTypeError);

    const quantityError = isRequired(data.quantity_kg, 'quantity_kg');
    if (quantityError) errors.push(quantityError);

    const costError = isRequired(data.cost, 'cost');
    if (costError) errors.push(costError);

    const dateError = isRequired(data.feed_date, 'feed_date');
    if (dateError) errors.push(dateError);
  }

  const quantityError = isNonNegative(data.quantity_kg, 'quantity_kg');
  if (quantityError) errors.push(quantityError);

  const costError = isNonNegative(data.cost, 'cost');
  if (costError) errors.push(costError);

  return errors;
};

const validateVaccinationRecord = (data, isUpdate = false) => {
  const errors = [];

  if (!isUpdate) {
    const vaccineNameError = isRequired(data.vaccine_name, 'vaccine_name');
    if (vaccineNameError) errors.push(vaccineNameError);

    const dateError = isRequired(data.vaccination_date, 'vaccination_date');
    if (dateError) errors.push(dateError);
  }

  const costError = isNonNegative(data.cost, 'cost');
  if (costError) errors.push(costError);

  return errors;
};

const validateEggProductionRecord = (data, isUpdate = false) => {
  const errors = [];

  if (!isUpdate) {
    const dateError = isRequired(data.production_date, 'production_date');
    if (dateError) errors.push(dateError);
  }

  const collectedError = isNonNegative(data.eggs_collected, 'eggs_collected');
  if (collectedError) errors.push(collectedError);

  const soldError = isNonNegative(data.eggs_sold, 'eggs_sold');
  if (soldError) errors.push(soldError);

  const brokenError = isNonNegative(data.broken_eggs, 'broken_eggs');
  if (brokenError) errors.push(brokenError);

  const traysError = isNonNegative(data.trays_count, 'trays_count');
  if (traysError) errors.push(traysError);

  const priceError = isNonNegative(data.price_per_egg, 'price_per_egg');
  if (priceError) errors.push(priceError);

  if (data.eggs_collected !== undefined && data.eggs_sold !== undefined) {
    if (Number(data.eggs_sold) > Number(data.eggs_collected)) {
      errors.push('Eggs sold cannot exceed eggs collected');
    }
  }

  if (data.eggs_collected !== undefined && data.broken_eggs !== undefined) {
    if (Number(data.broken_eggs) > Number(data.eggs_collected)) {
      errors.push('Broken eggs cannot exceed eggs collected');
    }
  }

  return errors;
};

const validateBirdSaleRecord = (data, isUpdate = false) => {
  const errors = [];

  if (!isUpdate) {
    const numberSoldError = isRequired(data.number_sold, 'number_sold');
    if (numberSoldError) errors.push(numberSoldError);

    const priceError = isRequired(data.price_per_bird, 'price_per_bird');
    if (priceError) errors.push(priceError);

    const dateError = isRequired(data.sale_date, 'sale_date');
    if (dateError) errors.push(dateError);
  }

  const numberSoldError = isNonNegative(data.number_sold, 'number_sold');
  if (numberSoldError) errors.push(numberSoldError);

  const priceError = isNonNegative(data.price_per_bird, 'price_per_bird');
  if (priceError) errors.push(priceError);

  return errors;
};

const validateUserRegistration = (data) => {
  const errors = [];

  const emailError = isRequired(data.email, 'Email');
  if (emailError) errors.push(emailError);
  else if (!isValidEmail(data.email)) {
    errors.push('Invalid email format');
  }

  const passwordError = isRequired(data.password, 'Password');
  if (passwordError) errors.push(passwordError);
  else if (!isValidPassword(data.password)) {
    errors.push('Password must be at least 6 characters');
  }

  return errors;
};

const validateUserLogin = (data) => {
  const errors = [];

  const emailError = isRequired(data.email, 'Email');
  if (emailError) errors.push(emailError);

  const passwordError = isRequired(data.password, 'Password');
  if (passwordError) errors.push(passwordError);

  return errors;
};

const isValidEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

const isValidPassword = (password) => {
  return password && password.length >= 6;
};

const validateTreatmentRecord = (data, isUpdate = false) => {
  const errors = [];

  if (!isUpdate) {
    const nameError = isRequired(data.name, 'name');
    if (nameError) errors.push(nameError);

    const dateError = isRequired(data.treatment_date, 'treatment_date');
    if (dateError) errors.push(dateError);
  }

  const costError = isNonNegative(data.cost, 'cost');
  if (costError) errors.push(costError);

  return errors;
};

module.exports = {
  isNonNegative,
  isRequired,
  validateBirdRecord,
  validateFeedRecord,
  validateVaccinationRecord,
  validateTreatmentRecord,
  validateEggProductionRecord,
  validateBirdSaleRecord,
  validateUserRegistration,
  validateUserLogin
};

const express = require('express');
const router = express.Router();
const vaccinationController = require('../controllers/vaccinationController');
const validators = require('../utils/validators');

router.get('/', (req, res, next) => {
  const vaccinations = vaccinationController.getAllVaccinations(req.query);
  res.json(vaccinations);
});

router.get('/:id', (req, res, next) => {
  const vaccination = vaccinationController.getVaccinationById(req.params.id);
  if (!vaccination) {
    return res.status(404).json({ success: false, message: 'Vaccination record not found' });
  }
  res.json(vaccination);
});

router.post('/', (req, res, next) => {
  const errors = validators.validateVaccinationRecord(req.body, false);
  if (errors.length > 0) {
    return res.status(400).json({ success: false, message: 'Validation failed', details: errors });
  }
  const result = vaccinationController.createVaccination(req.body);
  res.status(201).json(result);
});

router.put('/:id', (req, res, next) => {
  const errors = validators.validateVaccinationRecord(req.body, true);
  if (errors.length > 0) {
    return res.status(400).json({ success: false, message: 'Validation failed', details: errors });
  }
  const changes = vaccinationController.updateVaccination(req.params.id, req.body);
  if (changes === 0) {
    return res.status(404).json({ success: false, message: 'Vaccination record not found' });
  }
  res.json({ success: true, message: 'Vaccination record updated successfully' });
});

router.delete('/:id', (req, res, next) => {
  const changes = vaccinationController.deleteVaccination(req.params.id);
  if (changes === 0) {
    return res.status(404).json({ success: false, message: 'Vaccination record not found' });
  }
  res.json({ success: true, message: 'Vaccination record deleted successfully' });
});

router.get('/summary/totals', (req, res, next) => {
  const totals = vaccinationController.getVaccinationTotals(req.query);
  res.json(totals);
});

module.exports = router;

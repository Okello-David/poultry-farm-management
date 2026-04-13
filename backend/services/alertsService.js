const db = require('../models/database');

const MORTALITY_THRESHOLD = 5;
const SICK_THRESHOLD = 5;
const PRODUCTION_DROP_THRESHOLD = 20;

const getCurrentBirdStats = () => {
  const latestBird = db.prepare(
    'SELECT total_birds, birds_sick FROM birds ORDER BY record_date DESC LIMIT 1'
  ).get() || { total_birds: 0, birds_sick: 0 };

  const allBirds = db.prepare(
    'SELECT COALESCE(SUM(total_birds), 0) as total, COALESCE(SUM(birds_dead), 0) as dead FROM birds'
  ).get();

  return { latestBird, allBirds };
};

const getSickBirdPercentage = () => {
  const latestBird = db.prepare(
    'SELECT total_birds, birds_sick FROM birds ORDER BY record_date DESC LIMIT 1'
  ).get() || { total_birds: 0, birds_sick: 0 };

  if (latestBird.total_birds <= 0) return 0;
  return parseFloat(((latestBird.birds_sick / latestBird.total_birds) * 100).toFixed(2));
};

const getEggProductionComparison = () => {
  const today = new Date();
  const sevenDaysAgo = new Date(today);
  sevenDaysAgo.setDate(today.getDate() - 7);

  const formatDate = (date) => date.toISOString().split('T')[0];

  const last7Days = db.prepare(
    `SELECT COALESCE(SUM(eggs_collected), 0) as total 
     FROM egg_production 
     WHERE production_date >= ? AND production_date <= ?`,
    [formatDate(sevenDaysAgo), formatDate(today)]
  ).get();

  const fourteenDaysAgo = new Date(today);
  fourteenDaysAgo.setDate(today.getDate() - 14);
  const sevenDaysAgoDate = new Date(today);
  sevenDaysAgoDate.setDate(today.getDate() - 7);

  const prev7Days = db.prepare(
    `SELECT COALESCE(SUM(eggs_collected), 0) as total 
     FROM egg_production 
     WHERE production_date >= ? AND production_date <= ?`,
    [formatDate(fourteenDaysAgo), formatDate(sevenDaysAgoDate)]
  ).get();

  const last7DaysAvg = last7Days.total / 7;
  const prev7DaysAvg = prev7Days.total / 7;

  let dropPercentage = 0;
  if (prev7DaysAvg > 0 && last7DaysAvg > 0) {
    dropPercentage = parseFloat((((prev7DaysAvg - last7DaysAvg) / prev7DaysAvg) * 100).toFixed(2));
  }

  return {
    last7DaysTotal: last7Days.total,
    last7DaysAvg: last7DaysAvg.toFixed(2),
    prev7DaysAvg: prev7DaysAvg.toFixed(2),
    dropPercentage,
    hasDrop: dropPercentage > PRODUCTION_DROP_THRESHOLD
  };
};

const checkHighMortality = () => {
  const { latestBird, allBirds } = getCurrentBirdStats();

  if (allBirds.total <= 0) return null;

  const mortalityRate = parseFloat(((allBirds.dead / allBirds.total) * 100).toFixed(2));

  if (mortalityRate > MORTALITY_THRESHOLD) {
    return {
      type: 'mortality',
      severity: mortalityRate > 10 ? 'critical' : 'warning',
      title: 'High Mortality Rate',
      message: `Mortality rate is ${mortalityRate}%, which exceeds the ${MORTALITY_THRESHOLD}% threshold.`,
      value: mortalityRate,
      threshold: MORTALITY_THRESHOLD,
      timestamp: new Date().toISOString()
    };
  }

  return null;
};

const checkHighSickBirds = () => {
  const sickPercentage = getSickBirdPercentage();

  if (sickPercentage > SICK_THRESHOLD) {
    return {
      type: 'sick',
      severity: sickPercentage > 10 ? 'critical' : 'warning',
      title: 'High Sick Bird Percentage',
      message: `${sickPercentage}% of birds are sick, exceeding the ${SICK_THRESHOLD}% threshold.`,
      value: sickPercentage,
      threshold: SICK_THRESHOLD,
      timestamp: new Date().toISOString()
    };
  }

  return null;
};

const checkProductionDrop = () => {
  const comparison = getEggProductionComparison();

  if (comparison.hasDrop) {
    return {
      type: 'production_drop',
      severity: comparison.dropPercentage > 30 ? 'critical' : 'warning',
      title: 'Egg Production Drop',
      message: `Egg production dropped by ${comparison.dropPercentage}% compared to previous 7 days.`,
      value: comparison.dropPercentage,
      currentAvg: comparison.last7DaysAvg,
      previousAvg: comparison.prev7DaysAvg,
      threshold: PRODUCTION_DROP_THRESHOLD,
      timestamp: new Date().toISOString()
    };
  }

  return null;
};

const getAlerts = () => {
  const alerts = [];

  const mortalityAlert = checkHighMortality();
  if (mortalityAlert) alerts.push(mortalityAlert);

  const sickAlert = checkHighSickBirds();
  if (sickAlert) alerts.push(sickAlert);

  const productionAlert = checkProductionDrop();
  if (productionAlert) alerts.push(productionAlert);

  return {
    hasAlerts: alerts.length > 0,
    alertCount: alerts.length,
    criticalCount: alerts.filter(a => a.severity === 'critical').length,
    alerts: alerts.sort((a, b) => {
      const severityOrder = { critical: 0, warning: 1 };
      return severityOrder[a.severity] - severityOrder[b.severity];
    })
  };
};

module.exports = {
  getAlerts,
  checkHighMortality,
  checkHighSickBirds,
  checkProductionDrop,
  getEggProductionComparison
};

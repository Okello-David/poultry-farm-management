const db = require('../models/database');
const analyticsService = require('./analyticsService');

const PRODUCTION_THRESHOLD_PER_BIRD = 0.8;
const MORTALITY_THRESHOLD = 5.0;
const IDEAL_PRODUCTION_TARGET = 1.0;

const buildWhereClause = (table, dateField, start_date, end_date) => {
  const conditions = [];
  const params = [];
  if (start_date) {
    conditions.push(`${dateField} >= ?`);
    params.push(start_date);
  }
  if (end_date) {
    conditions.push(`${dateField} <= ?`);
    params.push(end_date);
  }
  const whereStr = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  return { whereStr, params };
};

const getFarmStats = (filters) => {
  const { start_date, end_date, batch_id } = filters || {};

  const buildConditions = (table, dateField) => {
    const conditions = [];
    const params = [];
    if (batch_id) {
      conditions.push('batch_id = ?');
      params.push(batch_id);
    }
    if (start_date) {
      conditions.push(`${dateField} >= ?`);
      params.push(start_date);
    }
    if (end_date) {
      conditions.push(`${dateField} <= ?`);
      params.push(end_date);
    }
    const whereStr = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    return { whereStr, params };
  };

  const { whereStr: birdWhereStr, params: birdParams } = buildConditions('birds', 'record_date');
  const { whereStr: eggWhereStr, params: eggParams } = buildConditions('egg_production', 'production_date');
  const { whereStr: feedWhereStr, params: feedParams } = buildConditions('feed', 'feed_date');
  const { whereStr: treatmentWhereStr, params: treatmentParams } = buildConditions('treatments', 'treatment_date');
  const { whereStr: huskWhereStr, params: huskParams } = buildConditions('husks', 'husks_date');
  const { whereStr: expenseWhereStr, params: expenseParams } = buildConditions('expenses', 'expense_date');
  const { whereStr: salesWhereStr, params: salesParams } = buildConditions('bird_sales', 'sale_date');

  const birdStats = db.prepare(`
    SELECT 
      COALESCE(SUM(total_birds), 0) as total_birds,
      COALESCE(SUM(birds_dead), 0) as total_dead,
      COALESCE(SUM(birds_sick), 0) as total_sick,
      COALESCE(MAX(total_birds), 0) as current_birds
    FROM birds ${birdWhereStr}
  `).get(...birdParams);

  const latestBird = db.prepare(`
    SELECT total_birds, birds_sick 
    FROM birds ${birdWhereStr}
    ORDER BY record_date DESC LIMIT 1
  `).get(...birdParams);

  const eggStats = db.prepare(`
    SELECT COALESCE(SUM(eggs_collected), 0) as total_collected,
           COALESCE(SUM(eggs_sold), 0) as total_sold,
           COALESCE(SUM(broken_eggs), 0) as total_broken,
           COALESCE(SUM(total_revenue), 0) as revenue
    FROM egg_production ${eggWhereStr}
  `).get(...eggParams);
  const collected = eggStats.total_collected || 0;
  eggStats.total_trays = Math.floor(collected / 30);
  eggStats.extra_eggs = collected % 30;

  const salesStats = db.prepare(`
    SELECT COALESCE(SUM(total_revenue), 0) as revenue
    FROM bird_sales ${salesWhereStr}
  `).get(...salesParams);

  const feedCost = db.prepare(`
    SELECT COALESCE(SUM(cost), 0) as cost
    FROM feed ${feedWhereStr}
  `).get(...feedParams);

  const treatmentCost = db.prepare(`
    SELECT COALESCE(SUM(cost), 0) as cost
    FROM treatments ${treatmentWhereStr}
  `).get(...treatmentParams);

  const huskCost = db.prepare(`
    SELECT COALESCE(SUM(cost), 0) as cost
    FROM husks ${huskWhereStr}
  `).get(...huskParams);

  const otherExpenseCost = db.prepare(`
    SELECT COALESCE(SUM(amount), 0) as cost
    FROM expenses ${expenseWhereStr}
  `).get(...expenseParams);

  let batchName = null;
  if (batch_id) {
    const batch = db.prepare('SELECT name FROM batches WHERE id = ?').get(batch_id);
    batchName = batch?.name || 'Unknown';
  }

  const currentBirds = (latestBird && latestBird.total_birds) || birdStats.current_birds || 0;
  const usableEggs = (eggStats.total_collected || 0) - (eggStats.total_broken || 0);
  const brokenEggPercentage = eggStats.total_collected > 0 ? ((eggStats.total_broken / eggStats.total_collected) * 100).toFixed(2) : 0;
  const mortalityRate = analyticsService.calculateMortalityRate(birdStats.total_dead, birdStats.total_birds);
  const productivityPerBird = analyticsService.calculateEggsPerBird(usableEggs, currentBirds);
  const totalRevenue = (eggStats.revenue || 0) + (salesStats.revenue || 0);
  const totalExpenses = (feedCost.cost || 0) + (treatmentCost.cost || 0) + (huskCost.cost || 0) + (otherExpenseCost.cost || 0);
  const profit = analyticsService.calculateProfit(totalRevenue, totalExpenses);
  const profitMargin = analyticsService.calculateProfitMargin(profit, totalRevenue);

  return {
    batch_id,
    batchName,
    currentBirds,
    birdStats,
    eggStats,
    usableEggs,
    brokenEggPercentage,
    totalRevenue,
    totalExpenses,
    profit,
    profitMargin,
    mortalityRate,
    productivityPerBird
  };
};

const generateRecommendations = (stats, start_date, end_date) => {
  const { currentBirds, birdStats, eggStats, usableEggs, brokenEggPercentage, totalRevenue, totalExpenses, profit, profitMargin, mortalityRate, productivityPerBird, batch_id, batchName } = stats;
  const recommendations = [];
  const prefix = batchName ? `${batchName}: ` : '';

  if (mortalityRate > MORTALITY_THRESHOLD) {
    const severity = mortalityRate > 10 ? 'HIGH' : 'MEDIUM';
    recommendations.push({
      category: 'health',
      priority: mortalityRate > 10 ? 'high' : 'medium',
      severity,
      title: `${prefix}High Mortality Rate Detected`,
      insight: `Mortality rate is ${mortalityRate.toFixed(2)}%, which exceeds the safe threshold of ${MORTALITY_THRESHOLD}%.`,
      suggestion: mortalityRate > 10 
        ? 'Immediate action required: Reduce stocking density, improve ventilation, and review biosecurity measures.'
        : 'Consider reducing stocking density and improving care practices to reduce mortality.',
      action: 'Review housing conditions, check for diseases, improve nutrition, and ensure proper ventilation.'
    });
  }

  if (brokenEggPercentage > 5) {
    const severity = brokenEggPercentage > 10 ? 'HIGH' : 'MEDIUM';
    recommendations.push({
      category: 'quality',
      priority: brokenEggPercentage > 10 ? 'high' : 'medium',
      severity,
      title: `${prefix}High Broken Egg Rate`,
      insight: `${brokenEggPercentage}% of collected eggs are broken (${eggStats.total_broken} out of ${eggStats.total_collected}).`,
      suggestion: 'Review handling and storage practices to reduce egg damage.',
      action: brokenEggPercentage > 10
        ? 'Immediately inspect egg collection methods, nesting materials, storage conditions, and transportation practices. Consider using padded trays and reducing handling frequency.'
        : 'Check nesting boxes for proper bedding, ensure gentle egg collection, and verify storage temperatures (15-18°C ideal).'
    });
  }

  if (eggStats.total_trays > 0) {
    const totalEggs = eggStats.total_trays * 30 + (eggStats.extra_eggs || 0);
    recommendations.push({
      category: 'storage',
      priority: 'low',
      severity: 'INFO',
      title: `${prefix}Storage Capacity Assessment`,
      insight: `Current total: ${eggStats.total_trays} trays ${eggStats.extra_eggs} eggs (~${totalEggs} eggs).`,
      suggestion: 'Monitor storage capacity during peak production periods.',
      action: 'Ensure adequate tray availability and proper storage rotation to maintain egg quality.'
    });
  }

  if (start_date && end_date && totalExpenses > 0) {
    const days = Math.ceil((new Date(end_date) - new Date(start_date)) / (1000 * 60 * 60 * 24)) || 1;
    const dailyExpenses = totalExpenses / days;
    const revenuePerBird = totalRevenue / (currentBirds || 1);
    
    if (dailyExpenses > revenuePerBird * 0.5) {
      recommendations.push({
        category: 'financial',
        priority: 'medium',
        severity: 'MEDIUM',
        title: `${prefix}High Expense Ratio Warning`,
        insight: `Daily expenses ($${dailyExpenses.toFixed(2)}) are high relative to revenue potential.`,
        suggestion: 'Review expense categories to identify cost-saving opportunities.',
        action: 'Analyze feed costs, treatment expenses, and other operational costs. Consider bulk purchasing, alternative suppliers, or expense optimization.'
      });
    }
  }

  if (currentBirds > 0 && productivityPerBird < PRODUCTION_THRESHOLD_PER_BIRD) {
    const shortfall = (PRODUCTION_THRESHOLD_PER_BIRD - productivityPerBird).toFixed(2);
    recommendations.push({
      category: 'production',
      priority: productivityPerBird < 0.5 ? 'high' : 'medium',
      severity: productivityPerBird < 0.5 ? 'HIGH' : 'MEDIUM',
      title: `${prefix}Low Egg Production Alert`,
      insight: `Current production is ${productivityPerBird.toFixed(2)} eggs per bird, below the ${PRODUCTION_THRESHOLD_PER_BIRD} threshold.`,
      suggestion: `Production is ${shortfall} eggs/bird below target. Investigate feed quality, lighting, and health status.`,
      action: 'Review feed composition, check water supply, evaluate lighting conditions (14-16 hours recommended), and check for diseases.'
    });
  }

  if (currentBirds > 0 && productivityPerBird >= PRODUCTION_THRESHOLD_PER_BIRD) {
    recommendations.push({
      category: 'growth',
      priority: 'low',
      severity: 'LOW',
      title: `${prefix}Good Production Performance`,
      insight: `Production is ${productivityPerBird.toFixed(2)} eggs per bird, meeting expectations.`,
      suggestion: 'Flock is performing well. Consider maintaining current practices.',
      action: 'Continue current management practices and monitor for consistency.'
    });
  }

  if (profit > 0 && profitMargin > 20) {
    const birdsToBuy = Math.ceil((IDEAL_PRODUCTION_TARGET - productivityPerBird) * currentBirds);
    recommendations.push({
      category: 'growth',
      priority: 'low',
      severity: 'LOW',
      title: `${prefix}Profitability Indicates Growth Opportunity`,
      insight: `Current profit margin is ${profitMargin.toFixed(1)}% with total profit of $${profit.toFixed(2)}.`,
      suggestion: profitMargin > 40
        ? 'Excellent profitability! Consider significant expansion.'
        : 'Good profitability. Gradual expansion recommended.',
      bird_recommendation: birdsToBuy > 0 
        ? `Based on ideal production target of ${IDEAL_PRODUCTION_TARGET} eggs/bird, consider adding ${birdsToBuy} birds to increase output.`
        : 'Bird count appears adequate for current production levels.'
    });
  }

  if (profit < 0) {
    recommendations.push({
      category: 'financial',
      priority: 'high',
      severity: 'HIGH',
      title: `${prefix}Operating at a Loss`,
      insight: `Current operations show a loss of $${Math.abs(profit).toFixed(2)}. Expenses ($${totalExpenses.toFixed(2)}) exceed revenue ($${totalRevenue.toFixed(2)}).`,
      suggestion: 'Review expenses and increase revenue streams.',
      action: 'Consider reducing feed costs, improving egg sales pricing, or reducing bird count to lower expenses.'
    });
  }

  if (birdStats.total_sick > 0) {
    const sickPercentage = analyticsService.calculateSickPercentage(birdStats.total_sick, currentBirds);
    recommendations.push({
      category: 'health',
      priority: sickPercentage > 5 ? 'high' : 'medium',
      severity: sickPercentage > 10 ? 'HIGH' : sickPercentage > 5 ? 'MEDIUM' : 'LOW',
      title: `${prefix}Sick Birds Reported`,
      insight: `${birdStats.total_sick} sick birds recorded. Current sick rate: ${sickPercentage.toFixed(1)}%.`,
      suggestion: sickPercentage > 10
        ? 'Urgent: Isolate sick birds and consult a veterinarian immediately.'
        : 'Monitor sick birds closely and implement treatment protocols.',
      action: 'Isolate affected birds, improve sanitation, consult veterinarian if symptoms persists.'
    });
  }

  const idealBirdsForTarget = productivityPerBird > 0 
    ? Math.ceil(eggStats.total_collected / IDEAL_PRODUCTION_TARGET)
    : 0;
  const birdsNeeded = Math.max(0, idealBirdsForTarget - currentBirds);

  if (productivityPerBird >= PRODUCTION_THRESHOLD_PER_BIRD && currentBirds > 0) {
    recommendations.push({
      category: 'expansion',
      priority: 'low',
      title: `${prefix}Bird Count Recommendation`,
      insight: `Current flock size: ${currentBirds} birds. Average production: ${productivityPerBird.toFixed(2)} eggs/bird.`,
      calculation: {
        current_production: `${eggStats.total_collected} eggs total`,
        current_rate: `${productivityPerBird.toFixed(2)} eggs/bird`,
        ideal_target: `${IDEAL_PRODUCTION_TARGET} eggs/bird`,
        ideal_birds_needed: idealBirdsForTarget,
        birds_to_add: birdsNeeded > 0 ? birdsNeeded : 0,
        recommendation: birdsNeeded > 0 
          ? `To meet ${IDEAL_PRODUCTION_TARGET} eggs/bird target, add ${birdsNeeded} more birds.`
          : 'Current bird count is sufficient for production levels.'
      }
    });
  }

  return recommendations.sort((a, b) => {
    const priorityOrder = { high: 0, medium: 1, low: 2 };
    return priorityOrder[a.priority] - priorityOrder[b.priority];
  });
};

const getRecommendations = (filters) => {
  const { start_date, end_date, batch_id } = filters || {};
  const stats = getFarmStats(filters);
  const recommendations = generateRecommendations(stats, start_date, end_date);

  return {
    period: { start_date: start_date || 'all', end_date: end_date || 'all' },
    batch_id: batch_id || null,
    batch_name: stats.batchName,
    current_stats: {
      current_birds: stats.currentBirds,
      total_eggs: stats.eggStats.total_collected,
      mortality_rate: `${stats.mortalityRate.toFixed(2)}%`,
      productivity_per_bird: stats.productivityPerBird.toFixed(2),
      total_revenue: stats.totalRevenue.toFixed(2),
      total_expenses: stats.totalExpenses.toFixed(2),
      profit: stats.profit.toFixed(2),
      profit_margin: `${stats.profitMargin.toFixed(1)}%`
    },
    recommendations_count: recommendations.length,
    high_priority_count: recommendations.filter(r => r.priority === 'high').length,
    recommendations
  };
};

const getRecommendationsText = (filters) => {
  const { start_date, end_date, batch_id } = filters || {};
  const stats = getFarmStats(filters);
  const { currentBirds, birdStats, eggStats, totalRevenue, totalExpenses, profit, mortalityRate, productivityPerBird, batchName } = stats;

  const prefix = batchName ? `${batchName}: ` : '';
  const title = batchName ? `BATCH ANALYSIS - ${batchName}` : 'POULTRY FARM ANALYSIS';

  const idealBirds = Math.ceil(eggStats.total_collected / 1.0);
  const birdsToBuy = Math.max(0, idealBirds - currentBirds);

  const insights = [];
  insights.push(`=== ${title} ===`);
  insights.push(`Period: ${start_date || 'All time'} to ${end_date || 'Present'}`);
  insights.push(``);
  insights.push(`CURRENT STATUS:`);
  insights.push(`  - Total Birds: ${currentBirds}`);
  insights.push(`  - Total Eggs Collected: ${eggStats.total_collected}`);
  insights.push(`  - Production Rate: ${productivityPerBird.toFixed(2)} eggs per bird`);
  insights.push(`  - Mortality Rate: ${mortalityRate.toFixed(2)}%`);
  insights.push(`  - Revenue: $${totalRevenue.toFixed(2)}`);
  insights.push(`  - Expenses: $${totalExpenses.toFixed(2)}`);
  insights.push(`  - Net Profit/Loss: $${profit.toFixed(2)}`);
  insights.push(``);

  if (mortalityRate > 5) {
    insights.push(`⚠️ ALERT: ${prefix}High Mortality Rate (${mortalityRate.toFixed(2)}%)`);
    insights.push(`   This exceeds the safe threshold of 5%.`);
    insights.push(`   Recommendation: ${mortalityRate > 10 ? 'IMMEDIATE ACTION - Reduce stocking density and improve care.' : 'Consider reducing bird density and improving living conditions.'}`);
    insights.push(``);
  }

  if (productivityPerBird < 0.8) {
    const shortfall = (0.8 - productivityPerBird).toFixed(2);
    insights.push(`⚠️ ALERT: ${prefix}Low Egg Production`);
    insights.push(`   Current production (${productivityPerBird.toFixed(2)}/bird) is ${shortfall} below the 0.8 threshold.`);
    insights.push(`   Recommendation: Review feed quality, lighting conditions, and bird health.`);
    insights.push(``);
  }

  if (profit > 0 && (profit / (totalRevenue || 1)) > 0.2) {
    insights.push(`✅ PROFITABLE OPERATION - ${batchName || 'Farm'}`);
    insights.push(`   Your ${batchName || 'farm'} is showing good returns.`);
    if (birdsToBuy > 0) {
      insights.push(`   BIRD EXPANSION RECOMMENDATION:`);
      insights.push(`   To achieve the ideal production target of 1.0 eggs/bird:`);
      insights.push(`   - Current production: ${eggStats.total_collected} eggs`);
      insights.push(`   - Current birds: ${currentBirds}`);
      insights.push(`   - Birds needed for target: ${birdsToBuy}`);
      insights.push(`   Consider adding ${birdsToBuy} birds to maximize output.`);
    } else {
      insights.push(`   Current bird count appears optimal for production levels.`);
    }
    insights.push(``);
  }

  if (profit < 0) {
    insights.push(`🔴 FINANCIAL ALERT: ${prefix}Operating at a Loss`);
    insights.push(`   Expenses ($${totalExpenses.toFixed(2)}) exceed revenue ($${totalRevenue.toFixed(2)}).`);
    insights.push(`   Recommendation: Review expenses, consider reducing bird count, or increase sales prices.`);
    insights.push(``);
  }

  if (birdStats.total_sick > 0) {
    const sickPct = analyticsService.calculateSickPercentage(birdStats.total_sick, currentBirds);
    insights.push(`🏥 HEALTH NOTICE: ${prefix}${birdStats.total_sick} sick birds recorded (${sickPct.toFixed(1)}% of flock).`);
    insights.push(`   Recommendation: ${sickPct > 10 ? 'URGENT - Isolate sick birds and consult veterinarian.' : 'Monitor and implement treatment protocols.'}`);
    insights.push(``);
  }

  insights.push(`=== END OF ANALYSIS ===`);
  return insights.join('\n');
};

const getAllBatchRecommendations = () => {
  const batches = db.prepare('SELECT id, name FROM batches ORDER BY created_at DESC').all();
  
  const batchRecommendations = batches.map(batch => {
    const filters = { batch_id: batch.id };
    const stats = getFarmStats(filters);
    const recommendations = generateRecommendations(stats, null, null);
    
    return {
      batch_id: batch.id,
      batch_name: batch.name,
      recommendations_count: recommendations.length,
      high_priority_count: recommendations.filter(r => r.priority === 'high').length,
      key_metrics: {
        current_birds: stats.currentBirds,
        mortality_rate: stats.mortalityRate.toFixed(2),
        productivity_per_bird: stats.productivityPerBird.toFixed(2),
        profit: stats.profit.toFixed(2)
      },
      recommendations
    };
  });
  
  return {
    total_batches: batches.length,
    batches: batchRecommendations
  };
};

module.exports = {
  getRecommendations,
  getRecommendationsText,
  getAllBatchRecommendations
};

const express = require('express');
const router = express.Router();
const db = require('../models/database');

const PRODUCTION_THRESHOLD_PER_BIRD = 0.8;
const MORTALITY_THRESHOLD = 5.0;
const IDEAL_PRODUCTION_TARGET = 1.0;

router.get('/', (req, res) => {
  try {
    const { start_date, end_date } = req.query;

    const birdParams = [];
    let birdWhere = '';
    if (start_date) {
      birdWhere = ' record_date >= ?';
      birdParams.push(start_date);
    }
    if (end_date) {
      birdWhere += (birdWhere ? ' AND' : '') + ' record_date <= ?';
      birdParams.push(end_date);
    }
    const birdWhereStr = birdWhere ? `WHERE ${birdWhere}` : '';

    const eggParams = [];
    let eggWhere = '';
    if (start_date) {
      eggWhere = ' production_date >= ?';
      eggParams.push(start_date);
    }
    if (end_date) {
      eggWhere += (eggWhere ? ' AND' : '') + ' production_date <= ?';
      eggParams.push(end_date);
    }
    const eggWhereStr = eggWhere ? `WHERE ${eggWhere}` : '';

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
      SELECT COALESCE(SUM(collected), 0) as total_collected,
             COALESCE(SUM(total_revenue), 0) as revenue
      FROM egg_production ${eggWhereStr}
    `).get(...eggParams);

    const birdRevenueParams = start_date || end_date ? birdParams : [];
    const birdRevenue = db.prepare(`
      SELECT COALESCE(SUM(total_revenue), 0) as revenue
      FROM bird_sales
      ${start_date || end_date ? `WHERE 1=1${start_date ? ' AND sale_date >= ?' : ''}${end_date ? ' AND sale_date <= ?' : ''}` : ''}
    `).get(...birdRevenueParams);

    const feedCost = db.prepare(`
      SELECT COALESCE(SUM(cost), 0) as cost
      FROM feed ${eggWhereStr}
    `).get(...eggParams);

    const vaxCost = db.prepare(`
      SELECT COALESCE(SUM(cost), 0) as cost
      FROM vaccinations
      ${start_date || end_date ? `WHERE 1=1${start_date ? ' AND vaccination_date >= ?' : ''}${end_date ? ' AND vaccination_date <= ?' : ''}` : ''}
    `).get(...birdRevenueParams);

    const currentBirds = (latestBird && latestBird.total_birds) || birdStats.current_birds || 0;
    const mortalityRate = birdStats.total_birds > 0 
      ? (birdStats.total_dead / birdStats.total_birds) * 100 
      : 0;
    const productivityPerBird = currentBirds > 0 
      ? eggStats.total_collected / currentBirds 
      : 0;
    const totalRevenue = eggStats.revenue + birdRevenue.revenue;
    const totalExpenses = feedCost.cost + vaxCost.cost;
    const profit = totalRevenue - totalExpenses;
    const profitMargin = totalRevenue > 0 ? (profit / totalRevenue) * 100 : 0;

    const recommendations = [];

    if (mortalityRate > MORTALITY_THRESHOLD) {
      const severity = mortalityRate > 10 ? 'HIGH' : 'MEDIUM';
      recommendations.push({
        category: 'health',
        priority: mortalityRate > 10 ? 'high' : 'medium',
        severity,
        title: 'High Mortality Rate Detected',
        insight: `Mortality rate is ${mortalityRate.toFixed(2)}%, which exceeds the safe threshold of ${MORTALITY_THRESHOLD}%.`,
        suggestion: mortalityRate > 10 
          ? 'Immediate action required: Reduce stocking density, improve ventilation, and review biosecurity measures.'
          : 'Consider reducing stocking density and improving care practices to reduce mortality.',
        action: 'Review housing conditions, check for diseases, improve nutrition, and ensure proper ventilation.'
      });
    }

    if (currentBirds > 0 && productivityPerBird < PRODUCTION_THRESHOLD_PER_BIRD) {
      const shortfall = (PRODUCTION_THRESHOLD_PER_BIRD - productivityPerBird).toFixed(2);
      recommendations.push({
        category: 'production',
        priority: productivityPerBird < 0.5 ? 'high' : 'medium',
        severity: productivityPerBird < 0.5 ? 'HIGH' : 'MEDIUM',
        title: 'Low Egg Production Alert',
        insight: `Current production is ${productivityPerBird.toFixed(2)} eggs per bird, below the ${PRODUCTION_THRESHOLD_PER_BIRD} threshold.`,
        suggestion: `Production is ${shortfall} eggs/bird below target. Investigate feed quality, lighting, and health status.`,
        action: 'Review feed composition, check water supply, evaluate lighting conditions (14-16 hours recommended), and check for diseases.'
      });
    }

    if (currentBirds > 0 && productivityPerBird >= PRODUCTION_THRESHOLD_PER_BIRD) {
      const surplus = (productivityPerBird - PRODUCTION_THRESHOLD_PER_BIRD).toFixed(2);
      recommendations.push({
        category: 'growth',
        priority: 'low',
        severity: 'LOW',
        title: 'Good Production Performance',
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
        title: 'Profitability Indicates Growth Opportunity',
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
        title: 'Operating at a Loss',
        insight: `Current operations show a loss of $${Math.abs(profit).toFixed(2)}. Expenses ($${totalExpenses.toFixed(2)}) exceed revenue ($${totalRevenue.toFixed(2)}).`,
        suggestion: 'Review expenses and increase revenue streams.',
        action: 'Consider reducing feed costs, improving egg sales pricing, or reducing bird count to lower expenses.'
      });
    }

    if (birdStats.total_sick > 0) {
      const sickPercentage = currentBirds > 0 
        ? (birdStats.total_sick / currentBirds) * 100 
        : 0;
      recommendations.push({
        category: 'health',
        priority: sickPercentage > 5 ? 'high' : 'medium',
        severity: sickPercentage > 10 ? 'HIGH' : sickPercentage > 5 ? 'MEDIUM' : 'LOW',
        title: 'Sick Birds Reported',
        insight: `${birdStats.total_sick} sick birds recorded. Current sick rate: ${sickPercentage.toFixed(1)}%.`,
        suggestion: sickPercentage > 10
          ? 'Urgent: Isolate sick birds and consult a veterinarian immediately.'
          : 'Monitor sick birds closely and implement treatment protocols.',
        action: 'Isolate affected birds, improve sanitation, consult veterinarian if symptoms persist.'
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
        title: 'Bird Count Recommendation',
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

    const sortedRecommendations = recommendations.sort((a, b) => {
      const priorityOrder = { high: 0, medium: 1, low: 2 };
      return priorityOrder[a.priority] - priorityOrder[b.priority];
    });

    res.json({
      period: {
        start_date: start_date || 'all',
        end_date: end_date || 'all'
      },
      current_stats: {
        current_birds: currentBirds,
        total_eggs: eggStats.total_collected,
        mortality_rate: `${mortalityRate.toFixed(2)}%`,
        productivity_per_bird: productivityPerBird.toFixed(2),
        total_revenue: totalRevenue.toFixed(2),
        total_expenses: totalExpenses.toFixed(2),
        profit: profit.toFixed(2),
        profit_margin: `${profitMargin.toFixed(1)}%`
      },
      recommendations_count: sortedRecommendations.length,
      high_priority_count: sortedRecommendations.filter(r => r.priority === 'high').length,
      recommendations: sortedRecommendations
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/text', (req, res) => {
  try {
    const { start_date, end_date } = req.query;

    const birdParams = [];
    let birdWhere = '';
    if (start_date) {
      birdWhere = ' record_date >= ?';
      birdParams.push(start_date);
    }
    if (end_date) {
      birdWhere += (birdWhere ? ' AND' : '') + ' record_date <= ?';
      birdParams.push(end_date);
    }
    const birdWhereStr = birdWhere ? `WHERE ${birdWhere}` : '';

    const eggParams = [];
    let eggWhere = '';
    if (start_date) {
      eggWhere = ' production_date >= ?';
      eggParams.push(start_date);
    }
    if (end_date) {
      eggWhere += (eggWhere ? ' AND' : '') + ' production_date <= ?';
      eggParams.push(end_date);
    }
    const eggWhereStr = eggWhere ? `WHERE ${eggWhere}` : '';

    const birdStats = db.prepare(`
      SELECT 
        COALESCE(SUM(total_birds), 0) as total_birds,
        COALESCE(SUM(birds_dead), 0) as total_dead,
        COALESCE(SUM(birds_sick), 0) as total_sick
      FROM birds ${birdWhereStr}
    `).get(...birdParams);

    const latestBird = db.prepare(`
      SELECT total_birds FROM birds ${birdWhereStr} ORDER BY record_date DESC LIMIT 1
    `).get(...birdParams);

    const eggStats = db.prepare(`
      SELECT COALESCE(SUM(collected), 0) as total_collected
      FROM egg_production ${eggWhereStr}
    `).get(...eggParams);

    const feedCost = db.prepare(`SELECT COALESCE(SUM(cost), 0) as cost FROM feed ${eggWhereStr}`).get(...eggParams);
    const vaxCost = db.prepare(`SELECT COALESCE(SUM(cost), 0) as cost FROM vaccinations ${eggWhereStr}`).get(birdParams);
    const eggRevenue = db.prepare(`SELECT COALESCE(SUM(total_revenue), 0) as revenue FROM egg_production ${eggWhereStr}`).get(...eggParams);
    const birdRevenue = db.prepare(`SELECT COALESCE(SUM(total_revenue), 0) as revenue FROM bird_sales`).get();

    const currentBirds = (latestBird && latestBird.total_birds) || 0;
    const mortalityRate = birdStats.total_birds > 0 
      ? (birdStats.total_dead / birdStats.total_birds) * 100 
      : 0;
    const productivityPerBird = currentBirds > 0 ? eggStats.total_collected / currentBirds : 0;
    const totalRevenue = eggRevenue.revenue + birdRevenue.revenue;
    const totalExpenses = feedCost.cost + vaxCost.cost;
    const profit = totalRevenue - totalExpenses;
    const idealBirds = Math.ceil(eggStats.total_collected / 1.0);
    const birdsToBuy = Math.max(0, idealBirds - currentBirds);

    const insights = [];

    insights.push(`=== POULTRY FARM ANALYSIS ===`);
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
      insights.push(`⚠️ ALERT: High Mortality Rate (${mortalityRate.toFixed(2)}%)`);
      insights.push(`   This exceeds the safe threshold of 5%.`);
      insights.push(`   Recommendation: ${mortalityRate > 10 ? 'IMMEDIATE ACTION - Reduce stocking density and improve care.' : 'Consider reducing bird density and improving living conditions.'}`);
      insights.push(``);
    }

    if (productivityPerBird < 0.8) {
      const shortfall = (0.8 - productivityPerBird).toFixed(2);
      insights.push(`⚠️ ALERT: Low Egg Production`);
      insights.push(`   Current production (${productivityPerBird.toFixed(2)}/bird) is ${shortfall} below the 0.8 threshold.`);
      insights.push(`   Recommendation: Review feed quality, lighting conditions, and bird health.`);
      insights.push(``);
    }

    if (profit > 0 && (profit / (totalRevenue || 1)) > 0.2) {
      insights.push(`✅ PROFITABLE OPERATION`);
      insights.push(`   Your farm is showing good returns.`);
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
      insights.push(`🔴 FINANCIAL ALERT: Operating at a Loss`);
      insights.push(`   Expenses ($${totalExpenses.toFixed(2)}) exceed revenue ($${totalRevenue.toFixed(2)}).`);
      insights.push(`   Recommendation: Review expenses, consider reducing bird count, or increase sales prices.`);
      insights.push(``);
    }

    if (birdStats.total_sick > 0) {
      const sickPct = currentBirds > 0 ? (birdStats.total_sick / currentBirds) * 100 : 0;
      insights.push(`🏥 HEALTH NOTICE: ${birdStats.total_sick} sick birds recorded (${sickPct.toFixed(1)}% of flock).`);
      insights.push(`   Recommendation: ${sickPct > 10 ? 'URGENT - Isolate sick birds and consult veterinarian.' : 'Monitor and implement treatment protocols.'}`);
      insights.push(``);
    }

    insights.push(`=== END OF ANALYSIS ===`);

    res.type('text/plain').send(insights.join('\n'));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;

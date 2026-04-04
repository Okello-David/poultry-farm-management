const express = require('express');
const router = express.Router();
const db = require('../models/database');

router.get('/', (req, res) => {
  try {
    const { start_date, end_date } = req.query;

    var birdWhereStr = '';
    var eggWhereStr = '';
    
    var totalBirds = { total: 0, added: 0, dead: 0, sick: 0, records: 0 };
    var latestBird = { total_birds: 0, birds_sick: 0 };
    var totalEggs = { total_collected: 0, total_sold: 0, records: 0 };
    var feedStats = { total_feed: 0 };

    if (start_date || end_date) {
      var birdConditions = [];
      var eggConditions = [];
      
      if (start_date) {
        birdConditions.push('record_date >= "' + start_date + '"');
        eggConditions.push('production_date >= "' + start_date + '"');
      }
      if (end_date) {
        birdConditions.push('record_date <= "' + end_date + '"');
        eggConditions.push('production_date <= "' + end_date + '"');
      }
      
      birdWhereStr = 'WHERE ' + birdConditions.join(' AND ');
      eggWhereStr = 'WHERE ' + eggConditions.join(' AND ');
      
      totalBirds = db.prepare(
        'SELECT COALESCE(SUM(total_birds), 0) as total, COALESCE(SUM(birds_added), 0) as added, COALESCE(SUM(birds_dead), 0) as dead, COALESCE(SUM(birds_sick), 0) as sick, COUNT(*) as records FROM birds ' + birdWhereStr
      ).get();
      
      latestBird = db.prepare(
        'SELECT total_birds, birds_sick FROM birds ' + birdWhereStr + ' ORDER BY record_date DESC LIMIT 1'
      ).get() || { total_birds: 0, birds_sick: 0 };
      
      totalEggs = db.prepare(
        'SELECT COALESCE(SUM(collected), 0) as total_collected, COALESCE(SUM(sold), 0) as total_sold, COUNT(*) as records FROM egg_production ' + eggWhereStr
      ).get();
      
      feedStats = db.prepare(
        'SELECT COALESCE(SUM(quantity_kg), 0) as total_feed FROM feed ' + eggWhereStr
      ).get();
    } else {
      totalBirds = db.prepare(
        'SELECT COALESCE(SUM(total_birds), 0) as total, COALESCE(SUM(birds_added), 0) as added, COALESCE(SUM(birds_dead), 0) as dead, COALESCE(SUM(birds_sick), 0) as sick, COUNT(*) as records FROM birds'
      ).get();
      
      latestBird = db.prepare(
        'SELECT total_birds, birds_sick FROM birds ORDER BY record_date DESC LIMIT 1'
      ).get() || { total_birds: 0, birds_sick: 0 };
      
      totalEggs = db.prepare(
        'SELECT COALESCE(SUM(collected), 0) as total_collected, COALESCE(SUM(sold), 0) as total_sold, COUNT(*) as records FROM egg_production'
      ).get();
      
      feedStats = db.prepare(
        'SELECT COALESCE(SUM(quantity_kg), 0) as total_feed FROM feed'
      ).get();
    }

    var mortalityRate = 0;
    if (totalBirds.total > 0) {
      mortalityRate = ((totalBirds.dead / totalBirds.total) * 100).toFixed(2);
    }

    var productivityRate = 0;
    if (totalBirds.total > 0) {
      productivityRate = ((totalEggs.total_collected / totalBirds.total) * 100).toFixed(2);
    }

    var sickBirdPercentage = 0;
    if (totalBirds.total > 0) {
      sickBirdPercentage = ((totalBirds.sick / totalBirds.total) * 100).toFixed(2);
    }

    var currentSickPercentage = 0;
    if (latestBird.total_birds > 0 && latestBird.birds_sick > 0) {
      currentSickPercentage = ((latestBird.birds_sick / latestBird.total_birds) * 100).toFixed(2);
    }

    var dailyProduction = null;
    if (totalBirds.total > 0 && !start_date && !end_date) {
      dailyProduction = (totalEggs.total_collected / totalBirds.total).toFixed(2);
    }

    var feedPerBird = 0;
    if (totalBirds.total > 0 && feedStats.total_feed > 0) {
      feedPerBird = (feedStats.total_feed / totalBirds.total).toFixed(2);
    }

    var eggsPerBird = 0;
    if (totalBirds.total > 0 && totalEggs.total_collected > 0) {
      eggsPerBird = (totalEggs.total_collected / totalBirds.total).toFixed(2);
    }

    var feedEggRatio = 0;
    if (feedStats.total_feed > 0 && totalEggs.total_collected > 0) {
      feedEggRatio = (feedStats.total_feed / totalEggs.total_collected).toFixed(3);
    }

    res.json({
      period: {
        start_date: start_date || 'all',
        end_date: end_date || 'all'
      },
      bird_statistics: {
        total_birds_tracked: totalBirds.total,
        total_added: totalBirds.added,
        total_dead: totalBirds.dead,
        total_sick: totalBirds.sick,
        current_birds: latestBird.total_birds,
        current_sick: latestBird.birds_sick,
        records_count: totalBirds.records
      },
      egg_statistics: {
        total_collected: totalEggs.total_collected,
        total_sold: totalEggs.total_sold,
        unsold: totalEggs.total_collected - totalEggs.total_sold,
        records_count: totalEggs.records
      },
      computed_metrics: {
        mortality_rate: parseFloat(mortalityRate),
        mortality_rate_formatted: mortalityRate + '%',
        productivity_rate: parseFloat(productivityRate),
        productivity_rate_formatted: productivityRate + '%',
        sick_bird_percentage: parseFloat(sickBirdPercentage),
        sick_bird_percentage_formatted: sickBirdPercentage + '%',
        current_sick_percentage: parseFloat(currentSickPercentage),
        current_sick_percentage_formatted: currentSickPercentage + '%'
      },
      efficiency_metrics: {
        eggs_per_bird: parseFloat(eggsPerBird),
        feed_per_bird_kg: parseFloat(feedPerBird),
        average_daily_production: dailyProduction ? parseFloat(dailyProduction) : null,
        feed_egg_ratio: parseFloat(feedEggRatio)
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/mortality', (req, res) => {
  try {
    const { start_date, end_date } = req.query;
    var whereStr = '';
    var stats = { total_dead: 0, total_added: 0, total_birds: 0 };

    if (start_date || end_date) {
      var conditions = [];
      if (start_date) conditions.push('record_date >= "' + start_date + '"');
      if (end_date) conditions.push('record_date <= "' + end_date + '"');
      whereStr = 'WHERE ' + conditions.join(' AND ');
      
      stats = db.prepare(
        'SELECT COALESCE(SUM(birds_dead), 0) as total_dead, COALESCE(SUM(birds_added), 0) as total_added, COALESCE(SUM(total_birds), 0) as total_birds FROM birds ' + whereStr
      ).get();
    } else {
      stats = db.prepare(
        'SELECT COALESCE(SUM(birds_dead), 0) as total_dead, COALESCE(SUM(birds_added), 0) as total_added, COALESCE(SUM(total_birds), 0) as total_birds FROM birds'
      ).get();
    }

    var mortalityRate = 0;
    if (stats.total_birds > 0) {
      mortalityRate = ((stats.total_dead / stats.total_birds) * 100).toFixed(2);
    }

    res.json({
      total_dead: stats.total_dead,
      total_birds: stats.total_birds,
      mortality_rate: parseFloat(mortalityRate),
      mortality_rate_formatted: mortalityRate + '%'
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/productivity', (req, res) => {
  try {
    const { start_date, end_date } = req.query;
    var birdsWhereStr = '';
    var eggsWhereStr = '';
    var birds = { total_birds: 0 };
    var eggs = { total_collected: 0 };

    if (start_date || end_date) {
      var birdCond = [];
      var eggCond = [];
      if (start_date) {
        birdCond.push('record_date >= "' + start_date + '"');
        eggCond.push('production_date >= "' + start_date + '"');
      }
      if (end_date) {
        birdCond.push('record_date <= "' + end_date + '"');
        eggCond.push('production_date <= "' + end_date + '"');
      }
      birdsWhereStr = 'WHERE ' + birdCond.join(' AND ');
      eggsWhereStr = 'WHERE ' + eggCond.join(' AND ');
      
      birds = db.prepare('SELECT COALESCE(MAX(total_birds), 0) as total_birds FROM birds ' + birdsWhereStr).get();
      eggs = db.prepare('SELECT COALESCE(SUM(collected), 0) as total_collected FROM egg_production ' + eggsWhereStr).get();
    } else {
      birds = db.prepare('SELECT COALESCE(MAX(total_birds), 0) as total_birds FROM birds').get();
      eggs = db.prepare('SELECT COALESCE(SUM(collected), 0) as total_collected FROM egg_production').get();
    }

    var productivityRate = 0;
    if (birds.total_birds > 0) {
      productivityRate = ((eggs.total_collected / birds.total_birds) * 100).toFixed(2);
    }

    var eggsPerBird = 0;
    if (birds.total_birds > 0) {
      eggsPerBird = (eggs.total_collected / birds.total_birds).toFixed(2);
    }

    res.json({
      total_birds: birds.total_birds,
      total_eggs_collected: eggs.total_collected,
      productivity_rate: parseFloat(productivityRate),
      productivity_rate_formatted: productivityRate + '%',
      eggs_per_bird: parseFloat(eggsPerBird)
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/sick-birds', (req, res) => {
  try {
    const { start_date, end_date } = req.query;
    var whereStr = '';
    var stats = { total_sick: 0, total_birds: 0 };
    var latest = { birds_sick: 0, total_birds: 0 };

    if (start_date || end_date) {
      var conditions = [];
      if (start_date) conditions.push('record_date >= "' + start_date + '"');
      if (end_date) conditions.push('record_date <= "' + end_date + '"');
      whereStr = 'WHERE ' + conditions.join(' AND ');
      
      stats = db.prepare('SELECT COALESCE(SUM(birds_sick), 0) as total_sick, COALESCE(SUM(total_birds), 0) as total_birds FROM birds ' + whereStr).get();
      latest = db.prepare('SELECT birds_sick, total_birds FROM birds ' + whereStr + ' ORDER BY record_date DESC LIMIT 1').get() || { birds_sick: 0, total_birds: 0 };
    } else {
      stats = db.prepare('SELECT COALESCE(SUM(birds_sick), 0) as total_sick, COALESCE(SUM(total_birds), 0) as total_birds FROM birds').get();
      latest = db.prepare('SELECT birds_sick, total_birds FROM birds ORDER BY record_date DESC LIMIT 1').get() || { birds_sick: 0, total_birds: 0 };
    }

    var sickPercentage = 0;
    if (stats.total_birds > 0) {
      sickPercentage = ((stats.total_sick / stats.total_birds) * 100).toFixed(2);
    }

    var currentPercentage = 0;
    if (latest && latest.total_birds > 0) {
      currentPercentage = ((latest.birds_sick / latest.total_birds) * 100).toFixed(2);
    }

    res.json({
      total_sick: stats.total_sick,
      total_birds: stats.total_birds,
      sick_percentage: parseFloat(sickPercentage),
      sick_percentage_formatted: sickPercentage + '%',
      current_sick: latest ? latest.birds_sick : 0,
      current_birds: latest ? latest.total_birds : 0,
      current_sick_percentage: parseFloat(currentPercentage),
      current_sick_percentage_formatted: currentPercentage + '%'
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;

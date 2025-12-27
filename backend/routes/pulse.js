const express = require('express');
const router = express.Router();
const rateLimit = require('express-rate-limit');
const auth = require('../middleware/auth');
const { requireRole } = require('../utils/roles');
const Pulse = require('../models/Pulse');
const { checkCooldown, setCooldown } = require('../utils/cooldown');
const { hashUserId } = require('../utils/hmac');
const checkPulseAlerts = require('../services/pulseAlerts');
const { del: cacheDel } = require('../utils/cache');

// Rate limiting for anonymous submissions
const pulseLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5 // 5 submissions per window
});

/**
 * POST /api/pulse
 * Submit a pulse check (with cooldown and rate limiting)
 */
router.post('/', auth, pulseLimiter, async (req, res, next) => {
  const { value, companyId, team } = req.body;
  
  try {
    // Validate pulse value
    if (!value || !['light', 'good', 'heavy'].includes(value)) {
      return res.status(400).json({ 
        error: true, 
        message: 'Invalid pulse value. Must be: light, good, or heavy' 
      });
    }

    // Check cooldown
    const cooldown = checkCooldown(req.user._id.toString(), 'pulse');
    if (cooldown > 0) {
      return res.status(429).json({ 
        error: true,
        message: 'Please wait before submitting another pulse check',
        remainingSeconds: cooldown
      });
    }

    // Create hashed user ID for audit (anonymous to managers)
    const hashedUserId = hashUserId(req.user._id.toString());

    const pulse = await Pulse.create({
      user: req.user._id,
      team: team || req.user.team,
      companyId: companyId || req.user.companyId,
      value,
      anonymous: true,
      hashedUserId
    });

    // Set cooldown (default: 5 minutes)
    const cooldownSeconds = parseInt(process.env.PULSE_COOLDOWN_SECONDS) || 300;
    setCooldown(req.user._id.toString(), 'pulse', cooldownSeconds);

    // Invalidate cache for pulse history
    await cacheDel(`pulse_history:${pulse.companyId}:${pulse.team || 'all'}:*`);

    // Aggregate and broadcast via socket
    const io = req.app.get('io');
    if (io) {
      // Use aggregation for efficiency
      const companyAgg = await Pulse.aggregate([
        { $match: { companyId: pulse.companyId } },
        {
          $group: {
            _id: '$value',
            count: { $sum: 1 }
          }
        }
      ]);

      const companyCounts = {
        light: companyAgg.find(a => a._id === 'light')?.count || 0,
        good: companyAgg.find(a => a._id === 'good')?.count || 0,
        heavy: companyAgg.find(a => a._id === 'heavy')?.count || 0,
        total: companyAgg.reduce((sum, a) => sum + a.count, 0)
      };
      
      io.to(`company-${pulse.companyId}`).emit('pulse_update', companyCounts);
      
      // Team-specific aggregation
      if (pulse.team) {
        const teamAgg = await Pulse.aggregate([
          { $match: { companyId: pulse.companyId, team: pulse.team } },
          {
            $group: {
              _id: '$value',
              count: { $sum: 1 }
            }
          }
        ]);

        const teamCounts = {
          light: teamAgg.find(a => a._id === 'light')?.count || 0,
          good: teamAgg.find(a => a._id === 'good')?.count || 0,
          heavy: teamAgg.find(a => a._id === 'heavy')?.count || 0,
          total: teamAgg.reduce((sum, a) => sum + a.count, 0)
        };
        
        io.to(`team-${pulse.team}`).emit('pulse_update', teamCounts);
        
        // Check for threshold alerts
        await checkPulseAlerts(io, pulse.companyId, pulse.team.toString(), teamCounts);
      }
    }

    res.status(201).json(pulse);
  } catch (error) {
    next(error);
  }
});

// Get pulse aggregation (Manager/Admin only)
router.get('/aggregate', auth, requireRole('manager', 'admin'), async (req, res) => {
  try {
    const companyId = req.user.companyId;
    const team = req.user.team; // Managers only see their team's data
    
    const query = { companyId };
    // If manager, filter by their team; admin can see all or specify team
    if (req.user.role === 'manager' && team) {
      query.team = team;
    } else if (req.query.team) {
      query.team = req.query.team;
    }
    
    const pulses = await Pulse.find(query);
    const counts = {
      light: pulses.filter(p => p.value === 'light').length,
      good: pulses.filter(p => p.value === 'good').length,
      heavy: pulses.filter(p => p.value === 'heavy').length,
      total: pulses.length
    };
    
    res.json(counts);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/pulse/history
 * Get pulse history with daily aggregates (Manager/Admin only)
 * Query params: teamId, from (ISO date), to (ISO date)
 */
router.get('/history', auth, requireRole('manager', 'admin'), async (req, res, next) => {
  try {
    const companyId = req.query.companyId || req.user.companyId;
    const teamId = req.query.teamId || (req.user.role === 'manager' ? req.user.team : null);
    
    // Parse date range (default: last 30 days)
    const from = req.query.from 
      ? new Date(req.query.from) 
      : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const to = req.query.to 
      ? new Date(req.query.to) 
      : new Date();

    // Validate dates
    if (isNaN(from.getTime()) || isNaN(to.getTime())) {
      return res.status(400).json({ 
        error: true, 
        message: 'Invalid date format. Use ISO date strings (YYYY-MM-DD)' 
      });
    }

    if (from > to) {
      return res.status(400).json({ 
        error: true, 
        message: 'From date must be before to date' 
      });
    }

    // Check cache first
    const cache = require('../utils/cache');
    const cacheKey = `pulse_history:${companyId}:${teamId || 'all'}:${from.toISOString()}:${to.toISOString()}`;
    const cached = await cache.get(cacheKey);
    if (cached) {
      return res.status(200).json(cached);
    }

    // Build query
    const query = { 
      companyId, 
      createdAt: { $gte: from, $lte: to } 
    };
    
    if (teamId) {
      query.team = teamId;
    }

    // Use aggregation pipeline for efficiency
    const dailyAggregates = await Pulse.aggregate([
      { $match: query },
      {
        $group: {
          _id: {
            $dateToString: { format: '%Y-%m-%d', date: '$createdAt' }
          },
          light: { $sum: { $cond: [{ $eq: ['$value', 'light'] }, 1, 0] } },
          good: { $sum: { $cond: [{ $eq: ['$value', 'good'] }, 1, 0] } },
          heavy: { $sum: { $cond: [{ $eq: ['$value', 'heavy'] }, 1, 0] } }
        }
      },
      {
        $project: {
          _id: 0,
          date: '$_id',
          light: 1,
          good: 1,
          heavy: 1,
          total: { $add: ['$light', '$good', '$heavy'] }
        }
      },
      { $sort: { date: 1 } }
    ]);

    // Calculate percentages and format
    const history = dailyAggregates.map(item => ({
      ...item,
      heavyPercent: item.total > 0 
        ? parseFloat(((item.heavy / item.total) * 100).toFixed(1)) 
        : 0
    }));

    // Calculate totals
    const totals = history.reduce((acc, item) => ({
      light: acc.light + item.light,
      good: acc.good + item.good,
      heavy: acc.heavy + item.heavy,
      total: acc.total + item.total
    }), { light: 0, good: 0, heavy: 0, total: 0 });

    const response = {
      daily: history,
      totals,
      meta: {
        from: from.toISOString().split('T')[0],
        to: to.toISOString().split('T')[0],
        days: history.length
      }
    };

    // Cache for 5 minutes
    await cache.set(cacheKey, response, 300);

    res.status(200).json(response);
  } catch (error) {
    next(error);
  }
});

// Export pulse data as CSV - Manager/Admin only
router.get('/export', auth, requireRole('manager', 'admin'), async (req, res) => {
  try {
    const companyId = req.user.companyId;
    const team = req.user.team;
    const from = req.query.from ? new Date(req.query.from) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const to = req.query.to ? new Date(req.query.to) : new Date();

    const query = { companyId, createdAt: { $gte: from, $lte: to } };
    if (req.user.role === 'manager' && team) {
      query.team = team;
    } else if (req.query.team) {
      query.team = req.query.team;
    }

    const pulses = await Pulse.find(query).sort({ createdAt: 1 });

    // Generate CSV
    let csv = 'Date,Time,Value,Team\n';
    pulses.forEach(pulse => {
      const date = pulse.createdAt.toISOString().split('T')[0];
      const time = pulse.createdAt.toISOString().split('T')[1].split('.')[0];
      csv += `${date},${time},${pulse.value},${pulse.team || 'N/A'}\n`;
    });

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=pulse-export-${Date.now()}.csv`);
    res.send(csv);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;


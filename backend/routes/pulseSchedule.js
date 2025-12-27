const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const { requireRole } = require('../utils/roles');
const PulseSchedule = require('../models/PulseSchedule');
const { del: cacheDel } = require('../utils/cache');

/**
 * GET /api/pulse/schedules
 * Get pulse schedules for current user's team/company
 * Query params: teamId, companyId (optional)
 */
router.get('/', auth, requireRole('manager', 'admin'), async (req, res, next) => {
  try {
    const companyId = req.query.companyId || req.user.companyId;
    const query = { companyId };
    
    // Managers only see their team's schedules
    if (req.user.role === 'manager' && req.user.team) {
      query.team = req.user.team;
    } else if (req.query.teamId) {
      query.team = req.query.teamId;
    }

    const schedules = await PulseSchedule.find(query)
      .populate('team', 'name')
      .populate('createdBy', 'name')
      .sort({ createdAt: -1 });
    
    res.status(200).json(schedules);
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/pulse/schedules
 * Create a new pulse schedule (Manager/Admin only)
 */
router.post('/', auth, requireRole('manager', 'admin'), async (req, res, next) => {
  try {
    const { team, companyId, title, cronExpression, active } = req.body;
    
    // Validate required fields
    if (!title || !cronExpression) {
      return res.status(400).json({ 
        error: true, 
        message: 'Title and cron expression are required' 
      });
    }

    // Basic cron validation (5 fields: minute hour day month dayOfWeek)
    const cronPattern = /^(\*|([0-9]|[1-5][0-9])|\*\/([0-9]|[1-5][0-9])) (\*|([0-9]|1[0-9]|2[0-3])|\*\/([0-9]|1[0-9]|2[0-3])) (\*|([1-9]|[12][0-9]|3[01])|\*\/([1-9]|[12][0-9]|3[01])) (\*|([1-9]|1[0-2])|\*\/([1-9]|1[0-2])) (\*|([0-6])|\*\/([0-6]))$/;
    if (!cronPattern.test(cronExpression)) {
      return res.status(400).json({ 
        error: true, 
        message: 'Invalid cron expression format. Expected: minute hour day month dayOfWeek' 
      });
    }

    const schedule = await PulseSchedule.create({
      team: team || req.user.team,
      companyId: companyId || req.user.companyId,
      title: title.trim(),
      cronExpression,
      active: active !== undefined ? active : true,
      createdBy: req.user._id
    });

    // Invalidate cache
    await cacheDel(`schedules:${schedule.companyId}:${schedule.team || 'all'}`);

    // Broadcast via socket if io is available
    const io = req.app.get('io');
    if (io) {
      io.to(`company-${schedule.companyId}`).emit('schedule_created', schedule);
    }

    res.status(201).json(schedule);
  } catch (error) {
    next(error);
  }
});

/**
 * DELETE /api/pulse/schedules/:id
 * Delete a pulse schedule (Manager/Admin only)
 */
router.delete('/:id', auth, requireRole('manager', 'admin'), async (req, res, next) => {
  try {
    const schedule = await PulseSchedule.findById(req.params.id);
    
    if (!schedule) {
      return res.status(404).json({ 
        error: true, 
        message: 'Schedule not found' 
      });
    }

    // Verify ownership/team
    if (schedule.companyId !== req.user.companyId) {
      return res.status(403).json({ 
        error: true, 
        message: 'Not authorized to delete this schedule' 
      });
    }

    if (req.user.role === 'manager' && schedule.team && schedule.team.toString() !== req.user.team?.toString()) {
      return res.status(403).json({ 
        error: true, 
        message: 'Not authorized to delete this schedule' 
      });
    }

    await schedule.deleteOne();

    // Invalidate cache
    await cacheDel(`schedules:${schedule.companyId}:${schedule.team || 'all'}`);

    // Broadcast via socket
    const io = req.app.get('io');
    if (io) {
      io.to(`company-${schedule.companyId}`).emit('schedule_deleted', { id: schedule._id });
    }

    res.status(200).json({ 
      error: false, 
      message: 'Schedule deleted successfully' 
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;


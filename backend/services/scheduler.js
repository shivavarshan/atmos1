const cron = require('node-cron');
const PulseSchedule = require('../models/PulseSchedule');

/**
 * Match cron field (supports *, numbers, and *\/n)
 * @param {String} field - Cron field value
 * @param {Number} value - Current value to match against
 * @returns {Boolean} True if field matches value
 */
function matchCronField(field, value) {
  if (field === '*') return true;
  if (field === value.toString()) return true;
  if (field.startsWith('*/')) {
    const divisor = parseInt(field.substring(2));
    return value % divisor === 0;
  }
  return false;
}

/**
 * Initialize pulse schedule scheduler
 * Checks for active schedules and triggers pulse requests
 * Uses node-cron to check every minute for matching schedules
 */
let schedulerTask = null;

module.exports = function(io) {
  if (!io) {
    console.error('Scheduler: Socket.io instance not provided');
    return;
  }

  // Stop existing scheduler if reinitializing
  if (schedulerTask) {
    schedulerTask.stop();
  }

  // Run every minute to check for scheduled pulses
  schedulerTask = cron.schedule('* * * * *', async () => {
    try {
      const now = new Date();
      const currentMinute = now.getMinutes();
      const currentHour = now.getHours();
      const currentDay = now.getDate();
      const currentMonth = now.getMonth() + 1; // 1-12
      const currentDayOfWeek = now.getDay(); // 0-6, 0 = Sunday

      // Get all active schedules (with error handling)
      let schedules;
      try {
        schedules = await PulseSchedule.find({ active: true })
          .populate('team', 'name')
          .lean(); // Use lean() for better performance
      } catch (dbError) {
        console.error('Scheduler: Database error loading schedules:', dbError.message);
        return; // Skip this run if DB is unavailable
      }

      if (!schedules || schedules.length === 0) {
        return; // No schedules to process
      }

      for (const schedule of schedules) {
        try {
          const cronParts = schedule.cronExpression.split(' ');
          if (cronParts.length !== 5) {
            console.warn(`Scheduler: Invalid cron expression for schedule ${schedule._id}: ${schedule.cronExpression}`);
            continue;
          }

          const [minute, hour, day, month, dayOfWeek] = cronParts;

          // Simple cron matching (supports *, numbers, and */n)
          const matches = 
            matchCronField(minute, currentMinute) &&
            matchCronField(hour, currentHour) &&
            matchCronField(day, currentDay) &&
            matchCronField(month, currentMonth) &&
            matchCronField(dayOfWeek, currentDayOfWeek);

          if (matches) {
            // Trigger pulse request via socket
            const companyRoom = `company-${schedule.companyId}`;
            const teamRoom = schedule.team ? `team-${schedule.team._id || schedule.team}` : null;

            const payload = {
              scheduleId: schedule._id,
              title: schedule.title,
              teamId: schedule.team?._id || schedule.team,
              companyId: schedule.companyId
            };

            // Emit to company room
            io.to(companyRoom).emit('pulse_request_start', payload);

            // Also emit to team room if specified
            if (teamRoom) {
              io.to(teamRoom).emit('pulse_request_start', payload);
            }

            console.log(`[Scheduler] Pulse request triggered: ${schedule.title} (${schedule.cronExpression})`);
          }
        } catch (scheduleError) {
          console.error(`Scheduler: Error processing schedule ${schedule._id}:`, scheduleError.message);
          // Continue with next schedule
        }
      }
    } catch (error) {
      console.error('Scheduler: Unexpected error:', error.message, error.stack);
    }
  }, {
    scheduled: true,
    timezone: 'UTC' // Use UTC for consistency
  });

  console.log('[Scheduler] Pulse scheduler initialized and running');
  
  // Return stop function for graceful shutdown
  return {
    stop: () => {
      if (schedulerTask) {
        schedulerTask.stop();
        console.log('[Scheduler] Scheduler stopped');
      }
    }
  };
};


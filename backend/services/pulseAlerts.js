const Pulse = require('../models/Pulse');
const Notification = require('../models/Notification');
const User = require('../models/User');

const HEAVY_THRESHOLD = parseFloat(process.env.PULSE_HEAVY_THRESHOLD) || 40; // 40% default

/**
 * Check pulse thresholds and send alerts if needed
 * Called after pulse aggregation updates
 */
module.exports = async function checkPulseAlerts(io, companyId, teamId, counts) {
  try {
    const total = counts.light + counts.good + counts.heavy;
    if (total === 0) return;

    const heavyPercent = (counts.heavy / total) * 100;

    if (heavyPercent > HEAVY_THRESHOLD) {
      // Find managers for this team/company
      const query = { 
        companyId,
        role: { $in: ['manager', 'admin'] }
      };
      
      if (teamId) {
        query.team = teamId;
      }

      const managers = await User.find(query);

      // Create notifications and emit alerts
      for (const manager of managers) {
        // Create notification
        await Notification.create({
          userId: manager._id,
          companyId,
          text: `⚠️ Pulse Alert: ${heavyPercent.toFixed(1)}% of team reports heavy workload`,
          type: 'alert',
          data: { teamId, heavyPercent, counts }
        });

        // Emit socket event
        io.to(`team-${teamId || 'all'}`).emit('pulse_alert', {
          teamId,
          heavyPercent: heavyPercent.toFixed(1),
          counts,
          message: `Heavy workload threshold exceeded (${heavyPercent.toFixed(1)}%)`
        });
      }

      console.log(`Pulse alert triggered: ${heavyPercent.toFixed(1)}% heavy for team ${teamId}`);
    }
  } catch (error) {
    console.error('Error checking pulse alerts:', error);
  }
};


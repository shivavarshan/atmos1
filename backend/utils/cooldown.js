// Cooldown management - in-memory fallback (use Redis in production for multi-server)
// Stores: userId -> lastSubmissionTimestamp

const cooldownStore = new Map();
const COOLDOWN_SECONDS = parseInt(process.env.PULSE_COOLDOWN_SECONDS) || 300; // 5 minutes default

/**
 * Check if user is in cooldown period
 * @param {String} userId - User ID
 * @param {String} type - Cooldown type (e.g., 'pulse')
 * @returns {Number} Remaining seconds (0 if not in cooldown)
 */
function checkCooldown(userId, type = 'pulse') {
  const key = `${userId}:${type}`;
  const lastSubmission = cooldownStore.get(key);
  if (!lastSubmission) {
    return 0;
  }

  const elapsed = Math.floor((Date.now() - lastSubmission) / 1000);
  const remaining = COOLDOWN_SECONDS - elapsed;

  if (remaining <= 0) {
    cooldownStore.delete(key);
    return 0;
  }

  return remaining;
}

/**
 * Set cooldown for user
 * @param {String} userId - User ID
 * @param {String} type - Cooldown type (e.g., 'pulse')
 * @param {Number} durationSeconds - Cooldown duration in seconds (optional, uses default if not provided)
 */
function setCooldown(userId, type = 'pulse', durationSeconds = null) {
  const key = `${userId}:${type}`;
  cooldownStore.set(key, Date.now());
  // Store duration for this specific cooldown (if provided)
  if (durationSeconds) {
    cooldownStore.set(`${key}:duration`, durationSeconds);
  }
}

/**
 * Clear cooldown for user (admin function)
 * @param {String} userId - User ID
 */
function clearCooldown(userId) {
  cooldownStore.delete(userId);
}

// Cleanup old entries every hour
setInterval(() => {
  const now = Date.now();
  for (const [key, timestamp] of cooldownStore.entries()) {
    if (key.endsWith(':duration')) continue; // Skip duration entries
    const duration = cooldownStore.get(`${key}:duration`) || COOLDOWN_SECONDS;
    if (now - timestamp > duration * 1000) {
      cooldownStore.delete(key);
      cooldownStore.delete(`${key}:duration`);
    }
  }
}, 60 * 60 * 1000);

module.exports = {
  checkCooldown,
  setCooldown,
  clearCooldown
};


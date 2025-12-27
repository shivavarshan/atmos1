const crypto = require('crypto');

const HMAC_SECRET = process.env.HMAC_SECRET || 'default-secret-change-in-production';

/**
 * Create HMAC hash of user ID for audit purposes
 * This allows admins to track abuse without revealing identity to managers
 * @param {String} userId - User ID
 * @returns {String} HMAC hash
 */
function hashUserId(userId) {
  return crypto.createHmac('sha256', HMAC_SECRET)
    .update(userId.toString())
    .digest('hex');
}

module.exports = { hashUserId };


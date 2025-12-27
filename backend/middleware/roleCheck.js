const { requireRole } = require('../utils/roles');

/**
 * Middleware to validate manager/admin permissions and team membership
 * Usage: router.get('/route', auth, roleCheck('manager', 'admin'), handler)
 */
module.exports = (...allowedRoles) => {
  return (req, res, next) => {
    // First check if user is authenticated (should be done by auth middleware)
    if (!req.user) {
      return res.status(401).json({ error: true, message: 'Authentication required' });
    }

    // Check if user has required role
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ 
        error: true, 
        message: 'Insufficient permissions. Manager or Admin role required.' 
      });
    }

    // For managers, verify team membership if teamId is in query/params
    if (req.user.role === 'manager' && req.user.team) {
      const requestedTeamId = req.query.teamId || req.params.teamId || req.body.teamId;
      
      if (requestedTeamId && requestedTeamId.toString() !== req.user.team.toString()) {
        return res.status(403).json({ 
          error: true, 
          message: 'Access denied. You can only access your own team\'s data.' 
        });
      }
    }

    next();
  };
};


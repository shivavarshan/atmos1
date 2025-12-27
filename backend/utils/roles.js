const roles = {
  employee: ['employee'],
  manager: ['employee', 'manager'],
  admin: ['employee', 'manager', 'admin']
};

module.exports.checkRole = (userRole, requiredRole) => {
  return roles[userRole]?.includes(requiredRole) || false;
};

module.exports.requireRole = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ msg: 'Unauthorized' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ msg: 'Forbidden: Insufficient permissions' });
    }
    next();
  };
};


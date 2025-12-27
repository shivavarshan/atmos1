const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const { requireRole } = require('../utils/roles');
const User = require('../models/User');

// Get all users
// All authenticated users can see users (for kudos selection)
// Managers only see users from their team
router.get('/', auth, async (req, res) => {
  try {
    const companyId = req.user.companyId;
    const query = { companyId };
    
    // Managers only see their team's users
    if (req.user.role === 'manager' && req.user.team) {
      query.team = req.user.team;
    }
    
    const users = await User.find(query).select('-password');
    res.json(users);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get user by ID
router.get('/:id', auth, requireRole('manager', 'admin'), async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-password');
    if (!user) {
      return res.status(404).json({ msg: 'User not found' });
    }
    res.json(user);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;


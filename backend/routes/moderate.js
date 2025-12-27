const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const { requireRole } = require('../utils/roles');
const Kudos = require('../models/Kudos');
const Question = require('../models/Question');

// Moderate item (hide/remove) - Manager/Admin only
router.post('/:type/:id', auth, requireRole('manager', 'admin'), async (req, res) => {
  const { type, id } = req.params;
  const { action } = req.body; // 'hide' or 'unhide'

  try {
    let item;
    if (type === 'kudos') {
      item = await Kudos.findById(id);
    } else if (type === 'question') {
      item = await Question.findById(id);
    } else {
      return res.status(400).json({ error: 'Invalid type' });
    }

    if (!item) {
      return res.status(404).json({ error: 'Item not found' });
    }

    // Verify company/team access
    if (item.companyId !== req.user.companyId) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    if (action === 'hide') {
      item.hidden = true;
    } else if (action === 'unhide') {
      item.hidden = false;
    } else {
      return res.status(400).json({ error: 'Invalid action' });
    }

    await item.save();

    // Broadcast via socket
    const io = req.app.get('io');
    if (io) {
      io.to(`company-${item.companyId}`).emit('item_hidden', {
        type,
        id: item._id,
        hidden: item.hidden
      });
    }

    res.json({ message: `Item ${action === 'hide' ? 'hidden' : 'unhidden'}`, item });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;


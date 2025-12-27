const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const Kudos = require('../models/Kudos');
const User = require('../models/User');

// Submit kudos
router.post('/', auth, async (req, res) => {
  const { to, message, companyId, tags } = req.body;
  
  try {
    const kudos = await Kudos.create({
      from: req.user._id,
      to,
      message,
      companyId: companyId || req.user.companyId,
      tags: tags || []
    });

    const populatedKudos = await Kudos.findById(kudos._id)
      .populate('from', 'name email')
      .populate('to', 'name email');

    // Broadcast via socket
    const io = req.app.get('io');
    if (io) {
      io.to(`company-${kudos.companyId}`).emit('new_kudos', populatedKudos);
    }

    res.json(populatedKudos);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get kudos feed
router.get('/', auth, async (req, res) => {
  try {
    const companyId = req.user.companyId;
    const query = { companyId, hidden: { $ne: true } };
    
    // Filter by tags if provided
    if (req.query.tags) {
      const tags = req.query.tags.split(',');
      query.tags = { $in: tags };
    }

    const kudos = await Kudos.find(query)
      .populate('from', 'name email')
      .populate('to', 'name email')
      .sort({ createdAt: -1 })
      .limit(50);
    
    res.json(kudos);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get single kudos
router.get('/:id', auth, async (req, res) => {
  try {
    const kudos = await Kudos.findById(req.params.id)
      .populate('from', 'name email')
      .populate('to', 'name email');
    
    if (!kudos) {
      return res.status(404).json({ error: 'Kudos not found' });
    }

    res.json(kudos);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update kudos (only by creator or admin)
router.put('/:id', auth, async (req, res) => {
  try {
    const kudos = await Kudos.findById(req.params.id);
    
    if (!kudos) {
      return res.status(404).json({ error: 'Kudos not found' });
    }

    // Check authorization: only creator or admin can edit
    if (kudos.from.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized to edit this kudos' });
    }

    const { message, tags } = req.body;
    if (message) kudos.message = message;
    if (tags !== undefined) kudos.tags = tags;

    await kudos.save();

    const populatedKudos = await Kudos.findById(kudos._id)
      .populate('from', 'name email')
      .populate('to', 'name email');

    // Broadcast update via socket
    const io = req.app.get('io');
    if (io) {
      io.to(`company-${kudos.companyId}`).emit('kudos_updated', populatedKudos);
    }

    res.json(populatedKudos);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete kudos (only by creator or admin)
router.delete('/:id', auth, async (req, res) => {
  try {
    const kudos = await Kudos.findById(req.params.id);
    
    if (!kudos) {
      return res.status(404).json({ error: 'Kudos not found' });
    }

    // Check authorization: only creator or admin can delete
    if (kudos.from.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized to delete this kudos' });
    }

    await kudos.deleteOne();

    // Broadcast deletion via socket
    const io = req.app.get('io');
    if (io) {
      io.to(`company-${kudos.companyId}`).emit('kudos_deleted', { id: kudos._id });
    }

    res.json({ message: 'Kudos deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Report kudos
router.post('/:id/report', auth, async (req, res) => {
  try {
    const kudos = await Kudos.findById(req.params.id);
    if (!kudos) {
      return res.status(404).json({ error: 'Kudos not found' });
    }

    kudos.reported = true;
    await kudos.save();

    // Broadcast via socket
    const io = req.app.get('io');
    if (io) {
      io.to(`company-${kudos.companyId}`).emit('kudos_reported', { id: kudos._id });
    }

    res.json({ message: 'Kudos reported' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;


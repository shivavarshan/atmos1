const express = require('express');
const router = express.Router();
const rateLimit = require('express-rate-limit');
const auth = require('../middleware/auth');
const { requireRole } = require('../utils/roles');
const Question = require('../models/Question');

// Rate limiting for Q&A submissions
const qnaLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10 // 10 submissions per window
});

// Submit question
router.post('/', auth, qnaLimiter, async (req, res) => {
  const { text, companyId, team, tags } = req.body;
  
  try {
    const question = await Question.create({
      text,
      companyId: companyId || req.user.companyId,
      team: team || req.user.team,
      anonymous: true,
      tags: tags || []
    });

    // Broadcast via socket
    const io = req.app.get('io');
    if (io) {
      io.to(`all-hands-${question.companyId}`).emit('question_submitted', question);
    }

    res.json(question);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get questions
router.get('/', auth, async (req, res) => {
  try {
    const companyId = req.user.companyId;
    const query = { companyId, hidden: { $ne: true } };
    
    // Filter by tags if provided
    if (req.query.tags) {
      const tags = req.query.tags.split(',');
      query.tags = { $in: tags };
    }

    const questions = await Question.find(query)
      .sort({ upvotes: -1, createdAt: -1 })
      .limit(100);
    
    res.json(questions);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Report question
router.post('/:id/report', auth, async (req, res) => {
  try {
    const question = await Question.findById(req.params.id);
    if (!question) {
      return res.status(404).json({ error: 'Question not found' });
    }

    question.reported = true;
    await question.save();

    // Broadcast via socket
    const io = req.app.get('io');
    if (io) {
      io.to(`all-hands-${question.companyId}`).emit('question_reported', { id: question._id });
    }

    res.json({ message: 'Question reported' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get single question
router.get('/:id', auth, async (req, res) => {
  try {
    const question = await Question.findById(req.params.id);
    
    if (!question) {
      return res.status(404).json({ error: 'Question not found' });
    }

    res.json(question);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update question (admin/manager only, or if user created it - but anonymous so admin/manager only)
router.put('/:id', auth, requireRole('manager', 'admin'), async (req, res) => {
  try {
    const question = await Question.findById(req.params.id);
    
    if (!question) {
      return res.status(404).json({ error: 'Question not found' });
    }

    const { text, tags } = req.body;
    if (text) question.text = text;
    if (tags !== undefined) question.tags = tags;

    await question.save();

    // Broadcast update via socket
    const io = req.app.get('io');
    if (io) {
      io.to(`all-hands-${question.companyId}`).emit('question_updated', question);
    }

    res.json(question);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete question (admin/manager only)
router.delete('/:id', auth, requireRole('manager', 'admin'), async (req, res) => {
  try {
    const question = await Question.findById(req.params.id);
    
    if (!question) {
      return res.status(404).json({ error: 'Question not found' });
    }

    await question.deleteOne();

    // Broadcast deletion via socket
    const io = req.app.get('io');
    if (io) {
      io.to(`all-hands-${question.companyId}`).emit('question_deleted', { id: question._id });
    }

    res.json({ message: 'Question deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Upvote question
router.post('/:id/upvote', auth, async (req, res) => {
  try {
    const question = await Question.findById(req.params.id);
    if (!question) {
      return res.status(404).json({ msg: 'Question not found' });
    }

    // Check if user already upvoted
    const hasUpvoted = question.upvotedBy.includes(req.user._id);
    
    if (hasUpvoted) {
      // Remove upvote
      question.upvotes = Math.max(0, question.upvotes - 1);
      question.upvotedBy = question.upvotedBy.filter(
        id => id.toString() !== req.user._id.toString()
      );
    } else {
      // Add upvote
      question.upvotes += 1;
      question.upvotedBy.push(req.user._id);
    }

    await question.save();

    // Broadcast update
    const io = req.app.get('io');
    if (io) {
      io.to(`all-hands-${question.companyId}`).emit('question_upvoted', {
        questionId: question._id,
        upvotes: question.upvotes
      });
    }

    res.json(question);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;


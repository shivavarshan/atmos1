const mongoose = require('mongoose');

const QuestionSchema = new mongoose.Schema({
  companyId: String,
  team: { type: mongoose.Schema.Types.ObjectId, ref: 'Team' },
  text: String,
  upvotes: { type: Number, default: 0 },
  anonymous: { type: Boolean, default: true },
  upvotedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  tags: [String],
  reported: { type: Boolean, default: false },
  hidden: { type: Boolean, default: false }
}, { timestamps: true });

module.exports = mongoose.model('Question', QuestionSchema);


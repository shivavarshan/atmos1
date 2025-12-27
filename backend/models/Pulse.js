const mongoose = require('mongoose');

const PulseSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  team: { type: mongoose.Schema.Types.ObjectId, ref: 'Team' },
  companyId: String,
  value: { type: String, enum: ['light', 'good', 'heavy'] },
  anonymous: { type: Boolean, default: true },
  hashedUserId: String // HMAC hash for audit purposes (anonymous to managers)
}, { timestamps: true });

module.exports = mongoose.model('Pulse', PulseSchema);


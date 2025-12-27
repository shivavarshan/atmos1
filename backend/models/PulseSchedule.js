const mongoose = require('mongoose');

const PulseScheduleSchema = new mongoose.Schema({
  team: { type: mongoose.Schema.Types.ObjectId, ref: 'Team' },
  companyId: String,
  title: String,
  cronExpression: String, // e.g., "0 9 * * *" for daily at 9 AM
  active: { type: Boolean, default: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

module.exports = mongoose.model('PulseSchedule', PulseScheduleSchema);


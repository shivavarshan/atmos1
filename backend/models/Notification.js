const mongoose = require('mongoose');

const NotificationSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  companyId: String,
  text: String,
  read: { type: Boolean, default: false },
  type: { type: String, enum: ['kudos', 'pulse', 'question', 'alert', 'system'], default: 'system' },
  data: mongoose.Schema.Types.Mixed // Flexible data field for additional info
}, { timestamps: true });

module.exports = mongoose.model('Notification', NotificationSchema);


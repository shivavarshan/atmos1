const mongoose = require('mongoose');

const KudosSchema = new mongoose.Schema({
  from: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  to: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  message: String,
  companyId: String,
  tags: [String],
  reported: { type: Boolean, default: false },
  hidden: { type: Boolean, default: false }
}, { timestamps: true });

module.exports = mongoose.model('Kudos', KudosSchema);


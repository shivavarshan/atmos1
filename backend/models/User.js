const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
  name: String,
  email: { type: String, unique: true, required: true },
  password: String,
  role: { type: String, enum: ['employee', 'manager', 'admin'], default: 'employee' },
  team: { type: mongoose.Schema.Types.ObjectId, ref: 'Team' },
  companyId: { type: String, default: 'default-company' }
}, { timestamps: true });

module.exports = mongoose.model('User', UserSchema);


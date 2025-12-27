const mongoose = require('mongoose');

const TeamSchema = new mongoose.Schema({
  name: String,
  companyId: String
}, { timestamps: true });

module.exports = mongoose.model('Team', TeamSchema);


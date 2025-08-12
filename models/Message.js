// models/Message.js
const mongoose = require('mongoose');

const MessageSchema = new mongoose.Schema({
  wa_id: { type: String, required: true },
  name: { type: String, default: 'Unknown' },
  message: { type: String, default: '' }, // allow empty
  timestamp: { type: Date, default: Date.now },
  status: { type: String, default: 'sent' },
  meta_msg_id: { type: String, required: true },
  direction: { type: String, enum: ['in', 'out'], default: 'in' }
});

module.exports = mongoose.model('Message', MessageSchema);

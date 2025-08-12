// server.js
require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bodyParser = require('body-parser');

const Message = require('./models/Message');

const app = express();
app.use(cors());
app.use(bodyParser.json());

// ===== MongoDB Connection =====
const MONGO = process.env.MONGO_URI;
if (!MONGO) {
  console.error("❌ Set MONGO_URI in .env");
  process.exit(1);
}

mongoose.connect(MONGO, { useNewUrlParser: true, useUnifiedTopology: true })
  .then(() => console.log('✅ MongoDB connected'))
  .catch(err => { console.error(err); process.exit(1); });

// ===== Helper to extract message text =====
function extractMessageText(p) {
  if (p.message) return p.message;
  if (p.text && typeof p.text === 'string') return p.text;
  if (p.text && p.text.body) return p.text.body;
  if (p.messages && Array.isArray(p.messages) && p.messages.length > 0) {
    return p.messages[0].text?.body || p.messages[0].body || '';
  }
  return '';
}

// ===== Add a Contact =====
app.post('/add-contact', async (req, res) => {
  try {
    const { wa_id, name } = req.body;
    if (!wa_id || !name) {
      return res.status(400).send({ error: 'Missing wa_id or name' });
    }

    const msg = new Message({
      wa_id,
      name,
      message: '',
      timestamp: new Date(),
      status: 'new',
      meta_msg_id: Date.now().toString(),
      direction: 'in'
    });

    await msg.save();
    res.send({ ok: true, contact: { wa_id, name } });
  } catch (err) {
    console.error(err);
    res.status(500).send({ error: 'Server error' });
  }
});

// ===== Webhook Endpoint =====
app.post('/webhook', async (req, res) => {
  try {
    const p = req.body;
    if (!p) return res.status(400).send({ error: 'Empty payload' });

    // Status update payload
    if (p.status && p.meta_msg_id) {
      const updated = await Message.findOneAndUpdate(
        { meta_msg_id: p.meta_msg_id },
        { status: p.status, timestamp: p.timestamp ? new Date(p.timestamp) : undefined },
        { new: true }
      );
      return res.send({ ok: true, updated: !!updated });
    }

    // New message payload
    const msg = new Message({
      wa_id: p.wa_id || p.from || p.number,
      name: p.name || p.sender_name || p.profile?.name || p.wa_id || 'Unknown',
      message: extractMessageText(p),
      timestamp: p.timestamp ? new Date(p.timestamp) : new Date(),
      status: p.status || 'sent',
      meta_msg_id: p.meta_msg_id || (Date.now().toString() + Math.random().toString(36).slice(2)),
      direction: p.direction || (p.from ? 'in' : 'out')
    });

    await msg.save();
    res.send({ ok: true, type: 'message', insertedId: msg._id });
  } catch (err) {
    console.error(err);
    res.status(500).send({ error: 'Server error' });
  }
});

// ===== List Conversations =====
app.get('/conversations', async (req, res) => {
  try {
    const convs = await Message.aggregate([
      { $sort: { timestamp: -1 } },
      {
        $group: {
          _id: "$wa_id",
          name: { $first: "$name" },
          lastMessage: { $first: "$message" },
          lastTimestamp: { $first: "$timestamp" }
        }
      },
      { $sort: { lastTimestamp: -1 } }
    ]);
    res.send(convs);
  } catch (err) {
    console.error(err);
    res.status(500).send({ error: 'Server error' });
  }
});

// ===== Messages for a Conversation =====
app.get('/messages/:wa_id', async (req, res) => {
  try {
    const msgs = await Message.find({ wa_id: req.params.wa_id })
                              .sort({ timestamp: 1 })
                              .lean();
    res.send(msgs);
  } catch (err) {
    console.error(err);
    res.status(500).send({ error: 'Server error' });
  }
});

// ===== Send Outgoing Message =====
app.post('/send', async (req, res) => {
  try {
    const { wa_id, name, message } = req.body;
    if (!wa_id || !message) {
      return res.status(400).send({ error: 'Missing wa_id or message' });
    }

    const msg = new Message({
      wa_id,
      name: name || 'You',
      message,
      timestamp: new Date(),
      status: 'sent',
      meta_msg_id: Date.now().toString(),
      direction: 'out'
    });

    await msg.save();
    res.send({ ok: true, insertedId: msg._id, msg });
  } catch (err) {
    console.error(err);
    res.status(500).send({ error: 'Server error' });
  }
});

// ===== Start Server =====
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 Backend running on port ${PORT}`));

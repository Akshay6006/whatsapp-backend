require('dotenv').config();
const mongoose = require('mongoose');
const Message = require('./models/Message');

mongoose.connect(process.env.MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true })
  .then(async () => {
    await Message.deleteMany({});
    console.log("✅ All old messages deleted");
    process.exit();
  })
  .catch(err => {
    console.error("❌ DB connection error", err);
    process.exit(1);
  });

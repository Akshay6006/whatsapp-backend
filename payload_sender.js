// payload_sender.js
const fs = require('fs');
const path = require('path');
const fetch = require('node-fetch');

const FOLDER = path.join(__dirname, 'sample_payloads');
const URL = process.env.WEBHOOK_URL || 'http://localhost:5000/webhook';

async function sendFile(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  let payload;
  try {
    payload = JSON.parse(raw);
  } catch(err) {
    console.error('Invalid JSON:', filePath);
    return;
  }
  try {
    const res = await fetch(URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const json = await res.json();
    console.log(path.basename(filePath), '->', json);
  } catch (err) {
    console.error('Failed to send', filePath, err.message);
  }
}

async function main(){
  const files = fs.readdirSync(FOLDER).filter(f => f.endsWith('.json'));
  for (const f of files) {
    await sendFile(path.join(FOLDER, f));
    await new Promise(r => setTimeout(r, 150)); // small delay
  }
  console.log('All done.');
}

main();

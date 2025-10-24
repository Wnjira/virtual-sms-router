const express = require('express');
const bodyParser = require('body-parser');
const fs = require('fs');
const path = require('path');
const axios = require('axios');

const app = express();
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

const PORT = process.env.PORT || 3000;
const AT_USERNAME = process.env.AT_USERNAME || 'sandbox';
const AT_API_KEY = process.env.AT_API_KEY || '';
const AT_WEBHOOK_TOKEN = process.env.AT_WEBHOOK_TOKEN || '';

const MESSAGES_FILE = path.join(__dirname, 'messages.json');
const NUMBERS_FILE = path.join(__dirname, 'numbers.json');

function readJSON(file, defaultVal){
  try{
    if (!fs.existsSync(file)) { fs.writeFileSync(file, JSON.stringify(defaultVal, null,2)); return defaultVal; }
    const txt = fs.readFileSync(file,'utf8')||'[]';
    return JSON.parse(txt);
  }catch(e){
    console.error('readJSON error', e);
    return defaultVal;
  }
}
function writeJSON(file, obj){
  fs.writeFileSync(file, JSON.stringify(obj, null, 2));
}

let messages = readJSON(MESSAGES_FILE, []);
let numbers = readJSON(NUMBERS_FILE, []);

function generateVirtualNumber(){
  const suffix = Math.floor(1000000 + Math.random()*9000000);
  return '+2547' + String(suffix);
}

async function sendViaAT(to, message, from){
  if(!AT_API_KEY || !AT_USERNAME) throw new Error('AT credentials not set');
  const params = new URLSearchParams({
    username: AT_USERNAME,
    to,
    message,
    from: from || undefined
  });
  const res = await axios.post('https://api.sandbox.africastalking.com/version1/messaging', params.toString(), {
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'apiKey': AT_API_KEY
    },
    timeout: 15000
  });
  return res.data;
}

// Basic webhook token check: either x-at-token header or ?token=
function validateATWebhook(req){
  if(!AT_WEBHOOK_TOKEN) return true; // no token required
  const header = req.headers['x-at-token'];
  const q = req.query.token;
  return header === AT_WEBHOOK_TOKEN || q === AT_WEBHOOK_TOKEN;
}

// Routes

app.get('/', (req,res) => res.sendFile(path.join(__dirname,'public','index.html')));

// Dashboard page
app.get('/sms-router', (req,res) => {
  res.sendFile(path.join(__dirname,'public','index.html'));
});

// Generate virtual number
app.post('/api/generate', (req,res) => {
  const virtual = generateVirtualNumber();
  const rec = { id: Date.now().toString(), virtual, provider_number: null, real_number: null, created_at: new Date().toISOString() };
  numbers.unshift(rec);
  writeJSON(NUMBERS_FILE, numbers);
  res.json({ success: true, number: rec });
});

// Link virtual -> real
app.post('/api/link', (req,res) => {
  const { virtual, real } = req.body;
  if(!virtual || !real) return res.status(400).json({ success:false, error:'virtual and real required' });
  const row = numbers.find(n => n.virtual === virtual);
  if(!row) return res.status(404).json({ success:false, error:'virtual not found' });
  row.real_number = real;
  writeJSON(NUMBERS_FILE, numbers);
  res.json({ success:true, mapping: row });
});

// Get mappings
app.get('/api/mappings', (req,res) => {
  res.json({ success:true, numbers });
});

// Get messages
app.get('/api/messages', (req,res) => {
  res.json({ success:true, messages });
});

// Manual send
app.post('/api/send', async (req,res) => {
  try{
    const { to, message } = req.body;
    if(!to || !message) return res.status(400).json({ success:false, error:'to & message required' });
    const result = await sendViaAT(to, message);
    res.json({ success:true, result });
  }catch(e){
    console.error('send error', e.message || e);
    res.status(500).json({ success:false, error: (e.response && e.response.data) ? e.response.data : e.message });
  }
});

// Webhook from Africa's Talking
app.post('/api/webhook/africastalking', async (req,res) => {
  try{
    if(!validateATWebhook(req)) return res.status(403).send('Invalid token');
    // AT may post different shapes; try common keys
    const from = req.body.from || req.body.From || req.body.sender || req.body.Sender;
    const to = req.body.to || req.body.To || req.body.receiver || req.body.to_number;
    const text = req.body.text || req.body.body || req.body.message || req.body.Body;
    if(!from || !to || !text){
      // Accept and log raw body
      console.warn('webhook missing fields', req.body);
      return res.status(400).json({ success:false, error:'missing fields' });
    }
    const msg = { id: Date.now().toString(), from, to, text, provider:'africastalking', received_at: new Date().toISOString() };
    messages.unshift(msg);
    writeJSON(MESSAGES_FILE, messages);
    console.log('Received message saved', msg);

    // Auto-forward if linked
    const mapping = numbers.find(n => n.virtual === to || n.provider_number === to);
    if(mapping && mapping.real_number){
      const forwardText = `[Virtual:${mapping.virtual}] From:${from} — ${text}`;
      try{
        const sendRes = await sendViaAT(mapping.real_number, forwardText, mapping.virtual);
        console.log('Forwarded message via AT', sendRes);
        // record forwarded message
        messages.unshift({ id: Date.now().toString(), from:mapping.virtual, to:mapping.real_number, text:forwardText, provider:'forwarded', received_at:new Date().toISOString() });
        writeJSON(MESSAGES_FILE, messages);
      }catch(e){
        console.error('Forward error', e.message || e);
      }
    }

    res.json({ success:true });
  }catch(e){
    console.error('webhook handler error', e);
    res.status(500).json({ success:false, error: e.message });
  }
});

app.listen(PORT, () => {
  console.log(`Virtual SMS Router listening on port ${PORT}`);
});
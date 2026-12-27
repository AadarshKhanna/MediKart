const express = require('express');
const { timingSafeEqual } = require('node:crypto');
const path = require('node:path');
const prediction = require('./routes/predictRoute');

const token = process.env.STAGING_TEST_TOKEN;
if (!token || token.length < 32) throw new Error('A staging-only test token is required');
const expected = Buffer.from(token);
const app = express();
const port = Number(process.env.PORT) || 10000;
let active = false;
let attempts = 0;
let day = new Date().toISOString().slice(0,10);
let lastRequest = 0;
app.disable('x-powered-by');
app.get('/health', (req, res) => res.json({status: 'ok'}));
const ui = path.join(__dirname,'staging-ui','dist');
app.use('/assets', express.static(path.join(ui,'assets')));
app.get(['/', '/landing', '/home', '/skin_detection', '/user'], (req,res) => {
  res.set('Cache-Control','no-store');
  res.sendFile(path.join(ui,'index.html'));
});
app.post('/demo/predict', async (req,res) => {
  if (req.get('X-Demo-Request') !== 'synthetic') return res.status(400).json({error:'Only fixed synthetic tests are supported.'});
  const today = new Date().toISOString().slice(0,10);
  if (today !== day) { day = today; attempts = 0; }
  if (active || Date.now() - lastRequest < 3000) return res.status(429).json({error:'A test is in progress or just finished. Try again in a few seconds.'});
  if (attempts >= 30) return res.status(429).json({error:'The daily synthetic test limit has been reached.'});
  active = true;
  lastRequest = Date.now();
  attempts += 1;
  try {
    const sample = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNgYGAAAAAEAAH2FzhVAAAAAElFTkSuQmCC','base64');
    const form = new FormData();
    form.append('image',new Blob([sample], {type:'image/png'}),'synthetic.png');
    const response = await fetch('http://127.0.0.1:'+port+'/api/predict',{method:'POST',headers:{'X-Staging-Test-Token':token},body:form,signal:AbortSignal.timeout(65000)});
    res.status(response.status).json(await response.json());
  } catch {
    res.status(502).json({error:'The staging prediction could not finish.'});
  } finally { active=false; }
});
app.use('/api', (req, res, next) => {
  const actual = Buffer.from(req.get('X-Staging-Test-Token') || '');
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return res.sendStatus(401);
  next();
}, prediction);
app.use((req,res) => res.sendStatus(404));
app.listen(port, '0.0.0.0', () => console.log('Prediction staging service ready'));

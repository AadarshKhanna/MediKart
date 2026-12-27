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
const maxBytes = 5 * 1024 * 1024;
const origin = 'https://medikart-prediction-staging-20261227.onrender.com';
const types = new Set(['image/png','image/jpeg','image/webp']);
const readImage = express.raw({type: () => true, limit: maxBytes, inflate: false});
app.post('/demo/predict', (req,res) => {
  res.set('Cache-Control','no-store');
  if (req.get('Origin') !== origin || req.get('X-Demo-Request') !== 'consented-image') return res.status(403).json({error:'Open the staging website and consent before submitting.'});
  const type = req.get('Content-Type');
  if (!types.has(type)) return res.status(415).json({error:'Choose a PNG, JPEG or WebP image.'});
  if (Number(req.get('Content-Length')) > maxBytes) return res.status(413).json({error:'Image must be no larger than 5 MiB.'});
  const today = new Date().toISOString().slice(0,10);
  if (today !== day) { day = today; attempts = 0; }
  if (active || Date.now() - lastRequest < 3000) return res.status(429).json({error:'A test is in progress or just finished. Try again in a few seconds.'});
  if (attempts >= 30) return res.status(429).json({error:'The daily prediction test limit has been reached.'});
  active = true;
  lastRequest = Date.now();
  attempts += 1;
  req.setTimeout(15000, () => req.destroy());
  readImage(req,res,async error => {
  try {
    if (error || !Buffer.isBuffer(req.body) || !req.body.length) {
      const status = error?.status === 413 ? 413 : 400;
      return res.status(status).json({error:status === 413 ? 'Image must be no larger than 5 MiB.' : 'Provide one valid image.'});
    }
    req.setTimeout(75000);
    const image = req.body;
    const signature = type === 'image/png' ? image.length >= 8 && image.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')) : type === 'image/jpeg' ? image.length >= 3 && image[0] === 255 && image[1] === 216 && image[2] === 255 : image.length >= 12 && image.toString('ascii',0,4) === 'RIFF' && image.toString('ascii',8,12) === 'WEBP';
    if (!signature) return res.status(400).json({error:'The file is not a valid image of the selected type.'});
    const form = new FormData();
    form.append('image',new Blob([image], {type}),'upload');
    const response = await fetch('http://127.0.0.1:'+port+'/api/predict',{method:'POST',headers:{'X-Staging-Test-Token':token},body:form,signal:AbortSignal.timeout(65000)});
    res.status(response.status).json(await response.json());
  } catch {
    res.status(502).json({error:'The staging prediction could not finish.'});
  } finally { req.body = undefined; active=false; }
  });
});
app.use('/api', (req, res, next) => {
  const actual = Buffer.from(req.get('X-Staging-Test-Token') || '');
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return res.sendStatus(401);
  next();
}, prediction);
app.use((req,res) => res.sendStatus(404));
const server = app.listen(port, '0.0.0.0', () => console.log('Prediction staging service ready'));
server.requestTimeout = 25000;
server.headersTimeout = 10000;

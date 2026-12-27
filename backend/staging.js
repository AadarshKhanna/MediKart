const express = require('express');
const { timingSafeEqual } = require('node:crypto');
const prediction = require('./routes/predictRoute');

const token = process.env.STAGING_TEST_TOKEN;
if (!token || token.length < 32) throw new Error('A staging-only test token is required');
const expected = Buffer.from(token);
const app = express();
app.disable('x-powered-by');
app.get('/health', (req, res) => res.json({status: 'ok'}));
app.use('/api', (req, res, next) => {
  const actual = Buffer.from(req.get('X-Staging-Test-Token') || '');
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return res.sendStatus(401);
  next();
}, prediction);
app.use((req,res) => res.sendStatus(404));
app.listen(Number(process.env.PORT) || 10000, '0.0.0.0', () => console.log('Prediction staging service ready'));

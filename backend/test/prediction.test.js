const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const prediction = require('../routes/predictRoute');
let server;
let url;

before(async () => {
  const app = express();
  app.use('/api', prediction);
  await new Promise(resolve => { server = app.listen(0, '127.0.0.1', resolve); });
  url = 'http://127.0.0.1:' + server.address().port + '/api/predict';
});
after(() => new Promise(resolve => server.close(resolve)));
function form(data, name = 'sample.png') {
  const body = new FormData();
  body.append('image', new Blob([data], {type: 'image/png'}), name);
  return body;
}
test('returns the established response for a synthetic image', async () => {
  const image = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNgYGAAAAAEAAH2FzhVAAAAAElFTkSuQmCC', 'base64');
  const response = await fetch(url, {method: 'POST', body: form(image)});
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(typeof body.disease, 'string');
  assert.ok(body.confidence >= 0 && body.confidence <= 1);
  assert.match(body.suggestion, /not a medical diagnosis/i);
});
test('missing, corrupt and oversized images return client errors', async () => {
  const missing = await fetch(url, {method: 'POST', body: new FormData()});
  assert.equal(missing.status, 400);
  const corrupt = await fetch(url, {method: 'POST', body: form(new Uint8Array([1,2,3]))});
  assert.equal(corrupt.status, 400);
  const oversized = await fetch(url, {method: 'POST', body: form(new Uint8Array(5*1024*1024 + 1))});
  assert.equal(oversized.status, 413);
});

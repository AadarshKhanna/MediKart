const express = require('express');
const multer = require('multer');
const { spawn } = require('node:child_process');
const path = require('node:path');

const router = express.Router();
const root = path.join(__dirname, '..');
const python = process.env.PREDICT_PYTHON || path.join(root, '.python-runtime', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
const script = path.join(root, 'app/model/predict.py');
const upload = multer({ storage: multer.memoryStorage(), limits: {fileSize: 5 * 1024 * 1024, files: 1, fields: 0} }).single('image');
let busy = false;

router.post('/predict', (req, res) => {
  if (busy) return res.status(503).json({error: 'Prediction service busy. Please retry shortly.'});
  busy = true;
  upload(req, res, (error) => {
    if (error || !req.file) {
      busy = false;
      return res.status(error?.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({error: 'Provide one image no larger than 5 MB.'});
    }
    const child = spawn(python, [script], {cwd: root, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true});
    let stdout = '';
    let timedOut = false;
    let processError = false;
    const timeout = setTimeout(() => { timedOut = true; child.kill('SIGKILL'); }, 60000);
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', chunk => {
      stdout += chunk;
      if (stdout.length > 4096) { processError = true; child.kill('SIGKILL'); }
    });
    child.stderr.resume();
    child.stdin.on('error', () => {});
    child.on('error', () => { processError = true; });
    child.on('close', code => {
      clearTimeout(timeout);
      busy = false;
      if (res.destroyed || res.writableEnded) return;
      if (timedOut) return res.status(504).json({error: 'Prediction timed out. Please retry.'});
      if (processError || code !== 0) {
        return res.status(code === 2 && !processError ? 400 : 500).json({error: code === 2 && !processError ? 'Invalid or unsupported image.' : 'Prediction service unavailable.'});
      }
      try {
        const prediction = JSON.parse(stdout);
        if (typeof prediction.disease !== 'string' || !Number.isFinite(prediction.confidence) || typeof prediction.suggestion !== 'string') throw new Error('Invalid output');
        res.json(prediction);
      } catch {
        res.status(500).json({error: 'Prediction service returned invalid output.'});
      }
    });
    child.stdin.end(req.file.buffer);
  });
});
module.exports = router;

const { spawnSync } = require('node:child_process');
const path = require('node:path');
const python = process.env.PYTHON_BIN || (process.platform === 'win32' ? 'python' : 'python3');
const result = spawnSync(python, [path.join(__dirname, 'prepare_model.py')], { stdio: 'inherit' });
if (result.error) console.error('Unable to start Python:', result.error.message);
process.exit(result.status ?? 1);

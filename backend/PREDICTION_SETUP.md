# Image classification runtime

The existing H5 model remains the source of truth. During `npm install`, the postinstall step creates an isolated Python runtime, exports the H5 model to float32 LiteRT in a temporary build environment, verifies the conversion on synthetic arrays, then runs a synthetic-image self-test. TensorFlow is only used during build, not by the running web service.

## Local / Render Node runtime

- Install Python 3.11 or 3.12 with `venv` and pip, and Node 20 or newer.
- Run from `backend/`: `npm install`, then `npm test`, then `npm start`.
- If Python is not available as `python3` (or `python` on Windows), set `PYTHON_BIN` to the appropriate executable for the build. The generated runtime stays in `.python-runtime`.
- Render's Node service should use root directory `backend/`, build command `npm install`, and start command `npm start`. Confirm the Python version and venv availability on the build image before promoting. If the Node build image cannot supply Python 3.11/3.12 with venv, use a Docker image containing the supported Python and Node runtimes; do not deploy an untested build.
- No extra service, GPU, or live production data is required for the model tests. Build-time package installation and conversion need sufficient memory and pipeline time.

The existing frontend contract remains `POST /api/predict` with multipart field `image`. The API accepts one JPEG, PNG or WebP of up to 5 MiB, returns the existing disease/confidence/suggestion fields, and does not retain the uploaded image. Concurrent requests receive a retryable 503 to limit memory. A single model score is not a medical diagnosis.

The original H5 model is unchanged; the generated TFLite artifact and local Python environment are ignored by Git.

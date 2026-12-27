"""Prepare the CPU-only inference model during the backend build."""
import os
import pathlib
import subprocess
import sys
import tempfile
import venv

ROOT = pathlib.Path(__file__).resolve().parents[1]
if sys.version_info[:2] not in {(3, 11), (3, 12)}:
    raise SystemExit("Model build requires Python 3.11 or 3.12; set PYTHON_BIN accordingly.")

def interpreter(directory):
    return directory / ("Scripts/python.exe" if os.name == "nt" else "bin/python")

def setup(directory, requirements):
    venv.EnvBuilder(with_pip=True).create(directory)
    python = interpreter(directory)
    subprocess.run([str(python), "-m", "pip", "install", "-r", str(ROOT / requirements)], check=True)
    return python

runtime = setup(ROOT / ".python-runtime", "requirements.txt")
with tempfile.TemporaryDirectory(prefix="medikart-model-") as directory:
    build_dir = pathlib.Path(directory) / "build"
    build_python = setup(build_dir, "requirements-build.txt")
    subprocess.run([str(build_python), str(ROOT / "scripts/convert_model.py")], check=True)
subprocess.run([str(runtime), str(ROOT / "app/model/predict.py"), "--self-test"], check=True)

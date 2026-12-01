#!/bin/sh
# Fetches the engine and installs dependencies into .venv (Python 3.12 recommended).
set -e
cd "$(dirname "$0")"
git submodule update --init
"${PYTHON:-python3}" -m venv .venv
.venv/bin/pip install torch torchvision torchaudio
.venv/bin/pip install -r engine/requirements.txt
echo "Done. Add model files (see README), then ./run.sh"

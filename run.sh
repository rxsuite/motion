#!/bin/sh
# Starts the engine with Motion Studio loaded: http://127.0.0.1:8188/motion
cd "$(dirname "$0")" || exit 1
PY=.venv/bin/python
[ -x "$PY" ] || PY=python3
exec "$PY" engine/main.py --extra-model-paths-config "$PWD/motion_paths.yaml" "$@"

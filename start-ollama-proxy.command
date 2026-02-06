#!/bin/bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

PORT="${1:-11435}"

echo "Starting Ollama proxy on http://127.0.0.1:${PORT} ..."
echo "Press Ctrl+C to stop."
echo ""

python3 "$SCRIPT_DIR/ollama-proxy.py" "$PORT"

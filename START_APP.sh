#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="${SCRIPT_DIR}/app"
PORT=4173
FORCE_BUILD=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --build|-b)
      FORCE_BUILD=1
      shift
      ;;
    --port|-p)
      PORT="$2"
      shift 2
      ;;
    --help|-h)
      echo "Usage: ./START_APP.sh [--build] [--port PORT]"
      echo "  --build, -b    Force a fresh production build before starting"
      echo "  --port,  -p    Port to serve on (default: 4173)"
      exit 0
      ;;
    *)
      echo "Unknown option: $1"
      exit 1
      ;;
  esac
done

if ! command -v node >/dev/null 2>&1; then
  echo "Error: Node.js is required to run Mightboard Games locally."
  echo "Tip: You can also open https://zowper.github.io/mightboard/ directly with zero setup!"
  echo "Or install Node.js 20+ from https://nodejs.org/ and re-run ./START_APP.sh"
  exit 1
fi

cd "$APP_DIR"

if [[ ! -d "node_modules" ]]; then
  echo "Installing Mightboard Games dependencies..."
  npm install
fi

if [[ "$FORCE_BUILD" -eq 1 || ! -d "dist" ]]; then
  echo "Building Mightboard Games (production bundle)..."
  npm run build
fi

# Detect primary local LAN IP so phones/tablets on home Wi-Fi can join right away
LAN_IP=""
if command -v hostname >/dev/null 2>&1; then
  LAN_IP="$(hostname -I 2>/dev/null | awk '{print $1}' || true)"
fi
if [[ -z "$LAN_IP" ]] && command -v ip >/dev/null 2>&1; then
  LAN_IP="$(ip route get 1.1.1.1 2>/dev/null | awk '{for(i=1;i<=NF;i++) if($i=="src") print $(i+1)}' | head -n1 || true)"
fi

echo ""
echo "=================================================================="
echo "       Mightboard Games — Melinda's Whiteboard Party Box          "
echo "=================================================================="
echo "  Live Hosted PWA:          https://zowper.github.io/mightboard/"
echo "  Local (this computer):    http://localhost:${PORT}/"
if [[ -n "$LAN_IP" ]]; then
  echo "  Phones & Tablets (Wi-Fi): http://${LAN_IP}:${PORT}/"
else
  echo "  Phones & Tablets (Wi-Fi): Open this computer's local IP on port ${PORT}"
fi
echo ""
echo "  Tip: On iPhone/Android, tap Share -> Add to Home Screen for"
echo "       full-screen offline game-night mode!"
echo "  Press Ctrl+C to stop the server."
echo "=================================================================="
echo ""

exec npx vite preview --host 0.0.0.0 --port "$PORT"

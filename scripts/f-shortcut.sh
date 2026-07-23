#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# f_internship — shortcut relay script
# Called by Hyprland keybinds. Sends a command to the Electron app's local
# HTTP command server (port 47891).
#
# Usage:  f-shortcut.sh <action>
#
# Actions:
#   move-up | move-down | move-left | move-right
#   toggle-visibility | toggle-click-through
#   nav-prev | nav-next
#   scroll-up | scroll-down
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

ACTION="${1:-}"
PORT=47891

if [[ -z "$ACTION" ]]; then
  echo "Usage: $0 <action>" >&2
  exit 1
fi

# Fire-and-forget: don't block the keybind if the app isn't running
curl --silent --max-time 0.5 \
  --request POST \
  --header "Content-Type: application/json" \
  --data "{\"action\":\"${ACTION}\"}" \
  "http://127.0.0.1:${PORT}" \
  >/dev/null 2>&1 || true

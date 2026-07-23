#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# f_internship — launcher script
# Auto-detects compositor (Hyprland, KDE Wayland, KDE X11, generic X11)
# and sets the correct environment variables before starting Electron.
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

cd "$REPO_DIR"

# ── Detect compositor ─────────────────────────────────────────────────────────
IS_WAYLAND=false
IS_KDE=false
IS_HYPRLAND=false

[[ -n "${WAYLAND_DISPLAY:-}" || "${XDG_SESSION_TYPE:-}" == "wayland" ]] && IS_WAYLAND=true
[[ "${XDG_CURRENT_DESKTOP:-}" == "KDE" || "${DESKTOP_SESSION:-}" == "plasma" ]]  && IS_KDE=true
[[ -n "${HYPRLAND_INSTANCE_SIGNATURE:-}" || "${XDG_CURRENT_DESKTOP:-}" == "Hyprland" ]] && IS_HYPRLAND=true

echo "[f_internship] Compositor: Hyprland=$IS_HYPRLAND  KDE=$IS_KDE  Wayland=$IS_WAYLAND"

# ── Environment setup ─────────────────────────────────────────────────────────

# Force Ozone (Wayland native rendering) on any Wayland session
if [[ "$IS_WAYLAND" == "true" ]]; then
  export ELECTRON_OZONE_PLATFORM_HINT=auto
fi

# On KDE Plasma, set the app ID so xdg-desktop-portal-kde grants portal access
if [[ "$IS_KDE" == "true" ]]; then
  export XDG_CURRENT_DESKTOP=KDE
fi

# ── Launch ────────────────────────────────────────────────────────────────────
exec npm run app --prefix "$REPO_DIR"

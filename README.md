# f_aiinterviews

# I do not support any form of cheating. This was simply built to see if i can build it or not. I am a firm believer in "git gud" for stuff in my life.

> A glassmorphic, always-on-top desktop overlay for AI-assisted internship interviews.  
> Built with **Electron + React + TypeScript + Vite**.  
> Designed to sit transparently over your screen — visible to you, invisible to screen share.

---

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Running the App](#running-the-app)
  - [Auto-detect (recommended)](#auto-detect-recommended)
  - [Hyprland](#hyprland)
  - [KDE Plasma — Wayland](#kde-plasma--wayland)
  - [KDE Plasma — X11](#kde-plasma--x11)
  - [Generic X11](#generic-x11)
- [Keyboard Shortcuts](#keyboard-shortcuts)
  - [How shortcuts work per compositor](#how-shortcuts-work-per-compositor)
- [Hyprland Config](#hyprland-config)
  - [Keybinds](#keybinds)
  - [Window Rules](#window-rules)
- [KDE Plasma Config](#kde-plasma-config)
- [Transparency & Click-through](#transparency--click-through)
- [App Views](#app-views)
- [Architecture](#architecture)
- [Building for Production](#building-for-production)
- [Troubleshooting](#troubleshooting)

---

## Overview

`f_internship` is a frameless, transparent Electron overlay that floats above all other windows. It takes up **less than 50% of your screen** (≈40% width × 70% height) and supports full click-through mode, meaning when enabled, your mouse interacts with the apps underneath as if the overlay wasn't there.

The layout mirrors a clean dark-mode sidebar + content panel design, with views for session management, AI context, history, settings, and help.

---

## Features

- **Always-on-top** transparent overlay — sits above any window without blocking interaction
- **Click-through mode** — toggle with `Ctrl+M`, mouse events pass to apps behind the overlay
- **Keyboard-driven window movement** — reposition without touching your mouse
- **Adjustable transparency** — slider in Settings (10%–100%)
- **Sidebar navigation** — Home, AI Context, History, Settings, Feedback, Help
- **Works on Hyprland, KDE Plasma (X11 + Wayland), and generic X11**
- **HTTP command server** on `localhost:47891` for compositor-native keybind integration (Hyprland fallback)

---

## Project Structure

```
f_internship/
├── electron/
│   ├── main.cjs            # Electron main process — window, shortcuts, HTTP server
│   └── preload.cjs         # Context bridge — exposes safe IPC APIs to renderer
├── src/
│   ├── App.tsx             # React app — all views and UI logic
│   ├── App.css             # Full design system (dark theme, sidebar, typography)
│   ├── index.css           # Root reset (transparent background)
│   └── main.tsx            # React entry point
├── scripts/
│   ├── f-shortcut.sh       # Relay script — called by Hyprland keybinds
│   └── launch.sh           # Smart launcher — auto-detects compositor
├── hyprland-shortcuts.conf # Drop-in Hyprland keybind + window rule config
├── f_internship.desktop    # .desktop entry for KDE portal recognition
├── index.html              # Vite HTML entry
├── package.json
├── vite.config.ts
└── tsconfig.json
```

---

## Prerequisites

| Dependency | Version | Notes |
|------------|---------|-------|
| Node.js | ≥ 18 | |
| npm | ≥ 9 | |
| curl | any | Required for Hyprland keybind relay |
| Electron | 43+ | Installed via npm |

---

## Installation

```bash
git clone <your-repo-url> f_internship
cd f_internship
npm install
```

---

## Running the App

### Auto-detect (recommended)

The smart launcher script detects your compositor and sets the correct env vars automatically:

```bash
./scripts/launch.sh
```

Or use npm directly — it will auto-detect on the main process side:

```bash
npm run app
```

### Hyprland

```bash
npm run app:hyprland
```

Sets `ELECTRON_OZONE_PLATFORM_HINT=auto` for native Wayland rendering.  
Keyboard shortcuts are handled by **Hyprland keybinds → curl → HTTP server** (not xdg-portal).  
See [Hyprland Config](#hyprland-config) below.

### KDE Plasma — Wayland

```bash
npm run app:kde
```

Sets both `ELECTRON_OZONE_PLATFORM_HINT=auto` and `XDG_CURRENT_DESKTOP=KDE`.  
Shortcuts work via `xdg-desktop-portal-kde`. Requires the `.desktop` file to be installed first — see [KDE Plasma Config](#kde-plasma-config).

### KDE Plasma — X11

```bash
npm run app:x11
```

Native `globalShortcut` works out of the box on X11. No extra setup.

### Generic X11

```bash
npm run app:x11
# or
npm run app
```

---

## Keyboard Shortcuts

| Action | Shortcut |
|--------|----------|
| Move window up | `Ctrl + ↑` |
| Move window down | `Ctrl + ↓` |
| Move window left | `Ctrl + ←` |
| Move window right | `Ctrl + →` |
| Toggle visibility (hide/show) | `Ctrl + \` |
| Toggle click-through | `Ctrl + M` |
| Previous response | `Ctrl + [` |
| Next response | `Ctrl + ]` |
| Scroll response up | `Ctrl + Shift + ↑` |
| Scroll response down | `Ctrl + Shift + ↓` |

All shortcuts are also listed in **Settings → Keyboard Shortcuts** and the **Help** view inside the app.

### How shortcuts work per compositor

```
X11 (any DE)       → Electron globalShortcut   works natively, zero config
KDE Wayland        → xdg-desktop-portal-kde    needs .desktop file installed (one-time)
Hyprland           → hyprland.conf keybinds    curl → localhost:47891 command server
                     (bypasses broken xdg-portal on Hyprland completely)
```

---

## Hyprland Config

### Step 1 — Install keybinds

```bash
cp hyprland-shortcuts.conf ~/.config/hypr/f_internship.conf
```

Add this line anywhere in `~/.config/hypr/hyprland.conf`:

```ini
source = ~/.config/hypr/f_internship.conf
```

Reload Hyprland:

```bash
hyprctl reload
```

### Step 2 — Verify the script path

Open `~/.config/hypr/f_internship.conf` and confirm `$f_internship_script` points to the correct absolute path:

```ini
$f_internship_script = /home/nitir505/Ritin/aiinterviewsucks/scripts/f-shortcut.sh
```

Update this if you moved the repo.

### Step 3 — Make sure `curl` is installed

```bash
# Arch / Manjaro
sudo pacman -S curl

# Ubuntu / Debian
sudo apt install curl
```

### Keybinds

The snippet registers the following in Hyprland:

```ini
bind = CTRL, Up,            exec, $f_internship_script move-up
bind = CTRL, Down,          exec, $f_internship_script move-down
bind = CTRL, Left,          exec, $f_internship_script move-left
bind = CTRL, Right,         exec, $f_internship_script move-right
bind = CTRL, backslash,     exec, $f_internship_script toggle-visibility
bind = CTRL, M,             exec, $f_internship_script toggle-click-through
bind = CTRL, bracketleft,   exec, $f_internship_script nav-prev
bind = CTRL, bracketright,  exec, $f_internship_script nav-next
bind = CTRL SHIFT, Up,      exec, $f_internship_script scroll-up
bind = CTRL SHIFT, Down,    exec, $f_internship_script scroll-down
```

### Window Rules

The snippet also applies these window rules automatically:

```ini
windowrule = float,    title:^(f_internship)$
windowrule = pin,      title:^(f_internship)$
windowrule = noblur,   title:^(f_internship)$
windowrule = noshadow, title:^(f_internship)$
windowrule = noborder, title:^(f_internship)$
windowrule = nofocus,  title:^(f_internship)$
```

To hide the window from screen capture (e.g. OBS, screen share), uncomment:

```ini
windowrule = noscreenshare, title:^(f_internship)$
```

---

## KDE Plasma Config

### Wayland — one-time setup

KDE's `xdg-desktop-portal-kde` requires a registered `.desktop` entry before it will grant global shortcut access.

```bash
cp f_internship.desktop ~/.local/share/applications/
update-desktop-database ~/.local/share/applications/
```

Then run the app:

```bash
npm run app:kde
```

On first launch KDE may display a **"Grant shortcut access?"** dialog. Click **Allow**. After that, all `Ctrl+` shortcuts work natively.

### X11 — no setup needed

```bash
npm run app:x11
```

---

## Transparency & Click-through

### Transparency

Open **Settings** in the sidebar → drag the **Background Transparency** slider.  
Range: 10% (nearly invisible) → 100% (fully opaque).  
The setting applies immediately via `BrowserWindow.setOpacity()`.

### Click-through

| State | What happens |
|-------|-------------|
| OFF (default) | The overlay captures all mouse events normally |
| ON | Mouse events pass through the overlay to whatever app is behind it |

Toggle with:
- `Ctrl+M` keyboard shortcut
- The **mouse icon button** in the bottom of the sidebar

> **Tip:** Enable click-through before an interview screen share so you can interact with the interviewer's shared content while still reading the overlay.

---

## App Views

| View | Content |
|------|---------|
| **Home** | Session code input, Start Session button, API key / Local AI option cards |
| **AI Context** | Profile selector (Job Interview, Internship, Technical Screen, HR Round) + custom instructions textarea |
| **History** | Past session list (empty state until sessions are implemented) |
| **Settings** | Theme, transparency slider, font size slider, keyboard shortcut reference, Privacy & Data danger zone |
| **Feedback** | Placeholder for feedback/bug reports |
| **Help** | Full keyboard shortcut table + arrow key movement visual |

---

## Architecture

```
┌─────────────────────────────────────────────────────┐
│  Electron Main Process  (electron/main.cjs)         │
│                                                     │
│  ┌─────────────────┐   ┌───────────────────────┐   │
│  │  BrowserWindow  │   │  HTTP Command Server  │   │
│  │  ~40% × 70%     │   │  localhost : 47891    │   │
│  │  transparent    │   │  (Hyprland fallback)  │   │
│  │  alwaysOnTop    │   └──────────┬────────────┘   │
│  └────────┬────────┘              │                 │
│           │ IPC                   │ POST JSON        │
│  ┌────────▼────────┐              │                 │
│  │  preload.cjs    │   ┌──────────▼────────────┐   │
│  │  contextBridge  │   │  scripts/f-shortcut.sh│   │
│  └────────┬────────┘   │  (curl relay)         │   │
│           │            └──────────▲────────────┘   │
└───────────┼─────────────────────  │ ───────────────┘
            │                       │
  ┌─────────▼──────────┐   ┌────────┴──────────────┐
  │  React Renderer    │   │  Hyprland keybinds     │
  │  (src/App.tsx)     │   │  hyprland.conf bind =  │
  │  Vite dev server   │   │  CTRL, Up, exec, ...   │
  └────────────────────┘   └───────────────────────┘

  globalShortcut path (X11 / KDE Wayland):
  Electron → xdg-desktop-portal → OS keyboard hook
```

### Command server actions

The HTTP server on `:47891` accepts `POST /` with a JSON body:

```json
{ "action": "move-up" }
```

| Action | Effect |
|--------|--------|
| `move-up` / `move-down` / `move-left` / `move-right` | Move window by 40px |
| `toggle-visibility` | Hide or show window |
| `toggle-click-through` | Toggle mouse pass-through |
| `nav-prev` / `nav-next` | Navigate response history |
| `scroll-up` / `scroll-down` | Scroll response content |

---

## Building for Production

```bash
# Build the Vite bundle + run in Electron (production mode)
npm run app:prod

# Package as AppImage + .deb (Linux)
npm run dist

# Package as installer
npm run pack
```

Output is in `release/`.

---

## Troubleshooting

### Shortcuts not working on Hyprland

1. Make sure the app is running (`npm run app:hyprland`)
2. Verify `curl` is installed: `curl --version`
3. Test the relay manually:
   ```bash
   curl -s -X POST -H 'Content-Type: application/json' \
     -d '{"action":"toggle-visibility"}' \
     http://127.0.0.1:47891
   # should print: ok
   ```
4. Check the script path in `~/.config/hypr/f_internship.conf`
5. Reload Hyprland: `hyprctl reload`

### Shortcuts not working on KDE Wayland

1. Install the desktop entry (see [KDE Plasma Config](#kde-plasma-config))
2. Run with `npm run app:kde`
3. Look for a **portal permission dialog** on first launch — click Allow
4. If still failing, check if `xdg-desktop-portal-kde` is running:
   ```bash
   systemctl --user status xdg-desktop-portal-kde
   ```

### Window not transparent

- Ensure your compositor supports transparent windows
- On KDE: **System Settings → Display → Compositor** must be enabled
- On Hyprland: `decoration { blur { enabled = true } }` is not required but helps visually

### App appears on taskbar / is focusable unexpectedly

Add `windowrule = nofocus` in your Hyprland config (already included in `hyprland-shortcuts.conf`).  
On KDE, the window type is set to `frameless` which KDE respects.

### Port 47891 already in use

Another instance of the app is running. Kill it:
```bash
pkill -f "electron ."
```

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| UI Framework | React 18 + TypeScript |
| Build Tool | Vite 5 |
| Desktop Shell | Electron 43 |
| Icons | lucide-react |
| Font | Inter (Google Fonts) |
| Styling | Vanilla CSS |

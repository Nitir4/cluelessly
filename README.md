# f_aiinterviews

# I do not support any form of cheating. This was simply built to see if i can build it or not. I am a firm believer in "git gud" for stuff in my life.

> Desktop AI interview assistant built with Electron, React, TypeScript, and Vite.

## Overview

This app opens as a transparent Electron window with a React/Lit-based renderer, local storage for preferences and session history, and AI provider integrations in the main process and renderer utilities.

On Linux, the app forces X11/XWayland at startup so Electron shortcuts and window positioning behave more reliably on Wayland desktops.

## Project Structure

```text
.
├── forge.config.js
├── install-desktop.sh
├── f_internship.desktop
├── entitlements.plist
├── index.html
├── package.json
├── src/
│   ├── index.js            # Electron main process
│   ├── preload.js          # Preload bridge
│   ├── storage.js          # Local config, credentials, preferences, history
│   ├── main.tsx            # React entry point
│   ├── App.tsx
│   ├── App.css
│   ├── index.css
│   ├── components/
│   ├── utils/
│   └── assets/
├── tsconfig.json
├── tsconfig.node.json
└── vite.config.ts
```

## Requirements

- Node.js 18 or newer
- npm 9 or newer
- Electron dependencies are installed through `npm install`

## Install

```bash
npm install
```

## Run

Start the app in development mode:

```bash
npm start
```

If you want to run the Electron app directly through the current package scripts, use:

```bash
npm run app
```

## Build and Package

Create distributable packages with Electron Forge:

```bash
npm run package
npm run make
```

## Desktop Launcher

The repository includes a desktop entry and installer script for Linux.

```bash
chmod +x install-desktop.sh
./install-desktop.sh
```

That installs a launcher into `~/.local/share/applications` and points it at the packaged Linux build in `out/F AI Interviews-linux-x64/`.

## Shortcuts

The default shortcuts are stored in `src/storage.js` and are visible in the in-app Help and Customize views.

Default Linux bindings:

- Move window: `Ctrl+Arrow Keys`
- Toggle visibility: `Ctrl+\\`
- Toggle click-through: `Ctrl+M`
- Next step: `Ctrl+Enter`
- Previous / next response: `Ctrl+[` and `Ctrl+]`
- Scroll response: `Ctrl+Shift+Arrow Keys`

If shortcuts stop working, restart the app after closing duplicate instances. On Linux Wayland, the app now forces X11/XWayland during startup to keep shortcut registration working.

If you launch both the packaged build and `npm start` at the same time, the second instance will not be able to own the global shortcuts.

## Notes

- Session, preference, and credential data is stored locally under the user config directory handled by `src/storage.js`.
- Packaged Linux builds are written to `out/` by Electron Forge.
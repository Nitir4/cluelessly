# Cluelessly

# I do not support any form of cheating. This was simply built to see if i can build it or not. I am a firm believer in "git gud" for stuff in my life.

> **Attribution.** Cluelessly is a modified fork of
> [sohzm/cheating-daddy](https://github.com/sohzm/cheating-daddy), which is
> licensed under the GNU General Public License v3.0. The original Electron
> shell, Lit component views, prompt scaffolding, and bundled assets
> (`SystemAudioDump`, `lit-*`, `marked`, `highlight.js`) come from that project.
> This fork is likewise distributed under the GPL-3.0 — see [LICENSE](LICENSE)
> and [Changes From Upstream](#changes-from-upstream).

Cluelessly is a desktop AI assistant built as an Electron overlay window. It is designed to sit on top of other apps, stay out of the way when needed, and provide fast AI-guided responses with local persistence for settings, shortcuts, and session history.

## What It Does

The app opens as a transparent, always-on-top desktop window with a custom sidebar, session controls, AI context settings, history, and help pages. It can act like an overlay or teleprompter-style assistant, and it supports multiple AI backends so you can run it with API keys or local tooling.

At a high level, the app handles three jobs:

1. Manage the desktop window shell, keyboard shortcuts, and click-through behavior.
2. Collect and store local preferences, credentials, and session data.
3. Build AI prompts and route audio/text/image requests through the selected provider.

## Key Features

### Desktop Overlay Window

- Transparent frameless window with custom controls.
- Always-on-top behavior so it can stay visible over other apps.
- Click-through mode for when you want the overlay to stop intercepting mouse input.
- Window movement shortcuts and draggable shell controls.
- Linux startup path forces X11/XWayland for more predictable Electron shortcut behavior on Wayland desktops.

### AI Assistance

- Session-based AI workflows with a custom context field for resumes, job descriptions, or task-specific notes.
- Profile presets for interview, internship, technical screen, HR round, and other assistant modes depending on the renderer view in use.
- Prompt-building logic that injects your context into the system prompt at session start.
- Support for multiple backends and modes:
	- BYOK mode using stored API keys.
	- Local mode using Ollama for chat and Whisper for speech-to-text.
	- Cloud wiring exists in the codebase, although the current renderer UI focuses on BYOK and local setup.

### Shortcuts and Navigation

- Keyboard shortcuts for moving the window.
- Shortcuts to hide and show the overlay.
- Toggle click-through mode from the keyboard or sidebar.
- Navigation shortcuts for stepping through responses and scrolling content.
- A help view that explains the shortcuts and a settings/customize view that lets users adjust them.

### History and Persistence

- Session history is stored locally.
- Preferences, keybinds, API credentials, and limits are stored in per-user config files.
- The app can clear or reset local state from its settings and privacy tools.
- Emergency erase support is implemented in the window shortcut layer to close the app, clear sensitive state, and quit quickly.

### Linux Desktop Integration

- Includes an installer script that writes a native desktop entry.
- The script installs a launcher into the user applications directory and can copy it to the desktop when available.
- Packaged Linux builds are intended to be launched from the Electron Forge output directory.

## How It Works

The project is split into a few main layers:

### Electron Main Process

`src/index.js` boots the app, initializes storage, sets up IPC handlers, and creates the main window.

### Window and Shortcut Management

`src/utils/window.js` owns the BrowserWindow configuration, global shortcut registration, click-through toggling, movement actions, and the emergency erase shortcut.

### AI Session Logic

`src/utils/gemini.js` and `src/utils/localai.js` handle provider-specific session setup, audio input, prompt construction, streaming responses, and session tracking.

### Renderer UI

`src/main.tsx` loads the React entry point in `src/App.tsx`. The repo also contains a set of legacy Lit-based UI components under `src/components/` that document earlier renderer flows and still show the project’s broader feature set.

### Local Storage

`src/storage.js` reads and writes JSON files under the user config directory. This is where preferences, API keys, keybinds, limits, and history are stored.

## Project Layout

```text
.
├── forge.config.js          Electron Forge packaging config
├── install-desktop.sh       Linux desktop launcher installer
├── entitlements.plist       macOS entitlements
├── index.html               App shell loaded by Electron/Vite
├── package.json             Scripts and dependencies
├── src/
│   ├── index.js             Electron main process
│   ├── preload.js           Preload bridge
│   ├── storage.js           Local config, credentials, preferences, history
│   ├── main.tsx             React entry point
│   ├── App.tsx              Renderer shell UI
│   ├── components/          Additional Lit-based renderer views
│   ├── utils/               Window, AI, prompt, and cloud helpers
│   └── assets/              Icons, audio tools, and bundled assets
├── tsconfig.json
├── tsconfig.node.json
└── vite.config.ts
```

## Requirements

- Node.js 18 or newer
- npm 9 or newer
- Electron dependencies installed through `npm install`

If you plan to use local AI mode, you also need:

- Ollama running locally
- A model pulled in Ollama, such as `llama3.1` or the model configured in the app
- First-run Whisper model download time, which can take a while depending on network speed

## Setup

Install dependencies:

```bash
npm install
```

Start the app in development mode:

```bash
npm start
```

Run Electron directly with the packaged app entry point:

```bash
npm run app
```

## Build and Package

Create distributable packages with Electron Forge:

```bash
npm run package
npm run make
```

On Linux, Forge writes packaged builds into `out/`. The installer script expects the packaged app to live at `out/Cluelessly-linux-x64/Cluelessly`.

## Local AI Mode

Local mode is meant for offline or self-hosted use.

You need to configure:

- Ollama host, defaulting to `http://127.0.0.1:11434`
- Ollama chat model, defaulting to `llama3.1`
- Whisper transcription model, defaulting to `Xenova/whisper-small`

When local mode starts, the app verifies the Ollama connection and loads Whisper the first time it needs speech-to-text. The first load may be slow because the model is downloaded and cached locally.

## API Keys and Provider Settings

The app stores credentials locally for the supported BYOK providers:

- Gemini API key
- Groq API key
- OpenAI API key

Provider selection and other assistant settings are stored in the local preferences file handled by `src/storage.js`.

The codebase also includes cloud-session wiring, but the current UI path is centered on BYOK and local operation.

## Desktop Launcher on Linux

After building the Linux package, install a desktop entry with:

```bash
chmod +x install-desktop.sh
./install-desktop.sh
```

The script:

- Creates a launcher under `~/.local/share/applications`
- Copies the launcher to `~/Desktop` when that folder exists
- Targets the packaged Linux binary in `out/Cluelessly-linux-x64/Cluelessly`
- Removes legacy launcher names from earlier project versions

## Shortcuts

Default shortcuts are defined in `src/storage.js`, registered in `src/utils/window.js`, and documented in the in-app Help and Customize views.

Default Linux bindings:

- Move window up: `Ctrl+Up`
- Move window down: `Ctrl+Down`
- Move window left: `Ctrl+Left`
- Move window right: `Ctrl+Right`
- Toggle visibility: `Ctrl+\\`
- Toggle click-through: `Ctrl+M`
- Ask next step / start action: `Ctrl+Enter`
- Previous response: Ctrl+[
- Next response: `Ctrl+]`
- Scroll response up: `Ctrl+Shift+Up`
- Scroll response down: `Ctrl+Shift+Down`
- Emergency erase: `Ctrl+Shift+E`

If a shortcut stops working, make sure only one instance of the app is running. If both `npm start` and the packaged build are open, the second instance will not own the global shortcuts.

On Wayland desktops, the app forces X11/XWayland at startup and also offers an in-app shortcut setup path for desktop environments that support registering system-wide bindings.

## Data Storage

Cluelessly keeps its data local to the user profile. On Linux, the main config directory is:

```text
~/.config/cluelessly-config
```

Stored data includes:

- `config.json` for app state
- `credentials.json` for API keys
- `preferences.json` for UI and provider preferences
- `keybinds.json` for shortcut customization
- `limits.json` for usage tracking
- `history/` for saved session data

The storage layer also contains a migration path from older config directory names used by previous versions of the project.

## Important Notes

- The app is built as a desktop overlay, so it behaves differently from a normal full-window app.
- Transparency and click-through are controlled both in the renderer and in the Electron main process.
- The renderer has both current React-based code and older Lit-based component code in the repository.
- The app expects local data to be disposable and user-controlled; if you need a clean reset, remove the config directory or use the built-in reset and clear-data actions.

## Troubleshooting

- If global shortcuts do not register on Linux, check whether another instance is already running and whether your desktop session is Wayland or X11.
- If local mode fails, verify that Ollama is running and that the selected model exists locally.
- If AI requests fail in BYOK mode, confirm that at least one supported API key is saved.
- If the first Whisper load is slow, wait for the model download to finish before retrying.
## Changes From Upstream

This program is a modified version of
[sohzm/cheating-daddy](https://github.com/sohzm/cheating-daddy). Modifications
were made between 2026-07-23 and 2026-08-30 by the Cluelessly maintainer, and
are released under the GPL-3.0 on the same terms as the original.

Substantive changes in this fork:

- **Linux support.** The startup path forces X11/XWayland
  (`ELECTRON_OZONE_PLATFORM_HINT=x11`) so global shortcuts, window positioning,
  and overlay compositing behave predictably on Wayland desktops. Upstream
  targeted macOS and Windows; Electron's `setContentProtection()` is a no-op on
  Linux, so overlay behavior there depends on the compositor and portal in use.
- **Overlay and window behavior.** Transparent frameless shell, click-through
  mouse passthrough, focus-less toggling via `showInactive()`, persistence
  across workspaces and full-screen apps, edge and corner resize handles, and an
  emergency shortcut that clears in-memory state and hides the window.
- **Local AI mode.** Ollama for chat and on-device Whisper for speech-to-text
  (`src/utils/localai.js`), with voice-activity detection, pre-roll buffering,
  and forced flush.
- **Additional providers.** Groq and OpenAI alongside the original Gemini
  integration, selected through a bring-your-own-key settings flow.
- **Latency work on the answer path.** Quota-aware fast-model routing
  (`getFastAnswerModel`), conditional `thinkingConfig` per model, a shorter
  system prompt on the image path, and screenshot downscaling to 1024px.
- **Answer serialization.** A promise-chain queue with depth-based backpressure
  so concurrent speech and screenshot turns stream into the shared response
  pane sequentially instead of interleaving.
- **Fixes.** Replaced the retired `gemini-2.0-flash-exp` Live model ID; read
  `googleSearchEnabled` from `preferences.json` rather than an unwritten
  renderer store; routed the spoken-question path off a hardcoded slow model.
- **Packaging and integration.** Electron Forge configuration, asar unpack rules
  for native ONNX Runtime binaries, and a Linux desktop launcher installer.

Renamed from the upstream project; `FeedbackView.js` was removed.

## License

Copyright (C) 2026 the Cluelessly contributors.
Portions copyright (C) the cheating-daddy contributors.

This program is free software: you can redistribute it and/or modify it under
the terms of the GNU General Public License as published by the Free Software
Foundation, either version 3 of the License, or (at your option) any later
version.

This program is distributed in the hope that it will be useful, but WITHOUT ANY
WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A
PARTICULAR PURPOSE. See the GNU General Public License for more details.

You should have received a copy of the GNU General Public License along with
this program. If not, see <https://www.gnu.org/licenses/>.

The full license text is in [LICENSE](LICENSE).

Bundled third-party assets retain their own licenses: `lit` (BSD-3-Clause),
`marked` (MIT), `highlight.js` (BSD-3-Clause).

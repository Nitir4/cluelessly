# Cluelessly

# I do not support any form of cheating. This was simply built to see if i can build it or not. I am a firm believer in "git gud" for stuff in my life.

Cluelessly is a desktop AI assistant built as an Electron overlay window. It is designed to sit on top of other apps, stay out of the way when needed, and provide fast AI-guided responses with local persistence for settings, shortcuts, and session history.

Cluelessly adapts [Cheating Daddy](https://github.com/sohzm/cheating-daddy) and is distributed under the [GNU General Public License v3.0](LICENSE). The [Fedora KDE Plasma port guide](docs/fedora-kde-port.md) explains the changes against upstream and shows how to reproduce the desktop behavior.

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

Electron loads `src/index.html`, which mounts the Lit renderer in `src/components/app/CluelesslyApp.js`. The repository also contains an alternate React/Vite renderer in `src/App.tsx` outside this launch path.

### Local Storage

`src/storage.js` reads and writes JSON files under the user config directory. This is where preferences, API keys, keybinds, limits, and history are stored.

## Project Layout

```text
.
├── forge.config.js          Electron Forge packaging config
├── install-desktop.sh       Linux desktop launcher installer
├── entitlements.plist       macOS entitlements
├── index.html               Alternate Vite app shell
├── package.json             Scripts and dependencies
├── src/
│   ├── index.js             Electron main process
│   ├── preload.js           Preload bridge
│   ├── storage.js           Local config, credentials, preferences, history
│   ├── index.html           Active Electron renderer entry point
│   ├── main.tsx             Alternate React entry point
│   ├── App.tsx              Alternate React renderer
│   ├── components/          Active Lit renderer and views
│   ├── utils/               Window, AI, prompt, and cloud helpers
│   └── assets/              Icons, audio tools, and bundled assets
├── tsconfig.json
├── tsconfig.node.json
└── vite.config.ts
```

## Requirements

- Node.js 22 and npm 10 are the versions used for the [clean Linux build instructions](docs/fedora-kde-port.md#build-and-run-from-a-clean-checkout).
- The committed lockfile pins the Electron runtime and contains a Git dependency. See the guide for the HTTPS install command.

If you plan to use local AI mode, you also need:

- Ollama running locally
- A model pulled in Ollama, such as `llama3.1` or the model configured in the app
- First-run Whisper model download time, which can take a while depending on network speed

## Setup

Install the locked dependencies using the Linux CPU build. The command uses bundled native libraries and maps the lockfile's GitHub SSH URL to HTTPS for this install.

```bash
SHARP_IGNORE_GLOBAL_LIBVIPS=1 \
ONNXRUNTIME_NODE_INSTALL_CUDA=skip \
GIT_CONFIG_COUNT=1 \
GIT_CONFIG_KEY_0=url.https://github.com/.insteadOf \
GIT_CONFIG_VALUE_0=ssh://git@github.com/ \
npm ci --no-audit --no-fund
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

After running `npm run package`, install a desktop entry with:

```bash
bash install-desktop.sh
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

The Linux npm scripts select X11. In a Wayland session this uses XWayland. See the [port guide](docs/fedora-kde-port.md#check-the-desktop-behavior) for how to confirm the backend and diagnose a shortcut that failed to register.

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
- The Electron entry point uses the Lit renderer. React/Vite sources are an alternate implementation.
- The app expects local data to be disposable and user-controlled; if you need a clean reset, remove the config directory or use the built-in reset and clear-data actions.

## Troubleshooting

- If global shortcuts do not register on Linux, check whether another instance is already running and whether your desktop session is Wayland or X11.
- If local mode fails, verify that Ollama is running and that the selected model exists locally.
- If AI requests fail in BYOK mode, confirm that at least one supported API key is saved.
- If the first Whisper load is slow, wait for the model download to finish before retrying.

# Running Cluelessly on Fedora KDE Plasma

Cluelessly is an adaptation of [Cheating Daddy](https://github.com/sohzm/cheating-daddy). The Linux work made the Electron overlay usable on the original Fedora KDE Plasma setup. It covers launching the window, registering keyboard controls, moving and resizing the window, and starting the packaged app from the desktop. These checks can run without an AI provider account.

## What changed and why it worked

The comparison below uses [Cheating Daddy v0.7.0](https://github.com/sohzm/cheating-daddy/tree/v0.7.0), the upstream release line reflected in Cluelessly's package metadata. The upstream app already had an Electron overlay, transparency, click-through, visibility toggling, and a Linux AppImage maker. Its README described Linux support as experimental. Cluelessly kept the existing overlay and adapted the launch path and desktop controls.

| Area | Cluelessly change | Why it matters |
| --- | --- | --- |
| Electron startup | `start` and `app` set `ELECTRON_OZONE_PLATFORM_HINT=x11` before launching Electron. The Linux main process sets the same hint. [Package scripts](../package.json) · [Main entry point](../src/index.js) | In a Plasma Wayland session, the pinned Electron build can use KWin's XWayland server. Electron's X11 backend uses X11-compatible shortcut registration and window positioning. The environment set by the launcher is available from process start. |
| Global shortcuts | Check the return value of `globalShortcut.register()`, retry with the full modifier names when the configured shortcut uses `Ctrl` or `Cmd`, and report success or failure by action. [Window code](../src/utils/window.js#L111) | A shortcut can fail to register without throwing. The logs show whether Electron obtained the shortcut and identify the action to rebind if a key is already in use. The modifier fallback handles spelling, while backend selection determines how the shortcut reaches the window system. |
| Keyboard movement | Compute the closest display from the current window position. Clamp each movement step to the display bounds, accounting for the window's size on the right and bottom. [Movement handlers](../src/utils/window.js#L151) | The shortcut keeps an ordinarily sized overlay within that display as it approaches an edge, including displays whose coordinates are offset from the primary screen. |
| Window sizing | Enable native resizing on the frameless `BrowserWindow` and set a minimum size of 700 × 320. [Window options](../src/utils/window.js#L7) | The window manager can resize the actual window and enforce minimum dimensions. The Electron app loads the Lit page in `src/index.html`. The React resize controls in `src/App.tsx` belong to an alternate renderer outside this launch path. |
| Packaging and launcher | Use Electron Forge to package under the Cluelessly name. Add a shell installer that writes a per-user `.desktop` file using the packaged binary's absolute path and the app's window class. [Forge configuration](../forge.config.js) · [Installer](../install-desktop.sh) | KDE can discover the app in its launcher and open it without relying on the terminal's current directory. The AppImage maker was already present upstream. |

The X11 compatibility path is relevant to other Plasma environments with XWayland. The original Fedora result applies to that setup. KWin versions, distribution packages, display arrangements, and shortcut assignments can affect the behavior. Electron 38 removed the environment hint, so use `--ozone-platform=x11` for a forced XWayland launch when adapting this approach to a newer Electron release. [Electron breaking changes](https://www.electronjs.org/docs/latest/breaking-changes#removed-electron_ozone_platform_hint-environment-variable)

## Build and run from a clean checkout

Use a **Fedora KDE Plasma x86-64 desktop session** with Git and Node.js 22. The clean build was exercised using Node.js **22.22.0** and npm **10.9.4**. The project lockfile pins Electron **30.5.1**. On a Plasma Wayland session, XWayland must be available. Run the commands from a terminal inside the desktop session.

```bash
printf 'desktop=%s session=%s x11_display=%s\n' \
  "$XDG_CURRENT_DESKTOP" "$XDG_SESSION_TYPE" "$DISPLAY"
node --version
npm --version

git clone https://github.com/Nitir4/cluelessly.git
cd cluelessly
SHARP_IGNORE_GLOBAL_LIBVIPS=1 \
ONNXRUNTIME_NODE_INSTALL_CUDA=skip \
GIT_CONFIG_COUNT=1 \
GIT_CONFIG_KEY_0=url.https://github.com/.insteadOf \
GIT_CONFIG_VALUE_0=ssh://git@github.com/ \
npm ci --no-audit --no-fund

npm start
```

The install uses Sharp's bundled libvips and skips the optional CUDA download for ONNX Runtime. The bundled ONNX CPU runtime remains available. Git uses HTTPS for the GitHub dependency without requiring an SSH key. All five environment settings apply only to this install. npm 12 blocks transitive Git dependencies by default, which can cause `EALLOWGIT`. [npm configuration](https://docs.npmjs.com/cli/v12/using-npm/config/#allow-git)

For a direct development launch with an explicit backend switch, exit `npm start` and run the following from the project root.

```bash
npm run app -- --ozone-platform=x11
```

## Package and install a launcher

Close the development instance first. `npm run package` builds the unpacked directory used by the installer on x86-64 Linux.

```bash
npm run package
test -x out/Cluelessly-linux-x64/Cluelessly
out/Cluelessly-linux-x64/Cluelessly --ozone-platform=x11
```

After trying the packaged executable, close it and install the application-menu entry.

```bash
bash install-desktop.sh
```

Open **Cluelessly** from KDE's application launcher. The installer registers `~/.local/share/applications/cluelessly.desktop` and also copies it to `~/Desktop` if that directory exists. The entry points into the current checkout. Run the installer again after moving the checkout. If the menu launch behaves differently from the explicit terminal launch, compare the two with the backend check below. The terminal command passes a backend flag and the generated menu entry relies on the packaged runtime's startup behavior.

## Check the desktop behavior

Keep just one copy of Cluelessly running. Check the following on a clean profile before configuring any provider or starting a session.

1. **Backend.** On a Wayland desktop, run `xprop WM_CLASS` and click the Cluelessly window. A `WM_CLASS` result from that window shows it is visible to the X server and using XWayland. Compare the development and packaged launches separately.
2. **Shortcut registration.** Look for lines such as `Registered moveRight` in the development terminal. If the app reports `Failed to register`, check KDE's shortcut settings for conflicts or use the app's Customize view to choose a free binding.
3. **Visibility toggle.** Focus another application and press `Ctrl+\` to hide Cluelessly. Press it again to show the overlay. Use the terminal log to check registration if the key has no effect.
4. **Movement and resize.** Move the overlay with `Ctrl` and the arrow keys. On a display larger than the window, repeat a direction near an edge and observe the clamp. Use your KWin window-resize action to resize the frameless window and check that it stops at its minimum size.
5. **Packaged launcher.** Quit the development copy, open Cluelessly from the application menu, and repeat the backend and shortcut checks.

## Verification

On December 11, 2026, a clean x86-64 Linux checkout on Arch passed the pinned dependency install and `npm run package`. The bundled Sharp and ONNX native modules loaded, and Forge produced `out/Cluelessly-linux-x64/Cluelessly`. In a disposable Linux container, the launcher installer generated a desktop entry pointing to that binary. A separate isolated X11 smoke test launched the source with Electron 30.5.1 and a temporary profile. It reported `WM_CLASS` as `cluelessly`, moved right on `Ctrl+Right`, and hid and restored the window on `Ctrl+\` without a provider key. The Fedora KDE Plasma result comes from the original port, and the checklist above is for repeating it in KWin.

## Scope and upstream references

- The checked-in app is a prototype. Linux desktop compatibility does not establish support for every KWin distribution, screen-sharing configuration, audio route, or model provider. Use the desktop-only checks first to separate window behavior from provider or capture failures.
- The main branch retains the original provider integration, including model IDs that can expire. The [Fedora recovery branch](https://github.com/Nitir4/cluelessly/tree/recovery/fedora-20261019-031) contains later model-routing, audio, and session changes. Those changes are independent of the window and launcher steps above.
- The renderer uses an older Electron configuration with Node integration and context isolation disabled. Evaluate the desktop approach with a current Electron runtime and your own renderer security settings before using it in a production app. [Electron security documentation](https://www.electronjs.org/docs/latest/tutorial/security)
- Upstream supplied the Electron app structure, Lit UI, portions of the provider code, and bundled assets. This project is distributed under the [GNU GPL v3.0](../LICENSE).

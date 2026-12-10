# Cluelessly on Fedora KDE Plasma

On Fedora KDE Plasma, I could keep the overlay visible locally while KWin left it out of the shared display. When I tried to get the same result in Hyprland, the other person couldn't see the overlay's contents, but they could see a black blob where the overlay was. Those are my original observations. I didn't retain screenshots, the exact compositor versions, or the name of the app used to share the display.

| Original setup | What I saw locally | What appeared on the receiving side |
| --- | --- | --- |
| **Fedora KDE Plasma / KWin** | Overlay over the desktop | Desktop with the overlay omitted |
| **Hyprland experiment** | Overlay over the desktop | Black rectangle where the overlay sat |

## What made the difference

On Linux, the compositor controls what appears in its screen capture. KWin's Wayland screencast feature can exclude a window from the capture. Plasma 6.6 introduced **Hide from Screencast**. Plasma 6.7 added a persistent window rule and renamed the menu action **Hide from screenshots and screen recordings**. Hyprland documents that its corresponding window rule replaces the window with a black rectangle, which matches what I saw. [Plasma 6.6 announcement](https://kde.org/announcements/plasma/6/6.6.0/#screenshots-and-screen-recording) · [Plasma 6.7 changelog](https://kde.org/announcements/changelogs/plasma/6/6.6.5-6.7.0/) · [Persistent KWin window rules](https://blogs.kde.org/2026/02/21/this-week-in-plasma-6.6-is-here/) · [Hyprland window rules](https://wiki.hypr.land/0.53.0/configuring/window-rules/)

The app still calls Electron's inherited `setContentProtection(true)`. Electron documents that API for Windows and macOS. Windows has an OS-level capture exclusion. macOS has an OS-level window sharing control whose behavior depends on the capture API, including the limits Electron documents for ScreenCaptureKit. On Fedora, the exclusion is KWin's own setting. XWayland is the compatibility path used for Electron's window controls and shortcuts. [Window code](../src/utils/window.js#L45) · [Electron content protection](https://www.electronjs.org/docs/latest/api/browser-window#winsetcontentprotectionenable-macos-windows)

## How the port evolved

1. **Early experiment.** The first React/Vite version documented a KDE portal shortcut path and an alternate Hyprland path where compositor keybindings called a local shortcut relay. Its Hyprland config also included a commented-out capture rule. These files show what I tried. They cannot establish how a particular sharing app displayed the window. [Early notes](https://github.com/Nitir4/cluelessly/blob/a6f750986cbc2acbf6840562350b44f2cd2d97c3/README.md) · [Historical Hyprland config](https://github.com/Nitir4/cluelessly/blob/a6f750986cbc2acbf6840562350b44f2cd2d97c3/hyprland-shortcuts.conf)
2. **Cluelessly's Electron Forge path.** The upstream integration replaced the React/Vite launch path with the Electron Forge entry point and Lit UI, made X11 the default in the Linux npm launch scripts, and removed the compositor-specific launcher and relay. In a KDE Wayland session that lets the pinned Electron runtime use XWayland. [Switch to Electron Forge](https://github.com/Nitir4/cluelessly/commit/50258836841c6895201b3ea926e694c326459a06) · [Current launch scripts](../package.json)
3. **Packaged KDE launch.** Later commits set the app's name and install a per-user desktop entry pointing at the packaged executable. The entry uses `StartupWMClass=cluelessly` so KDE can associate it with the window. KWin's capture toggle is a separate desktop setting. [App naming change](https://github.com/Nitir4/cluelessly/commit/ad5b61d5a6b84955914b61ac608b6905b8f440b0) · [Desktop launcher change](https://github.com/Nitir4/cluelessly/commit/0c70900773e0b71351c33c02784f80676d24e95e)

The upstream comparison uses [Cheating Daddy v0.7.0](https://github.com/sohzm/cheating-daddy/tree/v0.7.0). It already supplied the transparent overlay, click-through, visibility toggling, and Linux AppImage maker. Cluelessly kept those behaviors and adapted the desktop integration.

| Area | Cluelessly change | Why it matters |
| --- | --- | --- |
| Electron startup | `start` and `app` set `ELECTRON_OZONE_PLATFORM_HINT=x11` before launching Electron. The Linux main process sets the same hint. [Package scripts](../package.json) · [Main entry point](../src/index.js) | In a Plasma Wayland session, the pinned Electron build can use KWin's XWayland server. Electron's X11 backend uses X11-compatible shortcut registration and window positioning. The environment set by the launcher is available from process start. |
| Global shortcuts | Check the return value of `globalShortcut.register()`, retry with the full modifier names when the configured shortcut uses `Ctrl` or `Cmd`, and report success or failure by action. [Window code](../src/utils/window.js#L111) | A shortcut can fail to register without throwing. The logs show whether Electron obtained the shortcut and identify the action to rebind if a key is already in use. The modifier fallback handles spelling, while backend selection determines how the shortcut reaches the window system. |
| Keyboard movement | Compute the closest display from the current window position. Clamp each movement step to the display bounds, accounting for the window's size on the right and bottom. [Movement handlers](../src/utils/window.js#L151) | The shortcut keeps an ordinarily sized overlay within that display as it approaches an edge, including displays whose coordinates are offset from the primary screen. |
| Window sizing | Enable native resizing on the frameless `BrowserWindow` and set a minimum size of 700 × 320. [Window options](../src/utils/window.js#L7) | The window manager can resize the actual window and enforce minimum dimensions. The Electron app loads the Lit page in `src/index.html`. The React resize controls in `src/App.tsx` belong to an alternate renderer outside this launch path. |
| Packaging and launcher | Use Electron Forge to package under the Cluelessly name. Add a shell installer that writes a per-user `.desktop` file using the packaged binary's absolute path and the app's window class. [Forge configuration](../forge.config.js) · [Installer](../install-desktop.sh) | KDE can discover the app in its launcher and open it without relying on the terminal's current directory. The AppImage maker was already present upstream. |

The X11 compatibility path is relevant to other Plasma environments with XWayland. The original Fedora result applies to that setup. KWin versions, distribution packages, display arrangements, and shortcut assignments can affect the behavior. Electron 38 removed the environment hint, so use `--ozone-platform=x11` for a forced XWayland launch when adapting this approach to a newer Electron release. [Electron breaking changes](https://www.electronjs.org/docs/latest/breaking-changes#removed-electron_ozone_platform_hint-environment-variable)

## Build and run from a clean checkout

Use a **Fedora KDE Plasma x86-64 Wayland session** with XWayland, Git, and Node.js **22.22.0** with npm **10.9.4**. The project lockfile pins Electron **30.5.1**. Use Plasma 6.6 or newer for the capture comparison. Run the commands from a terminal inside the desktop session.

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

### Compare the receiving side of a KDE screencast

1. **Pick the capture source.** In a test recording or call, share a whole display through KDE's Wayland screen sharing. Put a harmless sample window beneath Cluelessly. View the stream on the receiving side or play back the recording.
2. **Compare before and after.** With Cluelessly focused, open KWin's Window Operations menu (`Alt+F3` by default). Compare the same scene with the capture exclusion action off and on. The local view should still show Cluelessly. With exclusion enabled, the receiving view should show the sample window underneath in place of the overlay.
3. **Record the setup with the result.** Save the Plasma and KWin versions, the sharing app, the capture mode, and whether the overlay was visible, masked, or omitted. A whole-display capture tests a different path from sharing one application window. [KDE keyboard shortcuts](https://docs.kde.org/stable_kf6/en/khelpcenter/fundamentals/kbd.html)

## Scope and upstream references

- This prototype's original observations cover the Fedora KDE and Hyprland setups described above. Capture behavior can vary with the compositor version, sharing app, and capture path. The steps are for repeating the comparison on Fedora KDE.
- The main branch retains the original provider integration, including model IDs that can expire. The [Fedora recovery branch](https://github.com/Nitir4/cluelessly/tree/recovery/fedora-20261019-031) contains later model-routing, audio, and session changes. Those changes are independent of the window and launcher steps above.
- The renderer uses an older Electron configuration with Node integration and context isolation disabled. Evaluate the desktop approach with a current Electron runtime and your own renderer security settings before using it in a production app. [Electron security documentation](https://www.electronjs.org/docs/latest/tutorial/security)
- Upstream supplied the Electron app structure, Lit UI, portions of the provider code, and bundled assets. This project is distributed under the [GNU GPL v3.0](../LICENSE).

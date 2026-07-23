const { app, BrowserWindow, globalShortcut, ipcMain, shell, screen } = require('electron');
const path = require('node:path');
const http = require('node:http');

// ── Compositor / platform detection ──────────────────────────────────────────
const isWayland = process.env.WAYLAND_DISPLAY !== undefined
  || process.env.XDG_SESSION_TYPE === 'wayland';

const isHyprland = process.env.HYPRLAND_INSTANCE_SIGNATURE !== undefined
  || process.env.XDG_CURRENT_DESKTOP === 'Hyprland';

const isKDE = process.env.XDG_CURRENT_DESKTOP === 'KDE'
  || process.env.DESKTOP_SESSION === 'plasma';

// On Wayland, tell Electron to use the ozone backend
if (isWayland) {
  app.commandLine.appendSwitch('ozone-platform-hint', 'auto');
  app.commandLine.appendSwitch('enable-features', 'WaylandWindowDecorations,GlobalShortcutsPortal');
}

// On KDE Wayland the portal is backed by xdg-desktop-portal-kde which works
// once the app has a valid .desktop entry.  We enable the portal flag always.
app.commandLine.appendSwitch('enable-features', 'GlobalShortcutsPortal');

// ── Config ───────────────────────────────────────────────────────────────────
const isDev = process.env.NODE_ENV !== 'production' && !app.isPackaged;
const devServerUrl = process.env.VITE_DEV_SERVER_URL || 'http://127.0.0.1:5173';

// Local HTTP command server — lets Hyprland keybinds call `curl` instead of
// relying on the broken xdg-desktop-portal GlobalShortcuts path.
const CMD_PORT = 47891;

let mainWindow;
let isClickThrough = false;
let cmdServer;

const MOVE_STEP = 40;

// ── Window creation ───────────────────────────────────────────────────────────
function createWindow() {
  const { width: sw, height: sh } = screen.getPrimaryDisplay().workAreaSize;

  const winW = Math.round(sw * 0.40);
  const winH = Math.round(sh * 0.70);

  mainWindow = new BrowserWindow({
    width: winW,
    height: winH,
    minWidth: 480,
    minHeight: 500,
    x: Math.round(sw * 0.55),
    y: Math.round(sh * 0.10),
    backgroundColor: '#00000000',
    transparent: true,
    frame: false,
    title: 'f_internship',
    // alwaysOnTop is set explicitly below so we can pass the level string
    skipTaskbar: false,
    hasShadow: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  // 'screen-saver' level works on both X11 and KWin Wayland; on Hyprland the
  // window manager will honour alwaysOnTop regardless of level string.
  mainWindow.setAlwaysOnTop(true, 'screen-saver');

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  if (isDev) {
    mainWindow.loadURL(devServerUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function getWin(event) {
  return BrowserWindow.fromWebContents(event.sender) || mainWindow;
}

function moveWindow(dx, dy) {
  if (!mainWindow) return;
  const [x, y] = mainWindow.getPosition();
  const { width: sw, height: sh } = screen.getPrimaryDisplay().workAreaSize;
  const [w, h] = mainWindow.getSize();
  const nx = Math.max(0, Math.min(x + dx, sw - w));
  const ny = Math.max(0, Math.min(y + dy, sh - h));
  mainWindow.setPosition(nx, ny);
}

function toggleVisibility() {
  if (!mainWindow) return;
  if (mainWindow.isVisible()) {
    mainWindow.hide();
  } else {
    mainWindow.show();
    mainWindow.focus();
  }
}

function toggleClickThrough() {
  if (!mainWindow) return;
  isClickThrough = !isClickThrough;
  mainWindow.setIgnoreMouseEvents(isClickThrough, { forward: true });
  mainWindow.webContents.send('click-through-changed', isClickThrough);
}

// ── Local HTTP command server (used by Hyprland keybinds) ────────────────────
function startCmdServer() {
  cmdServer = http.createServer((req, res) => {
    if (req.method !== 'POST') {
      res.writeHead(405);
      res.end();
      return;
    }

    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => {
      try {
        const { action } = JSON.parse(body || '{}');
        switch (action) {
          case 'move-up':    moveWindow(0, -MOVE_STEP); break;
          case 'move-down':  moveWindow(0,  MOVE_STEP); break;
          case 'move-left':  moveWindow(-MOVE_STEP, 0); break;
          case 'move-right': moveWindow( MOVE_STEP, 0); break;
          case 'toggle-visibility':  toggleVisibility();  break;
          case 'toggle-click-through': toggleClickThrough(); break;
          case 'nav-prev': mainWindow?.webContents.send('nav-response', 'prev'); break;
          case 'nav-next': mainWindow?.webContents.send('nav-response', 'next'); break;
          case 'scroll-up':   mainWindow?.webContents.send('scroll-response', 'up');   break;
          case 'scroll-down': mainWindow?.webContents.send('scroll-response', 'down'); break;
          default:
            res.writeHead(400); res.end('unknown action'); return;
        }
        res.writeHead(200); res.end('ok');
      } catch {
        res.writeHead(400); res.end('bad json');
      }
    });
  });

  cmdServer.listen(CMD_PORT, '127.0.0.1', () => {
    console.log(`[f_internship] command server listening on 127.0.0.1:${CMD_PORT}`);
  });

  cmdServer.on('error', (err) => {
    console.warn('[f_internship] command server error:', err.message);
  });
}

// ── Register global shortcuts (works on X11 and KDE Wayland with portal) ─────
function registerShortcuts() {
  const reg = (accel, fn) => {
    const ok = globalShortcut.register(accel, fn);
    if (!ok) {
      console.warn(`[f_internship] globalShortcut failed for: ${accel} (portal fallback active)`);
    }
  };

  reg('CommandOrControl+Up',         () => moveWindow(0, -MOVE_STEP));
  reg('CommandOrControl+Down',        () => moveWindow(0,  MOVE_STEP));
  reg('CommandOrControl+Left',        () => moveWindow(-MOVE_STEP, 0));
  reg('CommandOrControl+Right',       () => moveWindow( MOVE_STEP, 0));
  reg('CommandOrControl+\\',          toggleVisibility);
  reg('CommandOrControl+M',           toggleClickThrough);
  reg('CommandOrControl+[',           () => mainWindow?.webContents.send('nav-response', 'prev'));
  reg('CommandOrControl+]',           () => mainWindow?.webContents.send('nav-response', 'next'));
  reg('CommandOrControl+Shift+Up',    () => mainWindow?.webContents.send('scroll-response', 'up'));
  reg('CommandOrControl+Shift+Down',  () => mainWindow?.webContents.send('scroll-response', 'down'));
}

// ── App lifecycle ─────────────────────────────────────────────────────────────
app.whenReady().then(() => {
  createWindow();
  startCmdServer();
  registerShortcuts();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

// ── IPC handlers ──────────────────────────────────────────────────────────────
ipcMain.handle('window:minimize', (event) => getWin(event)?.minimize());
ipcMain.handle('window:hide',     (event) => getWin(event)?.hide());
ipcMain.handle('window:close',    (event) => getWin(event)?.close());

ipcMain.handle('window:set-always-on-top', (event, enabled) => {
  const win = getWin(event);
  win?.setAlwaysOnTop(Boolean(enabled), 'screen-saver');
  return win?.isAlwaysOnTop() ?? false;
});

ipcMain.handle('window:get-state', (event) => {
  const win = getWin(event);
  return {
    alwaysOnTop: win?.isAlwaysOnTop() ?? true,
    clickThrough: isClickThrough,
    platform: process.platform,
    compositor: isHyprland ? 'hyprland' : isKDE ? 'kde' : isWayland ? 'wayland' : 'x11',
  };
});

ipcMain.handle('window:set-click-through', (event, enabled) => {
  const win = getWin(event);
  isClickThrough = Boolean(enabled);
  win?.setIgnoreMouseEvents(isClickThrough, { forward: true });
  return isClickThrough;
});

ipcMain.handle('window:set-opacity', (event, value) => {
  const win = getWin(event);
  if (win) win.setOpacity(Math.max(0.1, Math.min(1, value)));
});

ipcMain.handle('window:get-cmd-port', () => CMD_PORT);

app.on('window-all-closed', () => {
  cmdServer?.close();
  if (process.platform !== 'darwin') app.quit();
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  cmdServer?.close();
});

const { app, BrowserWindow, globalShortcut, ipcMain, shell } = require('electron');
const path = require('node:path');

const isDev = process.env.NODE_ENV !== 'production' && !app.isPackaged;
const devServerUrl = process.env.VITE_DEV_SERVER_URL || 'http://127.0.0.1:5173';
let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1180,
    height: 760,
    minWidth: 860,
    minHeight: 560,
    backgroundColor: '#00000000',
    transparent: true,
    frame: false,
    title: 'Pluely',
    alwaysOnTop: true,
    skipTaskbar: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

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

function getMainWindow(event) {
  return BrowserWindow.fromWebContents(event.sender) || mainWindow;
}

app.whenReady().then(() => {
  createWindow();

  globalShortcut.register('CommandOrControl+\\', () => {
    const window = BrowserWindow.getFocusedWindow();
    if (!window) return;

    if (window.isVisible()) {
      window.hide();
    } else {
      window.show();
      window.focus();
    }
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

ipcMain.handle('window:minimize', (event) => {
  getMainWindow(event)?.minimize();
});

ipcMain.handle('window:hide', (event) => {
  getMainWindow(event)?.hide();
});

ipcMain.handle('window:close', (event) => {
  getMainWindow(event)?.close();
});

ipcMain.handle('window:set-always-on-top', (event, enabled) => {
  const window = getMainWindow(event);
  window?.setAlwaysOnTop(Boolean(enabled), 'screen-saver');
  return window?.isAlwaysOnTop() ?? false;
});

ipcMain.handle('window:get-state', (event) => {
  const window = getMainWindow(event);
  return {
    alwaysOnTop: window?.isAlwaysOnTop() ?? false,
    platform: process.platform,
  };
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});

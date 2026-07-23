const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopApp', {
  platform: process.platform,
  window: {
    minimize: () => ipcRenderer.invoke('window:minimize'),
    hide: () => ipcRenderer.invoke('window:hide'),
    close: () => ipcRenderer.invoke('window:close'),
    getState: () => ipcRenderer.invoke('window:get-state'),
    setAlwaysOnTop: (enabled) => ipcRenderer.invoke('window:set-always-on-top', enabled),
    setClickThrough: (enabled) => ipcRenderer.invoke('window:set-click-through', enabled),
    setOpacity: (value) => ipcRenderer.invoke('window:set-opacity', value),
    getCmdPort: () => ipcRenderer.invoke('window:get-cmd-port'),
  },
  on: (channel, callback) => {
    const allowed = ['click-through-changed', 'nav-response', 'scroll-response'];
    if (allowed.includes(channel)) {
      ipcRenderer.on(channel, (_event, ...args) => callback(...args));
    }
  },
  off: (channel, callback) => {
    ipcRenderer.removeListener(channel, callback);
  },
});

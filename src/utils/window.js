const { BrowserWindow, globalShortcut, ipcMain, screen } = require('electron');
const path = require('node:path');
const storage = require('../storage');

let mouseEventsIgnored = false;

const DEFAULT_MAIN_WINDOW_SIZE = { width: 1100, height: 800 };
const MIN_WINDOW_SIZE = { width: 700, height: 320 };

function createWindow(sendToRenderer, geminiSessionRef) {
    let windowWidth = DEFAULT_MAIN_WINDOW_SIZE.width;
    let windowHeight = DEFAULT_MAIN_WINDOW_SIZE.height;

    const mainWindow = new BrowserWindow({
        width: windowWidth,
        height: windowHeight,
        minWidth: MIN_WINDOW_SIZE.width,
        minHeight: MIN_WINDOW_SIZE.height,
        resizable: true,
        frame: false,
        transparent: true,
        hasShadow: false,
        alwaysOnTop: true,
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false, // TODO: change to true
            backgroundThrottling: false,
            enableBlinkFeatures: 'GetDisplayMedia',
            webSecurity: true,
            allowRunningInsecureContent: false,
        },
        backgroundColor: '#00000000',
    });

    const { session, desktopCapturer } = require('electron');
    session.defaultSession.setDisplayMediaRequestHandler(
        (request, callback) => {
            desktopCapturer.getSources({ types: ['screen'] }).then(sources => {
                callback({ video: sources[0], audio: 'loopback' });
            });
        },
        { useSystemPicker: true }
    );

    mainWindow.setContentProtection(true);
    mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });

    // Hide from Windows taskbar
    if (process.platform === 'win32') {
        try {
            mainWindow.setSkipTaskbar(true);
        } catch (error) {
            console.warn('Could not hide from taskbar:', error.message);
        }
    }

    // Hide from Mission Control on macOS
    if (process.platform === 'darwin') {
        try {
            mainWindow.setHiddenInMissionControl(true);
        } catch (error) {
            console.warn('Could not hide from Mission Control:', error.message);
        }
    }

    if (process.platform === 'win32') {
        mainWindow.setAlwaysOnTop(true, 'screen-saver', 1);
    }

    mainWindow.loadFile(path.join(__dirname, '../index.html'));

    // After window is created, initialize keybinds
    mainWindow.webContents.once('dom-ready', () => {
        setTimeout(() => {
            const defaultKeybinds = getDefaultKeybinds();
            let keybinds = defaultKeybinds;

            // Load keybinds from storage
            const savedKeybinds = storage.getKeybinds();
            if (savedKeybinds) {
                keybinds = { ...defaultKeybinds, ...savedKeybinds };
            }

            updateGlobalShortcuts(keybinds, mainWindow, sendToRenderer, geminiSessionRef);
        }, 150);
    });

    setupWindowIpcHandlers(mainWindow, sendToRenderer, geminiSessionRef);

    return mainWindow;
}

function getDefaultKeybinds() {
    const isMac = process.platform === 'darwin';
    return {
        moveUp: isMac ? 'Alt+Up' : 'Ctrl+Up',
        moveDown: isMac ? 'Alt+Down' : 'Ctrl+Down',
        moveLeft: isMac ? 'Alt+Left' : 'Ctrl+Left',
        moveRight: isMac ? 'Alt+Right' : 'Ctrl+Right',
        toggleVisibility: isMac ? 'Cmd+\\' : 'Ctrl+\\',
        toggleClickThrough: isMac ? 'Cmd+M' : 'Ctrl+M',
        nextStep: isMac ? 'Cmd+Enter' : 'Ctrl+Enter',
        previousResponse: isMac ? 'Cmd+[' : 'Ctrl+[',
        nextResponse: isMac ? 'Cmd+]' : 'Ctrl+]',
        scrollUp: isMac ? 'Cmd+Shift+Up' : 'Ctrl+Shift+Up',
        scrollDown: isMac ? 'Cmd+Shift+Down' : 'Ctrl+Shift+Down',
        emergencyErase: isMac ? 'Cmd+Shift+E' : 'Ctrl+Shift+E',
    };
}

function normalizeAccelerator(keybind) {
    if (!keybind || typeof keybind !== 'string') {
        return null;
    }

    return keybind.replace(/Ctrl\+/g, 'Control+').replace(/Cmd\+/g, 'Command+');
}

function registerShortcut(keybind, handler, label) {
    if (!keybind || typeof keybind !== 'string') {
        console.warn(`Skipping ${label}: no keybind provided`);
        return;
    }

    const candidates = [keybind];
    const normalizedKeybind = normalizeAccelerator(keybind);
    if (normalizedKeybind && normalizedKeybind !== keybind) {
        candidates.push(normalizedKeybind);
    }

    for (const candidate of candidates) {
        if (globalShortcut.register(candidate, handler)) {
            console.log(`Registered ${label}: ${candidate}`);
            return;
        }
    }

    console.warn(`Failed to register ${label} (${keybind})`);
}

function updateGlobalShortcuts(keybinds, mainWindow, sendToRenderer, geminiSessionRef) {
    console.log('Updating global shortcuts with:', keybinds);

    // Unregister all existing shortcuts
    globalShortcut.unregisterAll();

    const primaryDisplay = screen.getPrimaryDisplay();
    const { width, height } = primaryDisplay.workAreaSize;
    const moveIncrement = Math.floor(Math.min(width, height) * 0.1);

    const movementActions = {
        moveUp: () => {
            if (!mainWindow.isVisible()) return;
            const [currentX, currentY] = mainWindow.getPosition();
            const [w, h] = mainWindow.getSize();
            const display = screen.getDisplayNearestPoint({ x: currentX, y: currentY });
            const bounds = display.bounds;
            const newY = Math.max(bounds.y, currentY - moveIncrement);
            console.log(`[f-internship] moveUp: (${currentX},${currentY}) -> (${currentX},${newY})`);
            mainWindow.setPosition(currentX, newY);
        },
        moveDown: () => {
            if (!mainWindow.isVisible()) return;
            const [currentX, currentY] = mainWindow.getPosition();
            const [w, h] = mainWindow.getSize();
            const display = screen.getDisplayNearestPoint({ x: currentX, y: currentY });
            const bounds = display.bounds;
            const newY = Math.min(bounds.y + bounds.height - h, currentY + moveIncrement);
            console.log(`[f-internship] moveDown: (${currentX},${currentY}) -> (${currentX},${newY})`);
            mainWindow.setPosition(currentX, newY);
        },
        moveLeft: () => {
            if (!mainWindow.isVisible()) return;
            const [currentX, currentY] = mainWindow.getPosition();
            const [w, h] = mainWindow.getSize();
            const display = screen.getDisplayNearestPoint({ x: currentX, y: currentY });
            const bounds = display.bounds;
            const newX = Math.max(bounds.x, currentX - moveIncrement);
            console.log(`[f-internship] moveLeft: (${currentX},${currentY}) -> (${newX},${currentY})`);
            mainWindow.setPosition(newX, currentY);
        },
        moveRight: () => {
            if (!mainWindow.isVisible()) return;
            const [currentX, currentY] = mainWindow.getPosition();
            const [w, h] = mainWindow.getSize();
            const display = screen.getDisplayNearestPoint({ x: currentX, y: currentY });
            const bounds = display.bounds;
            const newX = Math.min(bounds.x + bounds.width - w, currentX + moveIncrement);
            console.log(`[f-internship] moveRight: (${currentX},${currentY}) -> (${newX},${currentY})`);
            mainWindow.setPosition(newX, currentY);
        },
    };

    Object.keys(movementActions).forEach(action => {
        const keybind = keybinds[action];
        if (keybind) {
            registerShortcut(keybind, movementActions[action], action);
        }
    });

    // Register toggle visibility shortcut
    if (keybinds.toggleVisibility) {
        registerShortcut(keybinds.toggleVisibility, () => {
            if (mainWindow.isVisible()) {
                mainWindow.hide();
            } else {
                mainWindow.showInactive();
            }
        }, 'toggleVisibility');
    }

    // Register toggle click-through shortcut
    if (keybinds.toggleClickThrough) {
        registerShortcut(keybinds.toggleClickThrough, () => {
            mouseEventsIgnored = !mouseEventsIgnored;
            if (mouseEventsIgnored) {
                mainWindow.setIgnoreMouseEvents(true, { forward: true });
                console.log('Mouse events ignored');
            } else {
                mainWindow.setIgnoreMouseEvents(false);
                console.log('Mouse events enabled');
            }
            mainWindow.webContents.send('click-through-toggled', mouseEventsIgnored);
        }, 'toggleClickThrough');
    }

    // Register next step shortcut (either starts session or takes screenshot based on view)
    if (keybinds.nextStep) {
        registerShortcut(keybinds.nextStep, async () => {
            console.log('Next step shortcut triggered');
            try {
                const isMac = process.platform === 'darwin';
                const shortcutKey = isMac ? 'cmd+enter' : 'ctrl+enter';
                mainWindow.webContents.executeJavaScript(`
                    (window.cluelessly || window.fAIInterviews || window.fInternship).handleShortcut('${shortcutKey}');
                `);
            } catch (error) {
                console.error('Error handling next step shortcut:', error);
            }
        }, 'nextStep');
    }

    // Register previous response shortcut
    if (keybinds.previousResponse) {
        registerShortcut(keybinds.previousResponse, () => {
            console.log('Previous response shortcut triggered');
            sendToRenderer('navigate-previous-response');
        }, 'previousResponse');
    }

    // Register next response shortcut
    if (keybinds.nextResponse) {
        registerShortcut(keybinds.nextResponse, () => {
            console.log('Next response shortcut triggered');
            sendToRenderer('navigate-next-response');
        }, 'nextResponse');
    }

    // Register scroll up shortcut
    if (keybinds.scrollUp) {
        registerShortcut(keybinds.scrollUp, () => {
            console.log('Scroll up shortcut triggered');
            sendToRenderer('scroll-response-up');
        }, 'scrollUp');
    }

    // Register scroll down shortcut
    if (keybinds.scrollDown) {
        registerShortcut(keybinds.scrollDown, () => {
            console.log('Scroll down shortcut triggered');
            sendToRenderer('scroll-response-down');
        }, 'scrollDown');
    }

    // Register emergency erase shortcut
    if (keybinds.emergencyErase) {
        registerShortcut(keybinds.emergencyErase, () => {
            console.log('Emergency Erase triggered!');
            if (mainWindow && !mainWindow.isDestroyed()) {
                mainWindow.hide();

                if (geminiSessionRef.current) {
                    geminiSessionRef.current.close();
                    geminiSessionRef.current = null;
                }

                sendToRenderer('clear-sensitive-data');

                setTimeout(() => {
                    const { app } = require('electron');
                    app.quit();
                }, 300);
            }
        }, 'emergencyErase');
    }
}

function setupWindowIpcHandlers(mainWindow, sendToRenderer, geminiSessionRef) {
    ipcMain.on('view-changed', (event, view) => {
        if (!mainWindow.isDestroyed()) {
            if (view !== 'assistant') {
                mainWindow.setIgnoreMouseEvents(false);
            }
        }
    });

    ipcMain.handle('window-minimize', () => {
        if (!mainWindow.isDestroyed()) {
            mainWindow.minimize();
        }
    });

    ipcMain.on('update-keybinds', (event, newKeybinds) => {
        if (!mainWindow.isDestroyed()) {
            updateGlobalShortcuts(newKeybinds, mainWindow, sendToRenderer, geminiSessionRef);
        }
    });

    ipcMain.handle('toggle-window-visibility', async event => {
        try {
            if (mainWindow.isDestroyed()) {
                return { success: false, error: 'Window has been destroyed' };
            }

            if (mainWindow.isVisible()) {
                mainWindow.hide();
            } else {
                mainWindow.showInactive();
            }
            return { success: true };
        } catch (error) {
            console.error('Error toggling window visibility:', error);
            return { success: false, error: error.message };
        }
    });

}

module.exports = {
    createWindow,
    getDefaultKeybinds,
    updateGlobalShortcuts,
    setupWindowIpcHandlers,
};

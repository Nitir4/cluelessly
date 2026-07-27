import React, { useEffect, useState } from 'react';
import {
  Home,
  Sparkles,
  History,
  Settings,
  MessageSquare,
  HelpCircle,
  Pin,
  PinOff,
  Mouse,
  MouseOff,
  ChevronDown,
  RotateCcw,
  Trash2,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
} from 'lucide-react';
import './App.css';

type DesktopWindowApi = {
  minimize: () => Promise<void>;
  hide: () => Promise<void>;
  close: () => Promise<void>;
  toggleMaximize: () => Promise<boolean>;
  getState: () => Promise<{ alwaysOnTop: boolean; clickThrough: boolean; platform: string; compositor: string }>;
  setAlwaysOnTop: (enabled: boolean) => Promise<boolean>;
  setClickThrough: (enabled: boolean) => Promise<boolean>;
  setOpacity: (value: number) => Promise<void>;
  triggerShortcut: (action: string) => Promise<string>;
  setupShortcuts: (de: string) => Promise<{ ok: boolean; output: string }>;
};

declare global {
  interface Window {
    desktopApp?: {
      platform: string;
      window: DesktopWindowApi;
      on: (channel: string, cb: (...args: unknown[]) => void) => void;
      off: (channel: string, cb: (...args: unknown[]) => void) => void;
    };
  }
}

type NavId = 'home' | 'ai-context' | 'history' | 'settings' | 'help';

interface NavItem {
  id: NavId;
  label: string;
  icon: React.ReactNode;
}

const navItems: NavItem[] = [
  { id: 'home', label: 'Home', icon: <Home size={16} /> },
  { id: 'ai-context', label: 'AI Context', icon: <Sparkles size={16} /> },
  { id: 'history', label: 'History', icon: <History size={16} /> },
  { id: 'settings', label: 'Settings', icon: <Settings size={16} /> },
  { id: 'help', label: 'Help', icon: <HelpCircle size={16} /> },
];

const SHORTCUTS = [
  { label: 'Move Window Up', keys: 'Ctrl+Up' },
  { label: 'Move Window Down', keys: 'Ctrl+Down' },
  { label: 'Move Window Left', keys: 'Ctrl+Left' },
  { label: 'Move Window Right', keys: 'Ctrl+Right' },
  { label: 'Toggle Visibility', keys: 'Ctrl+\\' },
  { label: 'Toggle Click-through', keys: 'Ctrl+M' },
  { label: 'Previous Response', keys: 'Ctrl+[' },
  { label: 'Next Response', keys: 'Ctrl+]' },
  { label: 'Scroll Response Up', keys: 'Ctrl+Shift+Up' },
  { label: 'Scroll Response Down', keys: 'Ctrl+Shift+Down' },
];

const App: React.FC = () => {
  const [activeView, setActiveView] = useState<NavId>('home');
  const [alwaysOnTop, setAlwaysOnTop] = useState(true);
  const [clickThrough, setClickThrough] = useState(false);
  const [transparency, setTransparency] = useState(0.92);
  const [fontSize, setFontSize] = useState(14);
  const [profile, setProfile] = useState('Job Interview');
  const [context, setContext] = useState('');

  const desktopWindow = window.desktopApp?.window;

  useEffect(() => {
    desktopWindow?.getState().then((state) => {
      setAlwaysOnTop(state.alwaysOnTop);
      setClickThrough(state.clickThrough);
    });

    const onClickThroughChanged = (val: unknown) => setClickThrough(Boolean(val));
    window.desktopApp?.on('click-through-changed', onClickThroughChanged);
    return () => window.desktopApp?.off('click-through-changed', onClickThroughChanged);
  }, [desktopWindow]);

  // ── Renderer-side keyboard shortcuts (Wayland-safe) ──────────────────────
  // globalShortcut fails on GNOME/KDE Wayland without portal setup.
  // Listening to keydown here works on every compositor as long as the
  // window has focus — which is fine since these are in-app actions.
  useEffect(() => {
    const trigger = window.desktopApp?.window.triggerShortcut;
    if (!trigger) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const ctrl = e.ctrlKey || e.metaKey;
      if (!ctrl) return;

      const key = e.key; // e.g. 'ArrowUp', '[', 'M', '\\'

      // Don't fire if user is typing in an input / textarea / select
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      let action: string | null = null;

      if (e.shiftKey) {
        if (key === 'ArrowUp')   action = 'scroll-up';
        if (key === 'ArrowDown') action = 'scroll-down';
      } else {
        if (key === 'ArrowUp')    action = 'move-up';
        if (key === 'ArrowDown')  action = 'move-down';
        if (key === 'ArrowLeft')  action = 'move-left';
        if (key === 'ArrowRight') action = 'move-right';
        if (key === '\\')         action = 'toggle-visibility';
        if (key === 'm' || key === 'M') action = 'toggle-click-through';
        if (key === '[')          action = 'nav-prev';
        if (key === ']')          action = 'nav-next';
      }

      if (action) {
        e.preventDefault();
        trigger(action);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Apply transparency via CSS variable (setOpacity is a no-op on Wayland)
  useEffect(() => {
    document.documentElement.style.setProperty('--bg-alpha', String(transparency));
  }, [transparency]);

  const toggleAlwaysOnTop = async () => {
    const next = !alwaysOnTop;
    const confirmed = await desktopWindow?.setAlwaysOnTop(next);
    setAlwaysOnTop(typeof confirmed === 'boolean' ? confirmed : next);
  };

  const toggleClickThrough = async () => {
    const next = !clickThrough;
    const confirmed = await desktopWindow?.setClickThrough(next);
    setClickThrough(typeof confirmed === 'boolean' ? confirmed : next);
  };

  return (
    <div className="app-root">
      {/* Top drag bar for mouse dragging */}
      <div className="top-drag-bar" />

      {/* Resize handles */}
      <div className="resize-handle-right" />
      <div className="resize-handle-bottom" />
      <div className="resize-handle-bottom-right" />

      {/* Traffic light dots (macOS style but on Linux for aesthetics) */}
      <div className="traffic-lights">
        <button className="tl tl-close" onClick={() => desktopWindow?.close()} title="Close App" />
        <button className="tl tl-minimize" onClick={() => desktopWindow?.minimize()} title="Minimize" />
        <button className="tl tl-maximize" onClick={() => desktopWindow?.toggleMaximize()} title="Maximize / Restore" />
      </div>

      {/* ── Sidebar ── */}
      <aside className="sidebar">
        <div className="sidebar-logo">Cluelessly</div>

        <nav className="sidebar-nav">
          {navItems.map((item) => (
            <button
              key={item.id}
              className={`sidebar-nav-item ${activeView === item.id ? 'active' : ''}`}
              onClick={() => setActiveView(item.id)}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-footer-controls">
          <button
            className={`sidebar-icon-btn ${alwaysOnTop ? 'on' : ''}`}
            title={alwaysOnTop ? 'Always on top: ON' : 'Always on top: OFF'}
            onClick={toggleAlwaysOnTop}
          >
            {alwaysOnTop ? <Pin size={15} /> : <PinOff size={15} />}
          </button>
          <button
            className={`sidebar-icon-btn ${clickThrough ? 'on' : ''}`}
            title={clickThrough ? 'Click-through: ON (Ctrl+M)' : 'Click-through: OFF (Ctrl+M)'}
            onClick={toggleClickThrough}
          >
            {clickThrough ? <MouseOff size={15} /> : <Mouse size={15} />}
          </button>
        </div>

        {/* ── Move window d-pad ── */}
        <div className="sidebar-dpad" title="Click to move window">
          <div className="dpad-row">
            <button
              className="dpad-btn"
              title="Move Up"
              onClick={() => desktopWindow?.triggerShortcut('move-up')}
            >
              <ArrowUp size={12} />
            </button>
          </div>
          <div className="dpad-row">
            <button
              className="dpad-btn"
              title="Move Left"
              onClick={() => desktopWindow?.triggerShortcut('move-left')}
            >
              <ArrowLeft size={12} />
            </button>
            <div className="dpad-center" />
            <button
              className="dpad-btn"
              title="Move Right"
              onClick={() => desktopWindow?.triggerShortcut('move-right')}
            >
              <ArrowRight size={12} />
            </button>
          </div>
          <div className="dpad-row">
            <button
              className="dpad-btn"
              title="Move Down"
              onClick={() => desktopWindow?.triggerShortcut('move-down')}
            >
              <ArrowDown size={12} />
            </button>
          </div>
        </div>

        <div className="sidebar-version">v0.1.0</div>
      </aside>

      {/* ── Main content ── */}
      <main className="content-area">
        {activeView === 'home' && <HomeView />}
        {activeView === 'ai-context' && (
          <AIContextView profile={profile} setProfile={setProfile} context={context} setContext={setContext} />
        )}
        {activeView === 'history' && <HistoryView />}
        {activeView === 'settings' && (
          <SettingsView
            transparency={transparency}
            setTransparency={setTransparency}
            fontSize={fontSize}
            setFontSize={setFontSize}
          />
        )}
        {activeView === 'help' && <HelpView />}
      </main>
    </div>
  );
};

/* ─────────────────────────────────────────────────────────
   HOME VIEW
───────────────────────────────────────────────────────── */
const HomeView: React.FC = () => (
  <div className="view-home">
    <h1 className="view-title">Cluelessly</h1>
    <p className="view-subtitle">Your AI-powered internship interview assistant</p>

    <div className="home-card">
      <div className="home-card-label">SESSION</div>
      <input className="home-input" type="text" placeholder="Enter your session code" />
      <p className="home-hint">Ask your team lead for a session code</p>
      <button className="home-start-btn">
        Start Session &nbsp;⌃↵
      </button>
    </div>

    <div className="home-divider">
      <span className="home-divider-line" />
      <span className="home-divider-text">or</span>
      <span className="home-divider-line" />
    </div>

    <div className="home-options">
      <div className="home-option-card">
        <div className="home-option-title">Use your API keys</div>
        <div className="home-option-desc">Bring your own Gemini / Groq keys</div>
      </div>
      <div className="home-option-card">
        <div className="home-option-title">Use local AI</div>
        <div className="home-option-desc">Run Ollama + Whisper on your machine</div>
      </div>
    </div>
  </div>
);

/* ─────────────────────────────────────────────────────────
   AI CONTEXT VIEW
───────────────────────────────────────────────────────── */
interface AIContextViewProps {
  profile: string;
  setProfile: (v: string) => void;
  context: string;
  setContext: (v: string) => void;
}
const AIContextView: React.FC<AIContextViewProps> = ({ profile, setProfile, context, setContext }) => (
  <div className="view-ai-context">
    <h1 className="view-page-title">AI Context</h1>

    <div className="form-row">
      <span className="form-label">Profile</span>
      <div className="select-wrapper">
        <select className="form-select" value={profile} onChange={(e) => setProfile(e.target.value)}>
          <option>Job Interview</option>
          <option>Internship</option>
          <option>Technical Screen</option>
          <option>HR Round</option>
        </select>
        <ChevronDown size={14} className="select-chevron" />
      </div>
    </div>

    <div className="form-group">
      <span className="form-label">Custom Instructions</span>
      <textarea
        className="context-textarea"
        placeholder="Resume details, role requirements, constraints..."
        value={context}
        onChange={(e) => setContext(e.target.value)}
      />
      <p className="form-hint">Sent as context at session start. Keep it short.</p>
    </div>
  </div>
);

/* ─────────────────────────────────────────────────────────
   HISTORY VIEW
───────────────────────────────────────────────────────── */
const HistoryView: React.FC = () => (
  <div className="view-generic">
    <h1 className="view-page-title">History</h1>
    <div className="empty-state">
      <History size={40} color="#444" />
      <p>No sessions recorded yet.</p>
      <p className="empty-hint">Sessions will appear here once you start one.</p>
    </div>
  </div>
);

/* ─────────────────────────────────────────────────────────
   SETTINGS VIEW
───────────────────────────────────────────────────────── */
interface SettingsViewProps {
  transparency: number;
  setTransparency: (v: number) => void;
  fontSize: number;
  setFontSize: (v: number) => void;
}
const SettingsView: React.FC<SettingsViewProps> = ({ transparency, setTransparency, fontSize, setFontSize }) => (
  <div className="view-settings">
    <h1 className="view-page-title">Settings</h1>

    {/* Appearance */}
    <section className="settings-section">
      <h2 className="settings-section-title">Appearance</h2>

      <div className="settings-row">
        <span className="settings-label">Theme</span>
        <div className="select-wrapper">
          <select className="form-select">
            <option>Dark</option>
          </select>
          <ChevronDown size={14} className="select-chevron" />
        </div>
      </div>

      <div className="settings-row">
        <span className="settings-label">Background Transparency</span>
        <div className="slider-group">
          <span className="slider-value">{Math.round(transparency * 100)}%</span>
          <input
            type="range"
            min="0.1"
            max="1"
            step="0.01"
            value={transparency}
            onChange={(e) => setTransparency(parseFloat(e.target.value))}
            className="settings-slider"
          />
        </div>
      </div>

      <div className="settings-row">
        <span className="settings-label">Response Font Size</span>
        <div className="slider-group">
          <span className="slider-value">{fontSize}px</span>
          <input
            type="range"
            min="10"
            max="20"
            step="1"
            value={fontSize}
            onChange={(e) => setFontSize(parseInt(e.target.value))}
            className="settings-slider"
          />
        </div>
      </div>
    </section>

    {/* Keyboard Shortcuts */}
    <section className="settings-section">
      <h2 className="settings-section-title">Keyboard Shortcuts</h2>
      <div className="shortcuts-list">
        {SHORTCUTS.map((sc) => (
          <div className="shortcut-row" key={sc.label}>
            <span className="shortcut-label">{sc.label}</span>
            <kbd className="shortcut-key">{sc.keys}</kbd>
          </div>
        ))}
      </div>
      <button className="reset-btn">
        <RotateCcw size={13} />
        Reset to defaults
      </button>
    </section>

    {/* Privacy and Data */}
    <section className="settings-section danger-section">
      <h2 className="settings-section-title danger-title">Privacy and Data</h2>
      <div className="danger-btns">
        <button className="danger-btn">
          <RotateCcw size={13} />
          Restore all settings
        </button>
        <button className="danger-btn">
          <Trash2 size={13} />
          Delete all data
        </button>
      </div>
    </section>
  </div>
);



/* ─────────────────────────────────────────────────────────
   HELP VIEW
───────────────────────────────────────────────────────── */
const HelpView: React.FC = () => {
  const [setupStatus, setSetupStatus] = React.useState<'idle' | 'running' | 'ok' | 'err'>('idle');
  const [setupLog, setSetupLog] = React.useState('');
  const [compositor, setCompositor] = React.useState<string>('');

  React.useEffect(() => {
    window.desktopApp?.window.getState().then((s) => setCompositor(s.compositor ?? ''));
  }, []);

  const de = compositor === 'kde' ? 'kde' : 'gnome';
  const deLabel = compositor === 'kde' ? 'KDE Plasma' : 'GNOME';

  const runSetup = async () => {
    setSetupStatus('running');
    setSetupLog('');
    try {
      const res = await window.desktopApp?.window.setupShortcuts(de);
      if (res?.ok) {
        setSetupStatus('ok');
        setSetupLog(res.output);
      } else {
        setSetupStatus('err');
        setSetupLog(res?.output ?? 'Unknown error');
      }
    } catch (e) {
      setSetupStatus('err');
      setSetupLog(String(e));
    }
  };

  return (
    <div className="view-help">
      <h1 className="view-page-title">Help</h1>

      {/* ── Wayland shortcut setup ── */}
      <div className="help-section wayland-setup-section">
        <h2 className="help-section-title">System Shortcuts (Wayland)</h2>
        <p className="help-hint" style={{ marginBottom: '10px' }}>
          On Wayland, apps can't grab global keys. Click below to register
          shortcuts in {deLabel} so they work even when this window isn't focused.
        </p>
        <button
          className={`setup-shortcuts-btn ${
            setupStatus === 'ok' ? 'setup-ok' :
            setupStatus === 'err' ? 'setup-err' :
            setupStatus === 'running' ? 'setup-running' : ''
          }`}
          onClick={runSetup}
          disabled={setupStatus === 'running'}
        >
          {setupStatus === 'running' && '⏳ Registering…'}
          {setupStatus === 'ok'      && '✓ Shortcuts installed!'}
          {setupStatus === 'err'     && '✗ Failed — see log below'}
          {setupStatus === 'idle'    && `⌨ Register shortcuts in ${deLabel}`}
        </button>
        {setupLog && (
          <pre className="setup-log">{setupLog}</pre>
        )}
      </div>

      {/* ── Shortcut reference ── */}
      <div className="help-section">
        <h2 className="help-section-title">Keyboard Shortcuts</h2>
        <div className="shortcuts-list">
          {SHORTCUTS.map((sc) => (
            <div className="shortcut-row" key={sc.label}>
              <span className="shortcut-label">{sc.label}</span>
              <kbd className="shortcut-key">{sc.keys}</kbd>
            </div>
          ))}
        </div>
        <p className="help-hint" style={{ marginTop: '8px', fontSize: '11px', color: '#666' }}>
          * On GNOME, window move uses Ctrl+Super+Arrow to avoid workspace conflicts.
        </p>
      </div>

      <div className="help-section">
        <h2 className="help-section-title">Moving the window</h2>
        <div className="help-arrow-grid">
          <div className="arrow-row">
            <ArrowUp size={22} className="arrow-key-icon" />
          </div>
          <div className="arrow-row">
            <ArrowLeft size={22} className="arrow-key-icon" />
            <ArrowDown size={22} className="arrow-key-icon" />
            <ArrowRight size={22} className="arrow-key-icon" />
          </div>
          <p className="help-hint">Hold <kbd className="shortcut-key">Ctrl</kbd> + arrow key</p>
        </div>
      </div>
    </div>
  );
};

export default App;

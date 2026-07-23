import React, { useEffect, useState } from 'react';
import { 
  MessageSquare, 
  Headphones, 
  LayoutDashboard, 
  FileText, 
  Rocket, 
  History, 
  Settings, 
  Mic, 
  Camera, 
  Crop, 
  Paperclip, 
  Folder, 
  ChevronDown, 
  ArrowUp, 
  Sparkles,
  Search,
  CheckCircle2,
  ListRestart,
  Minus,
  Pin,
  PinOff,
  X,
  EyeOff,
  SlidersHorizontal
} from 'lucide-react';
import './App.css';

type DesktopWindowApi = {
  minimize: () => Promise<void>;
  hide: () => Promise<void>;
  close: () => Promise<void>;
  getState: () => Promise<{ alwaysOnTop: boolean; platform: string }>;
  setAlwaysOnTop: (enabled: boolean) => Promise<boolean>;
};

declare global {
  interface Window {
    desktopApp?: {
      platform: string;
      window: DesktopWindowApi;
    };
  }
}

const App: React.FC = () => {
  const [transparency, setTransparency] = useState(0.8);
  const [size, setSize] = useState('S');
  const [alwaysOnTop, setAlwaysOnTop] = useState(true);
  const desktopWindow = window.desktopApp?.window;

  useEffect(() => {
    desktopWindow?.getState().then((state) => {
      setAlwaysOnTop(state.alwaysOnTop);
    });
  }, [desktopWindow]);

  const toggleAlwaysOnTop = async () => {
    const nextValue = !alwaysOnTop;
    setAlwaysOnTop(nextValue);
    const confirmedValue = await desktopWindow?.setAlwaysOnTop(nextValue);

    if (typeof confirmedValue === 'boolean') {
      setAlwaysOnTop(confirmedValue);
    }
  };

  const navItems = [
    { label: 'Ask', icon: <MessageSquare size={16} /> },
    { label: 'Listen', icon: <Headphones size={16} /> },
    { label: 'Ready', icon: <CheckCircle2 size={16} color="#4ade80" /> },
    { label: 'Dashboard', icon: <LayoutDashboard size={16} /> },
    { label: 'Docs', icon: <FileText size={16} /> },
    { label: 'Upgrade', icon: <Rocket size={16} /> },
  ];

  const followUpChips = [
    { label: 'What should I say?', icon: <Search size={14} /> },
    { label: 'Follow-up questions', icon: <Search size={14} /> },
    { label: 'Fact-check', icon: <Search size={14} /> },
    { label: 'Recap', icon: <ListRestart size={14} /> },
  ];

  return (
    <div className="app-container">
      <div 
        className="pluely-panel" 
        style={{ 
          ['--panel-alpha' as string]: transparency,
          backgroundColor: `rgba(15, 15, 15, ${transparency})`,
          backdropFilter: `blur(${20 * transparency}px)`
        }}
      >
        {/* Top Header */}
        <header className="pluely-header">
          <div className="logo-section">
            <div className="logo-icon"></div>
            <span className="logo-text">Pluely</span>
          </div>
          
          <nav className="pluely-nav">
            {navItems.map((item) => (
              <button key={item.label} className={`nav-item ${item.label === 'Ready' ? 'active' : ''}`}>
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </nav>

          <div className="header-actions">
            <button className="action-btn" title="History"><History size={18} /></button>
            <button
              className={`action-btn ${alwaysOnTop ? 'active-control' : ''}`}
              title={alwaysOnTop ? 'Disable always on top' : 'Enable always on top'}
              onClick={toggleAlwaysOnTop}
            >
              {alwaysOnTop ? <Pin size={18} /> : <PinOff size={18} />}
            </button>
            <button className="action-btn" title="Settings"><Settings size={18} /></button>
            <span className="window-divider" />
            <button className="action-btn" title="Minimize" onClick={() => desktopWindow?.minimize()}>
              <Minus size={18} />
            </button>
            <button className="action-btn" title="Hide" onClick={() => desktopWindow?.hide()}>
              <EyeOff size={18} />
            </button>
            <button className="action-btn close-control" title="Close" onClick={() => desktopWindow?.close()}>
              <X size={18} />
            </button>
          </div>
        </header>

        {/* Central Area */}
        <main className="pluely-main">
          <div className="central-content">
            <div className="sparkle-container">
              <Sparkles size={32} className="sparkle-icon" />
            </div>
            <p className="main-instruction">
              Ask anything — or start listening and I'll follow the conversation.
            </p>
          </div>
        </main>

        {/* Bottom Input Panel */}
        <footer className="pluely-footer">
          <div className="follow-ups">
            <span className="follow-up-label">FOLLOW-UPS</span>
            <div className="chips-container">
              {followUpChips.map((chip) => (
                <button key={chip.label} className="chip">
                  <span className="chip-icon">↗</span>
                  {chip.label}
                </button>
              ))}
              <button className="edit-btn">+ Edit</button>
            </div>
          </div>

          <div className="input-panel">
            <div className="input-left-actions">
              <button className="input-action-btn mic-btn">
                <Mic size={18} />
                <span>Push to talk</span>
                <span className="shortcut-tag">Space</span>
              </button>
              <button className="input-action-btn"><Camera size={18} /></button>
              <button className="input-action-btn"><Crop size={18} /></button>
              <button className="input-action-btn"><Paperclip size={18} /></button>
              <button className="input-action-btn"><Folder size={18} /></button>
            </div>

            <div className="input-field-wrapper">
              <textarea 
                placeholder="Ask anything, or paste a screenshot..."
                rows={1}
                className="main-textarea"
              />
            </div>

            <div className="input-right-actions">
              <div className="dropdown-action">
                <Settings size={16} className="dropdown-icon" />
                <span>General</span>
                <ChevronDown size={14} />
              </div>
              <div className="dropdown-action model-select">
                <span>Select a model</span>
                <ChevronDown size={14} />
              </div>
              <button className="input-action-btn"><FileText size={18} /></button>
              <button className="send-btn">
                <ArrowUp size={20} />
              </button>
            </div>
          </div>

          <div className="footer-status">
            <div className="size-selector">
              <span>SIZE:</span>
              {['S', 'M', 'L', 'XL'].map((s) => (
                <button 
                  key={s} 
                  className={`size-btn ${size === s ? 'selected' : ''}`}
                  onClick={() => setSize(s)}
                >
                  {s}
                </button>
              ))}
            </div>
            <label className="transparency-control">
              <SlidersHorizontal size={14} />
              <span>{Math.round(transparency * 100)}%</span>
              <input
                aria-label="Transparency"
                type="range"
                min="0.1"
                max="0.95"
                step="0.05"
                value={transparency}
                onChange={(e) => setTransparency(parseFloat(e.target.value))}
              />
            </label>
            <div className="shortcut-hint">
              <span>Ctrl/⌘ \ hide</span>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
};

export default App;

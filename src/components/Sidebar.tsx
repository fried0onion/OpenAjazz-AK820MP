import React from 'react';
import { Code2 } from 'lucide-react';
import { NAV_ITEMS, type TabId } from '../navigation';

interface SidebarProps {
  activeTab: TabId;
  setActiveTab: (tab: TabId) => void;
  isConnected: boolean;
  isConnecting: boolean;
  detectedModel: string;
  linkKind: 'wired' | 'wireless' | null;
  battery: number | null;
  charging: boolean;
  onConnect: () => void;
}

const BrandMark: React.FC = () => (
  <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
    <rect x="1.5" y="1.5" width="29" height="29" rx="8" fill="var(--color-panel-2)" stroke="var(--color-line-strong)" />
    <rect x="7" y="9" width="5" height="5" rx="1.4" fill="#ff5c8a" />
    <rect x="14" y="9" width="5" height="5" rx="1.4" fill="#f5b942" />
    <rect x="21" y="9" width="4" height="5" rx="1.4" fill="#4ade80" />
    <rect x="7" y="16" width="11" height="5" rx="1.4" fill="var(--color-ink-soft)" opacity="0.55" />
    <rect x="20" y="16" width="5" height="5" rx="1.4" fill="#7aa7ff" />
  </svg>
);

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  isConnected,
  isConnecting,
  detectedModel,
  linkKind,
  battery,
  charging,
  onConnect,
}) => {
  const linkText = linkKind === 'wireless' ? '2.4 GHz' : linkKind === 'wired' ? 'USB' : null;
  return (
    <aside className="sidebar">
      <a className="brand" href="#overview" onClick={() => setActiveTab('overview')}>
        <BrandMark />
        <span>
          <strong>OpenAjazz</strong>
          <small>AK820 Max Plus control</small>
        </span>
      </a>

      <button
        type="button"
        className="device-card"
        onClick={() => {
          if (!isConnected) onConnect();
        }}
        title={isConnected ? 'Keyboard connected' : 'Open the WebHID picker'}
      >
        <span
          className={`dot ${isConnecting ? 'rec' : isConnected ? 'on' : ''}`}
          aria-hidden="true"
        />
        <span className="device-copy">
          <strong>
            {isConnecting ? 'Connecting…' : isConnected ? detectedModel : 'Connect keyboard'}
          </strong>
          <small>
            {isConnected
              ? `${linkText ?? 'WebHID'}${battery !== null && !charging ? ` · ${battery}%` : charging ? ' · charging' : ''}`
              : 'USB cable or 2.4 GHz receiver'}
          </small>
        </span>
      </button>

      <nav className="nav" role="tablist" aria-label="Sections">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              className={active ? 'active' : ''}
              onClick={() => setActiveTab(item.id)}
            >
              <Icon size={18} strokeWidth={1.8} />
              <span className="nav-label">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="sidebar-foot">
        <a
          href="https://github.com/fried0onion/OpenAjazz-AK820MP"
          target="_blank"
          rel="noreferrer"
          title="Source on GitHub"
        >
          <Code2 size={14} strokeWidth={1.8} />
          source
        </a>
        <span className="version">webhid</span>
      </div>
    </aside>
  );
};

export const MobileNav: React.FC<{ activeTab: TabId; setActiveTab: (tab: TabId) => void }> = ({
  activeTab,
  setActiveTab,
}) => (
  <nav className="bottom-nav" role="tablist" aria-label="Sections">
    {NAV_ITEMS.map((item) => {
      const Icon = item.icon;
      const active = activeTab === item.id;
      return (
        <button
          key={item.id}
          type="button"
          role="tab"
          aria-selected={active}
          className={active ? 'active' : ''}
          onClick={() => setActiveTab(item.id)}
        >
          <Icon size={18} strokeWidth={1.8} />
          {item.label}
        </button>
      );
    })}
  </nav>
);

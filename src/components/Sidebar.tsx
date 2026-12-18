import React from 'react';
import { Code2 } from 'lucide-react';
import { NAV_ITEMS, type TabId } from '../navigation';
import { linkLabel } from '../types/ajazz';

interface SidebarProps {
  activeTab: TabId;
  setActiveTab: (tab: TabId) => void;
  isConnected: boolean;
  isConnecting: boolean;
  detectedModel: string;
  linkKind: 'wired' | 'wireless' | null;
  battery: number | null;
  charging: boolean;
  bluetoothConnected: boolean;
  bluetoothBattery: number | null;
  bluetoothName: string | null;
  disabledTabs?: TabId[];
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
  bluetoothConnected,
  bluetoothBattery,
  bluetoothName,
  disabledTabs = [],
  onConnect,
}) => {
  const linkText = linkKind ? linkLabel(linkKind) : null;
  const connected = isConnected || bluetoothConnected;
  const bluetoothOnly = bluetoothConnected && !isConnected;
  const deviceName = isConnecting
    ? 'Connecting…'
    : isConnected
      ? detectedModel
      : bluetoothOnly
        ? bluetoothName || 'AK820 Bluetooth'
        : 'Connect keyboard';
  const deviceSub = isConnected
    ? `${linkText ?? 'WebHID'}${battery !== null && !charging ? ` · ${battery}%` : charging ? ' · charging' : ''}`
    : bluetoothOnly
      ? `Bluetooth · ${bluetoothBattery !== null ? `${bluetoothBattery}%` : '…'} · battery only`
      : 'USB / 2.4 GHz / Bluetooth';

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
          if (!connected) onConnect();
        }}
        title={connected ? 'Keyboard connected' : 'Open the WebHID picker (wired USB or 2.4 GHz)'}
      >
        <span
          className={`dot ${isConnecting ? 'rec' : connected ? 'on' : ''}`}
          aria-hidden="true"
        />
        <span className="device-copy">
          <strong>{deviceName}</strong>
          <small>{deviceSub}</small>
        </span>
      </button>

      <nav className="nav" role="tablist" aria-label="Sections">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          const disabled = disabledTabs.includes(item.id);
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls={`panel-${item.id}`}
              className={active ? 'active' : ''}
              disabled={disabled}
              title={disabled ? 'Requires Wired USB or 2.4 GHz receiver' : undefined}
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
        <span className="version">webhid + ble</span>
      </div>
    </aside>
  );
};

export const MobileNav: React.FC<{
  activeTab: TabId;
  setActiveTab: (tab: TabId) => void;
  disabledTabs?: TabId[];
}> = ({ activeTab, setActiveTab, disabledTabs = [] }) => (
  <nav className="bottom-nav" role="tablist" aria-label="Sections">
    {NAV_ITEMS.map((item) => {
      const Icon = item.icon;
      const active = activeTab === item.id;
      const disabled = disabledTabs.includes(item.id);
      return (
        <button
          key={item.id}
          type="button"
          role="tab"
          aria-selected={active}
          aria-controls={`panel-${item.id}`}
          className={active ? 'active' : ''}
          disabled={disabled}
          onClick={() => setActiveTab(item.id)}
        >
          <Icon size={18} strokeWidth={1.8} />
          {item.label}
        </button>
      );
    })}
  </nav>
);

import React from 'react';
import { ShieldCheck, Unplug, Usb } from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';
import { NAV_BY_ID, type TabId } from '../navigation';

interface HeaderProps {
  activeTab: TabId;
  isConnected: boolean;
  isConnecting: boolean;
  detectedModel: string;
  linkKind: 'wired' | 'wireless' | null;
  battery: number | null;
  batteryCharging: boolean;
  diagnosticsRecording: boolean;
  onConnect: () => void;
  onDisconnect: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  isConnected,
  isConnecting,
  detectedModel,
  linkKind,
  battery,
  batteryCharging,
  diagnosticsRecording,
  onConnect,
  onDisconnect,
}) => {
  const page = NAV_BY_ID[activeTab];
  const linkLabel = linkKind === 'wireless' ? '2.4 GHz' : linkKind === 'wired' ? 'USB' : null;
  const batteryLevel = battery !== null ? Math.max(0, Math.min(100, battery)) : null;

  return (
    <header className="topbar">
      <div>
        <h1>{page.title}</h1>
        <p className="page-sub">{page.subtitle}</p>
      </div>

      <div className="top-actions">
        <div className="status" title={isConnected ? detectedModel : 'No keyboard connected'}>
          <div>
            <span
              className={`dot ${isConnecting ? 'rec' : isConnected ? 'on' : ''}`}
              aria-hidden="true"
            />
            <span className="device-name">
              {isConnecting ? 'Connecting…' : isConnected ? detectedModel : 'Not connected'}
            </span>
          </div>
          {isConnected && linkLabel && (
            <div className="mono" style={{ fontSize: '0.7rem' }}>
              {linkLabel}
            </div>
          )}
          {batteryLevel !== null && !batteryCharging && (
            <div>
              <span className={`battery-cell ${batteryLevel <= 20 ? 'low' : batteryLevel <= 50 ? 'mid' : ''}`}>
                <i style={{ width: `${Math.max(6, batteryLevel)}%` }} />
              </span>
              {batteryLevel}%
            </div>
          )}
          {batteryCharging && (
            <div>
              <span className="battery-cell">
                <i style={{ width: '100%' }} />
              </span>
              Charging
            </div>
          )}
          {diagnosticsRecording && (
            <div>
              <span className="dot rec" aria-hidden="true" />
              Recording
            </div>
          )}
        </div>

        <span className="safe-chip" title="Only hardware-verified commands are enabled">
          <ShieldCheck size={14} strokeWidth={1.9} />
          Safe mode
        </span>

        <ThemeToggle />

        {isConnected ? (
          <button type="button" className="btn" onClick={onDisconnect} title="Disconnect the keyboard">
            <Unplug size={15} strokeWidth={1.8} />
            <span className="connect-label">Disconnect</span>
          </button>
        ) : (
          <button
            type="button"
            className="btn primary"
            onClick={onConnect}
            disabled={isConnecting}
            title="Open the WebHID device picker"
          >
            <Usb size={15} strokeWidth={1.8} />
            <span className="connect-label">{isConnecting ? 'Connecting…' : 'Connect'}</span>
          </button>
        )}
      </div>
    </header>
  );
};

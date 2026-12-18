import React from 'react';
import { Bluetooth, Unplug, Usb } from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';
import { NAV_BY_ID, type TabId } from '../navigation';
import { linkLabel } from '../types/ajazz';

interface HeaderProps {
  activeTab: TabId;
  isConnected: boolean;
  isConnecting: boolean;
  detectedModel: string;
  linkKind: 'wired' | 'wireless' | null;
  battery: number | null;
  batteryCharging: boolean;
  diagnosticsRecording: boolean;
  bluetoothConnected: boolean;
  bluetoothBattery: number | null;
  bluetoothName: string | null;
  bluetoothOnly: boolean;
  bluetoothConnecting: boolean;
  bluetoothSupported: boolean;
  onConnect: () => void;
  onConnectBluetooth: () => void;
  onDisconnect: () => void;
  onDisconnectBluetooth: () => void;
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
  bluetoothConnected,
  bluetoothBattery,
  bluetoothName,
  bluetoothOnly,
  bluetoothConnecting,
  bluetoothSupported,
  onConnect,
  onConnectBluetooth,
  onDisconnect,
  onDisconnectBluetooth,
}) => {
  const page = NAV_BY_ID[activeTab];
  const linkText = linkKind ? linkLabel(linkKind) : null;
  const batteryLevel = battery !== null ? Math.max(0, Math.min(100, battery)) : null;
  const connected = isConnected || bluetoothOnly;
  const statusName = isConnecting
    ? 'Connecting…'
    : isConnected
      ? detectedModel
      : bluetoothOnly
        ? bluetoothName || 'AK820 Bluetooth'
        : 'Not connected';
  const statusLink = isConnected ? linkText : bluetoothOnly ? 'Bluetooth' : null;
  const statusTitle = connected ? statusName : 'No keyboard connected';

  return (
    <header className="topbar">
      <div>
        <h1>{page.title}</h1>
        <p className="page-sub">{page.subtitle}</p>
      </div>

      <div className="top-actions">
        <div className="status" title={statusTitle}>
          <div>
            <span
              className={`dot ${isConnecting ? 'rec' : connected ? 'on' : ''}`}
              aria-hidden="true"
            />
            <span className="device-name">{statusName}</span>
          </div>
          {statusLink && (
            <div className="mono" style={{ fontSize: '0.7rem' }}>
              {statusLink}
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
          {bluetoothConnected && (
            <div title="Bluetooth battery (read-only)">
              <Bluetooth size={14} strokeWidth={1.8} />
              {bluetoothBattery !== null ? `${bluetoothBattery}%` : '…'}
            </div>
          )}
          {diagnosticsRecording && (
            <div>
              <span className="dot rec" aria-hidden="true" />
              Recording
            </div>
          )}
        </div>

        <ThemeToggle />

        {isConnected ? (
          <button
            type="button"
            className="btn"
            onClick={onDisconnect}
            title="Disconnect the keyboard"
            aria-label="Disconnect keyboard"
          >
            <Unplug size={15} strokeWidth={1.8} />
            <span className="connect-label">Disconnect</span>
          </button>
        ) : bluetoothOnly ? (
          <button
            type="button"
            className="btn"
            onClick={onDisconnectBluetooth}
            title="Disconnect Bluetooth battery reader"
            aria-label="Disconnect Bluetooth battery reader"
          >
            <Unplug size={15} strokeWidth={1.8} />
            <span className="connect-label">Disconnect</span>
          </button>
        ) : (
          <>
            <button
              type="button"
              className="btn"
              onClick={onConnectBluetooth}
              disabled={bluetoothConnecting || !bluetoothSupported}
              title={
                bluetoothSupported
                  ? 'Connect Bluetooth battery (read-only)'
                  : 'Web Bluetooth is not available in this browser'
              }
              aria-label="Connect Bluetooth battery"
            >
              <Bluetooth size={15} strokeWidth={1.8} />
              <span className="connect-label">
                {bluetoothConnecting ? 'Connecting…' : 'Bluetooth battery'}
              </span>
            </button>
            <button
              type="button"
              className="btn primary"
              onClick={onConnect}
              disabled={isConnecting}
              title="Open the WebHID device picker (wired USB or 2.4 GHz receiver)"
              aria-label="Connect keyboard"
            >
              <Usb size={15} strokeWidth={1.8} />
              <span className="connect-label">
                {isConnecting ? 'Connecting…' : 'Connect keyboard'}
              </span>
            </button>
          </>
        )}
      </div>
    </header>
  );
};

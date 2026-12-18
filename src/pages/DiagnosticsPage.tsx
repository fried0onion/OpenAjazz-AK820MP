import React from 'react';
import { Activity, RefreshCw } from 'lucide-react';
import { LogViewer } from '../components/LogViewer';
import { DebugCapturePanel } from '../debug/DebugCapturePanel';
import { device, type DeviceState } from '../services/deviceService';
import type { BluetoothBatteryState } from '../services/bluetoothBattery';
import { linkLabel } from '../types/ajazz';

interface DiagnosticsPageProps {
  state: DeviceState;
  bluetooth: BluetoothBatteryState;
}

export const DiagnosticsPage: React.FC<DiagnosticsPageProps> = ({ state, bluetooth }) => {
  const bluetoothOnly = bluetooth.connected && !state.isConnected;
  const connectionStatus = state.isConnected
    ? 'Connected'
    : bluetoothOnly
      ? 'Bluetooth (battery only)'
      : 'Disconnected';
  const deviceName = state.isConnected
    ? state.deviceName
    : bluetoothOnly
      ? bluetooth.deviceName || 'AK820 Bluetooth'
      : state.deviceName;
  const link = state.isConnected && state.linkKind
    ? linkLabel(state.linkKind)
    : bluetoothOnly
      ? 'Bluetooth'
      : '—';
  const battery = state.isConnected
    ? state.battery !== null
      ? `${state.battery}% · ${state.powerName}`
      : `— · ${state.powerName}`
    : bluetoothOnly
      ? bluetooth.battery !== null
        ? `${bluetooth.battery}% · Bluetooth`
        : '— · waiting for notification'
      : '—';
  const ids = state.isConnected ? `${state.vendorId} / ${state.productId}` : '—';
  const interfaceLabel = state.isConnected
    ? 'usage 0xFF02 / 0x02'
    : bluetoothOnly
      ? 'Battery Service 0x180F / 0x2A19'
      : '—';
  const reportLabel = state.isConnected
    ? '64 B · report ID 0'
    : bluetoothOnly
      ? 'GATT notify / read'
      : '—';

  return (
    <div className="stack">
      <section className="card">
        <div className="card-head">
          <h3>Device</h3>
          <Activity size={16} strokeWidth={1.8} className="muted" />
        </div>
        <div className="kv-grid">
          <div>
            <span className="eyebrow">Status</span>
            <strong>{connectionStatus}</strong>
          </div>
          <div>
            <span className="eyebrow">Device</span>
            <strong>{deviceName}</strong>
          </div>
          <div>
            <span className="eyebrow">Link</span>
            <strong>{link}</strong>
          </div>
          <div>
            <span className="eyebrow">VID / PID</span>
            <strong className="mono">{ids}</strong>
          </div>
          <div>
            <span className="eyebrow">Battery</span>
            <strong>{battery}</strong>
          </div>
          <div>
            <span className="eyebrow">Interface</span>
            <strong className="mono">{interfaceLabel}</strong>
          </div>
          <div>
            <span className="eyebrow">Report</span>
            <strong className="mono">{reportLabel}</strong>
          </div>
        </div>
        <div className="row">
          <button
            type="button"
            className="btn sm"
            onClick={() => void device.refreshStatus()}
            disabled={!state.isConnected}
          >
            <RefreshCw size={14} />
            Refresh status
          </button>
        </div>
      </section>

      <LogViewer logs={state.logs} onClear={() => device.clearLogs()} />
      <DebugCapturePanel isConnected={state.isConnected} linkKind={state.linkKind} />
    </div>
  );
};

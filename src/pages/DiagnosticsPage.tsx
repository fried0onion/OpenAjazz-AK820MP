import React from 'react';
import { Activity, RefreshCw } from 'lucide-react';
import { LogViewer } from '../components/LogViewer';
import { DebugCapturePanel } from '../debug/DebugCapturePanel';
import { device, type DeviceState } from '../services/deviceService';

interface DiagnosticsPageProps {
  state: DeviceState;
}

export const DiagnosticsPage: React.FC<DiagnosticsPageProps> = ({ state }) => (
  <div className="stack">
    <section className="card">
      <div className="card-head">
        <h3>Device</h3>
        <Activity size={16} strokeWidth={1.8} className="muted" />
      </div>
      <div className="kv-grid">
        <div>
          <span className="eyebrow">Status</span>
          <strong>{state.isConnected ? 'Connected' : 'Disconnected'}</strong>
        </div>
        <div>
          <span className="eyebrow">Device</span>
          <strong>{state.deviceName}</strong>
        </div>
        <div>
          <span className="eyebrow">Link</span>
          <strong>{state.linkKind ?? '—'}</strong>
        </div>
        <div>
          <span className="eyebrow">VID / PID</span>
          <strong className="mono">{state.vendorId} / {state.productId}</strong>
        </div>
        <div>
          <span className="eyebrow">Battery</span>
          <strong>{state.battery !== null ? `${state.battery}%` : '—'} · {state.powerName}</strong>
        </div>
        <div>
          <span className="eyebrow">Interface</span>
          <strong className="mono">usage 0xFF02 / 0x02</strong>
        </div>
        <div>
          <span className="eyebrow">Report</span>
          <strong className="mono">64 B · report ID 0</strong>
        </div>
      </div>
      <div className="row">
        <button type="button" className="btn sm" onClick={() => void device.refreshStatus()} disabled={!state.isConnected}>
          <RefreshCw size={14} />
          Refresh status
        </button>
      </div>
    </section>

    <LogViewer logs={state.logs} onClear={() => device.clearLogs()} />
    <DebugCapturePanel isConnected={state.isConnected} linkKind={state.linkKind} />
  </div>
);

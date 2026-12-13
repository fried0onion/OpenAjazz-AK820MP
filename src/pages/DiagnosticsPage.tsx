import React from 'react';
import { Activity, RefreshCw, ShieldCheck, ShieldOff } from 'lucide-react';
import { LogViewer } from '../components/LogViewer';
import { DebugCapturePanel } from '../debug/DebugCapturePanel';
import { device, type DeviceState } from '../services/deviceService';
import { SAFE_MODE } from '../services/ajazz';

interface DiagnosticsPageProps {
  state: DeviceState;
}

const ALLOWED = [
  ['0x07', 'set lighting (verified)'],
  ['0x09', 'begin live stream (verified)'],
  ['0x0B', 'prepare custom per-key mode (verified)'],
  ['0x0C', 'sleep timer (vendor settings)'],
  ['0x0D', 'key response gear (vendor settings)'],
  ['0x0E', 'status / battery (verified)'],
  ['0x10', 'Fn switch (vendor settings)'],
  ['0xF0–0xF5', 'live frame chunks (verified)'],
  ['0xF6–0xFB', 'stored per-key chunks (verified)'],
];

const BLOCKED = [
  ['0x00–0x02', 'macro block — not hardware-verified'],
  ['0x04', 'key assignment — hardware test pending'],
  ['0x08', 'restore defaults — destructive, not exposed'],
  ['0x0F', 'keymap batch/reset — can leave keys unmapped'],
  ['0x0A', 'unknown vendor command'],
];

export const DiagnosticsPage: React.FC<DiagnosticsPageProps> = ({ state }) => (
  <div className="stack">
    <div className="cards two">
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

      <section className="card">
        <div className="card-head">
          <h3>Command allowlist</h3>
          <ShieldCheck size={16} strokeWidth={1.8} style={{ color: 'var(--color-success)' }} />
        </div>
        <p className="muted" style={{ margin: 0, fontSize: '0.8rem' }}>
          The transport refuses every command not listed here before a HID report is produced.
        </p>
        <div className="cmd-list">
          {ALLOWED.map(([cmd, description]) => (
            <div key={cmd} className="cmd-row allowed">
              <span className="mono">{cmd}</span>
              <span>{description}</span>
            </div>
          ))}
        </div>
        <div className="row" style={{ gap: '0.4rem' }}>
          <span className="badge accent">{SAFE_MODE.commands.length} command bytes</span>
          <span className="badge">+ frame ranges</span>
        </div>
      </section>
    </div>

    <section className="card">
      <div className="card-head">
        <h3>Blocked on purpose</h3>
        <ShieldOff size={16} strokeWidth={1.8} style={{ color: 'var(--color-warning)' }} />
      </div>
      <div className="cmd-list">
        {BLOCKED.map(([cmd, description]) => (
          <div key={cmd} className="cmd-row blocked">
            <span className="mono">{cmd}</span>
            <span>{description}</span>
          </div>
        ))}
      </div>
    </section>

    <LogViewer logs={state.logs} onClear={() => device.clearLogs()} />
    <DebugCapturePanel isConnected={state.isConnected} linkKind={state.linkKind} />
  </div>
);

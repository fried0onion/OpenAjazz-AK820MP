import React, { useRef, useState } from 'react';
import { ArchiveRestore, Check, ClipboardCopy, Download, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { COLORWAYS, EFFECT_BY_MODE, RESPONSE_OPTIONS, SLEEP_OPTIONS, STORAGE_KEY } from '../types/ajazz';
import { device, type DeviceState } from '../services/deviceService';

interface BackupPageProps {
  state: DeviceState;
}

export const BackupPage: React.FC<BackupPageProps> = ({ state }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const download = () => {
    const json = device.exportConfig();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    anchor.href = url;
    anchor.download = `openajazz-ak820-backup-${stamp}.json`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage({ ok: true, text: 'Backup downloaded.' });
  };

  const copy = async () => {
    await navigator.clipboard.writeText(device.exportConfig());
    setMessage({ ok: true, text: 'Configuration copied to the clipboard.' });
  };

  const importFile = async (file: File | null) => {
    if (!file) return;
    const text = await file.text();
    const result = device.importConfig(text);
    setMessage({ ok: result.ok, text: result.message });
    if (inputRef.current) inputRef.current.value = '';
  };

  const apply = async () => {
    await device.applySavedProfile();
    setMessage({ ok: true, text: 'Saved profile sent to the keyboard.' });
  };

  const reset = () => {
    if (!window.confirm('Clear the locally remembered profile in this browser? Nothing is written to the keyboard.')) {
      return;
    }
    device.resetLocalConfig();
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
    setMessage({ ok: true, text: 'Local profile cleared. The keyboard was not touched.' });
  };

  const effectName = EFFECT_BY_MODE[state.lighting.mode]?.name ?? `Mode ${state.lighting.mode}`;
  const sleepLabel = SLEEP_OPTIONS.find((option) => option.value === state.settings.sleep)?.label ?? '—';
  const responseLabel = RESPONSE_OPTIONS.find((option) => option.value === state.settings.response)?.label ?? '—';
  const colorway = COLORWAYS.find((option) => option.id === state.colorway)?.label ?? state.colorway;
  const lit = Object.values(state.colors).filter((color) => color.toLowerCase() !== '#000000').length;

  return (
    <div className="stack">
      <section className="welcome" style={{ alignItems: 'flex-start' }}>
        <div>
          <h2>Backup what this app is allowed to write</h2>
          <p>
            The backup contains lighting, the stored per-key map, sleep/response/Fn settings and the
            visual colourway. It deliberately excludes key remaps, macros and firmware state — those
            write paths are disabled for safety.
          </p>
        </div>
        <span className="badge">
          <ShieldCheck size={12} /> verified fields only
        </span>
      </section>

      <div className="cards three">
        <div className="card">
          <span className="eyebrow">Lighting</span>
          <strong className="stat-value">{state.lightsOff ? 'LEDs off' : effectName}</strong>
          <span className="muted" style={{ fontSize: '0.78rem' }}>
            Brightness {state.lighting.brightness}/5 · speed {state.lighting.speed}/5 ·{' '}
            {state.lighting.direction === 0 ? 'L→R' : 'R→L'}
          </span>
        </div>
        <div className="card">
          <span className="eyebrow">Per-key map</span>
          <strong className="stat-value">{lit} lit slots</strong>
          <span className="muted" style={{ fontSize: '0.78rem' }}>
            {Object.keys(state.colors).length} entries remembered · mode 24
          </span>
        </div>
        <div className="card">
          <span className="eyebrow">Settings</span>
          <strong className="stat-value">{sleepLabel}</strong>
          <span className="muted" style={{ fontSize: '0.78rem' }}>
            Sleep · {responseLabel} · Fn {state.settings.fnSwitch ? 'on' : 'off'} · {colorway}
          </span>
        </div>
      </div>

      <div className="cards two">
        <section className="card">
          <div className="card-head">
            <h3>Export</h3>
            <Download size={16} strokeWidth={1.8} className="muted" />
          </div>
          <p className="muted" style={{ margin: 0, fontSize: '0.82rem' }}>
            Download a JSON file with the current profile. It contains no secrets, account data or
            telemetry.
          </p>
          <div className="row">
            <button type="button" className="btn primary" onClick={download}>
              <Download size={15} />
              Download JSON
            </button>
            <button type="button" className="btn" onClick={() => void copy()}>
              <ClipboardCopy size={15} />
              Copy to clipboard
            </button>
          </div>
        </section>

        <section className="card">
          <div className="card-head">
            <h3>Import</h3>
            <Upload size={16} strokeWidth={1.8} className="muted" />
          </div>
          <p className="muted" style={{ margin: 0, fontSize: '0.82rem' }}>
            Load a backup into this browser. Importing never writes to the keyboard; review the
            values, then use “Apply saved profile”.
          </p>
          <div className="row">
            <input
              ref={inputRef}
              type="file"
              accept="application/json,.json"
              style={{ display: 'none' }}
              onChange={(event) => void importFile(event.target.files?.[0] ?? null)}
            />
            <button type="button" className="btn" onClick={() => inputRef.current?.click()}>
              <Upload size={15} />
              Choose JSON…
            </button>
            <button type="button" className="btn primary" onClick={() => void apply()} disabled={!state.isConnected}>
              <ArchiveRestore size={15} />
              Apply saved profile
            </button>
          </div>
          {!state.isConnected && (
            <p className="muted" style={{ margin: 0, fontSize: '0.76rem' }}>
              Connect the keyboard to apply the profile.
            </p>
          )}
        </section>
      </div>

      {message && (
        <p className={`inline-note ${message.ok ? 'success' : 'danger'}`}>
          {message.ok ? <Check size={15} /> : <Trash2 size={15} />}
          {message.text}
        </p>
      )}

      <section className="card">
        <div className="card-head">
          <h3>Local profile</h3>
          <Trash2 size={15} strokeWidth={1.8} className="muted" />
        </div>
        <p className="muted" style={{ margin: 0, fontSize: '0.82rem' }}>
          Clear the values this browser remembers. Use the keyboard&apos;s own{' '}
          <span className="mono">Fn + Space</span> hold if you actually want a hardware factory
          reset — this app never sends that command.
        </p>
        <div className="row">
          <button type="button" className="btn danger" onClick={reset}>
            <Trash2 size={15} />
            Clear local profile
          </button>
        </div>
      </section>
    </div>
  );
};

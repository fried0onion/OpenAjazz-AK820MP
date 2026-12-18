import React from 'react';
import { ArchiveRestore, Gauge, Palette, Timer, ToggleLeft } from 'lucide-react';
import { RESPONSE_OPTIONS, SLEEP_OPTIONS } from '../types/ajazz';
import { device, type DeviceState } from '../services/deviceService';
import { KeyboardCanvas } from '../components/KeyboardCanvas';

interface SettingsPageProps {
  state: DeviceState;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({ state }) => (
  <div className="stack">
    <div className="cards two">
      <section className="card">
        <div className="card-head">
          <h3>Sleep timer</h3>
          <Timer size={16} strokeWidth={1.8} className="muted" />
        </div>
        <div className="seg vertical" role="radiogroup" aria-label="Sleep timer">
          {SLEEP_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={state.settings.sleep === option.value}
              className={state.settings.sleep === option.value ? 'active' : ''}
              onClick={() => void device.setSleep(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
        <p className="muted" style={{ margin: 0, fontSize: '0.75rem' }}>
          Sent with the vendor <span className="mono">0x0C</span> command. The keyboard has no
          read-back, so this reflects the last value saved or sent from this browser.
        </p>
      </section>

      <section className="card">
        <div className="card-head">
          <h3>Key response</h3>
          <Gauge size={16} strokeWidth={1.8} className="muted" />
        </div>
        <div className="seg vertical" role="radiogroup" aria-label="Key response">
          {RESPONSE_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={state.settings.response === option.value}
              className={state.settings.response === option.value ? 'active' : ''}
              onClick={() => void device.setResponse(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
        <p className="muted" style={{ margin: 0, fontSize: '0.75rem' }}>
          Vendor <span className="mono">0x0D</span> gear setting. The report is sent, but the
          response-time effect has not been independently measured on hardware.
        </p>
      </section>
    </div>

    <section className="card">
      <div className="card-head">
        <h3>Fn switch</h3>
        <ToggleLeft size={16} strokeWidth={1.8} className="muted" />
      </div>
      <div className="row between">
        <div>
          <div style={{ fontWeight: 600, fontSize: '0.85rem' }}>Fn / media priority</div>
          <div className="muted" style={{ fontSize: '0.8rem' }}>
            Sends the vendor <span className="mono">0x10</span> flag. No visible change was observed
            in published hardware tests, so treat it as experimental.
          </div>
        </div>
        <label className="switch">
          <input
            type="checkbox"
            checked={state.settings.fnSwitch}
            onChange={(event) => void device.setFnSwitch(event.target.checked)}
          />
          <span className="track" />
        </label>
      </div>
    </section>

    <section className="card">
      <div className="card-head">
        <h3>Keyboard appearance</h3>
        <Palette size={16} strokeWidth={1.8} className="muted" />
      </div>
      <p className="muted" style={{ margin: 0, fontSize: '0.8rem' }}>
        Follows the active theme automatically: dark mode renders Graphite / Yellow, light mode
        renders Retro / Orange. This is visual only and never changes the keyboard.
      </p>
      <div style={{ maxWidth: 420 }}>
        <KeyboardCanvas appearance="product" showLabels={false} glow={false} />
      </div>
    </section>

    <section className="card">
      <div className="card-head">
        <h3>Apply saved profile</h3>
        <ArchiveRestore size={16} strokeWidth={1.8} className="muted" />
      </div>
      <p className="muted" style={{ margin: 0, fontSize: '0.8rem' }}>
        Re-sends the stored lighting or per-key map plus sleep, response and Fn settings. Use it
        after reconnecting or after changing things with Fn shortcuts.
      </p>
      <div className="row">
        <button type="button" className="btn primary" onClick={() => void device.applySavedProfile()} disabled={!state.isConnected}>
          Apply saved profile
        </button>
      </div>
    </section>
  </div>
);

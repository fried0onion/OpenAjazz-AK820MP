import React from 'react';
import { Gauge, Moon, Palette, ShieldCheck, Timer, ToggleLeft } from 'lucide-react';
import { COLORWAYS, RESPONSE_OPTIONS, SLEEP_OPTIONS } from '../types/ajazz';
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
        <p className="muted" style={{ margin: 0, fontSize: '0.76rem' }}>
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
        <p className="muted" style={{ margin: 0, fontSize: '0.76rem' }}>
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
          <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>Fn / media priority</div>
          <div className="muted" style={{ fontSize: '0.78rem' }}>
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
        <h3>Keyboard colourway</h3>
        <Palette size={16} strokeWidth={1.8} className="muted" />
      </div>
      <p className="muted" style={{ margin: 0, fontSize: '0.8rem' }}>
        Visual only — this never changes the keyboard. It selects which retail shell the overview
        and painters render.
      </p>
      <div className="colorway-grid">
        {COLORWAYS.map((option) => (
          <button
            key={option.id}
            type="button"
            className={`colorway-card ${state.colorway === option.id ? 'active' : ''}`}
            onClick={() => device.setColorway(option.id)}
          >
            <div className="colorway-preview">
              <KeyboardCanvas colorway={option.id} appearance="product" showLabels={false} glow={false} />
            </div>
            <strong>{option.label}</strong>
            <span className="muted">{option.hint}</span>
          </button>
        ))}
      </div>
    </section>

    <div className="cards two">
      <section className="card">
        <div className="card-head">
          <h3>Apply saved profile</h3>
          <ShieldCheck size={16} strokeWidth={1.8} className="muted" />
        </div>
        <p className="muted" style={{ margin: 0, fontSize: '0.82rem' }}>
          Re-sends the stored lighting or per-key map plus sleep, response and Fn settings. Use it
          after reconnecting or after changing things with Fn shortcuts.
        </p>
        <div className="row">
          <button type="button" className="btn primary" onClick={() => void device.applySavedProfile()} disabled={!state.isConnected}>
            Apply saved profile
          </button>
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <h3>What is never sent</h3>
          <Moon size={16} strokeWidth={1.8} className="muted" />
        </div>
        <ul className="plain-list">
          <li>Firmware updates or bootloader commands</li>
          <li>Factory reset (<span className="mono">0x08</span>) or keymap batch reset (<span className="mono">0x0F</span>)</li>
          <li>Key assignment (<span className="mono">0x04</span>) or macro blocks (<span className="mono">0x00–0x02</span>)</li>
          <li>Unknown vendor command <span className="mono">0x0A</span></li>
        </ul>
      </section>
    </div>
  </div>
);

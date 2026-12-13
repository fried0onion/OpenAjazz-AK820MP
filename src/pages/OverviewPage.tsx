import React, { useState } from 'react';
import { Battery, BatteryCharging, Cpu, Gauge, Keyboard, Power, RefreshCw, Usb, Wifi } from 'lucide-react';
import { KeyboardCanvas } from '../components/KeyboardCanvas';
import { KEY_BY_LED, codeName, usageLabel } from '../types/ajazz';
import { device, type DeviceState } from '../services/deviceService';

interface OverviewPageProps {
  state: DeviceState;
  onConnect: () => void;
}

export const OverviewPage: React.FC<OverviewPageProps> = ({ state, onConnect }) => {
  const [selectedLed, setSelectedLed] = useState<number | null>(null);
  const batteryLevel = state.battery !== null ? Math.max(0, Math.min(100, state.battery)) : null;
  const selected = selectedLed !== null ? KEY_BY_LED[selectedLed] : null;

  return (
    <div className="stack">
      {!state.isConnected && (
        <section className="welcome">
          <div>
            <h2>Connect your AK820 Max Plus</h2>
            <p>
              Plug in the USB cable or the 2.4 GHz receiver, then pick the keyboard in the browser
              dialog. WebHID works in Chromium browsers over HTTPS or localhost. Only the dedicated
              configuration interface is used.
            </p>
          </div>
          <button type="button" className="btn primary" onClick={onConnect} disabled={state.isConnecting}>
            <Usb size={15} strokeWidth={1.8} />
            {state.isConnecting ? 'Opening picker…' : 'Connect keyboard'}
          </button>
        </section>
      )}

      <section className="stage">
        <KeyboardCanvas
          selectedLed={selectedLed}
          onSelectKey={setSelectedLed}
          colorway={state.colorway}
          appearance="product"
        />
        <div className="stage-hint">
          AK820 Max Plus · click a key to inspect it · 82 keys + rotary knob
        </div>
      </section>

      <div className="cards three">
        <div className="card">
          <div className="card-head">
            <h3>Keyboard</h3>
            <Cpu size={16} strokeWidth={1.8} className="muted" />
          </div>
          <div>
            <div className="stat-value">{state.detectedModel}</div>
            <div className="muted" style={{ fontSize: '0.8rem' }}>
              75% ANSI · 82 keys + rotary knob · south-facing RGB
            </div>
          </div>
          <div className="mono faint" style={{ fontSize: '0.72rem' }}>
            VID {state.vendorId} · PID {state.productId}
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <h3>Battery</h3>
            {state.onCharger ? (
              <BatteryCharging size={16} strokeWidth={1.8} style={{ color: 'var(--color-success)' }} />
            ) : (
              <Battery size={16} strokeWidth={1.8} className="muted" />
            )}
          </div>
          <div>
            <div className="stat-value">
              {state.onCharger
                ? state.battery !== null
                  ? `Charging · ${batteryLevel}%`
                  : 'Charging'
                : batteryLevel !== null
                  ? `${batteryLevel}%`
                  : '—'}
            </div>
            {batteryLevel !== null && (
              <div className="battery-bar" style={{ marginTop: '0.5rem' }}>
                <i
                  style={{
                    width: `${batteryLevel}%`,
                    background:
                      batteryLevel > 50
                        ? 'var(--color-success)'
                        : batteryLevel > 20
                          ? 'var(--color-warning)'
                          : 'var(--color-danger)',
                  }}
                />
              </div>
            )}
          </div>
          <div className="muted" style={{ fontSize: '0.76rem' }}>
            {state.isConnected
              ? state.linkKind === 'wireless'
                ? `${state.powerName}. Charging state is not reported reliably over 2.4 GHz.`
                : state.powerName
              : 'Connect over USB or 2.4 GHz to read the status reply.'}
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <h3>Connection</h3>
            {state.linkKind === 'wireless' ? (
              <Wifi size={16} strokeWidth={1.8} className="muted" />
            ) : (
              <Usb size={16} strokeWidth={1.8} className="muted" />
            )}
          </div>
          <div>
            <div className="stat-value">
              {state.isConnected
                ? state.linkKind === 'wireless'
                  ? '2.4 GHz receiver'
                  : 'Wired USB'
                : 'Disconnected'}
            </div>
            <div className="muted" style={{ fontSize: '0.8rem' }}>
              {state.isConnected
                ? state.linkKind === 'wireless'
                  ? 'Lighting, per-key colours, live frames and status are available over the receiver.'
                  : 'Lighting, per-key colours, live frames and status are available over USB.'
                : 'WebHID is not attached yet.'}
            </div>
          </div>
          <div className="row" style={{ gap: '0.4rem' }}>
            <button type="button" className="btn sm" onClick={() => void device.refreshStatus()} disabled={!state.isConnected}>
              <RefreshCw size={14} />
              Refresh status
            </button>
            {state.lightsOff ? (
              <button type="button" className="btn sm" onClick={() => void device.lightsOn()}>
                <Power size={14} />
                Lights on
              </button>
            ) : (
              <button type="button" className="btn sm" onClick={() => void device.lightsOff()}>
                <Power size={14} />
                Lights off
              </button>
            )}
          </div>
        </div>
      </div>

      <section className="card">
        <div className="card-head">
          <h3>Selected key</h3>
          <Keyboard size={15} strokeWidth={1.8} className="muted" />
        </div>
        {selected ? (
          <div className="kv-grid">
            <div>
              <span className="eyebrow">Keycap</span>
              <strong>{selected.label}</strong>
            </div>
            <div>
              <span className="eyebrow">HID usage</span>
              <strong className="mono">
                {usageLabel(selected.code)} · 0x{selected.code.toString(16).toUpperCase()}
              </strong>
            </div>
            <div>
              <span className="eyebrow">LED slot</span>
              <strong className="mono">{selected.led}</strong>
            </div>
            <div>
              <span className="eyebrow">Matrix</span>
              <strong className="mono">
                r{selected.row} · c{selected.col}
              </strong>
            </div>
            <div>
              <span className="eyebrow">Colour</span>
              <strong className="mono">{state.colors[selected.led] ?? 'not painted'}</strong>
            </div>
            <div>
              <span className="eyebrow">Code name</span>
              <strong className="mono">{codeName(selected.code)}</strong>
            </div>
          </div>
        ) : (
          <p className="muted" style={{ margin: 0, fontSize: '0.84rem' }}>
            Click a key on the board to inspect its HID usage, LED slot and current per-key colour.
          </p>
        )}
      </section>

      <section className="welcome" style={{ borderLeftColor: 'var(--color-info)' }}>
        <div>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <Gauge size={17} strokeWidth={1.8} />
            Battery display shortcut
          </h2>
          <p>
            Hold <strong>Fn + Backspace</strong> to show the charge level on the number row. This is
            firmware behaviour and only works while unplugged over 2.4 GHz or Bluetooth.
          </p>
        </div>
      </section>
    </div>
  );
};

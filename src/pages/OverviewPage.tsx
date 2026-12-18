import React, { useState } from 'react';
import { Battery, BatteryCharging, Bluetooth, Cpu, Gauge, Keyboard, Power, RefreshCw, Usb, Wifi } from 'lucide-react';
import { KeyboardCanvas } from '../components/KeyboardCanvas';
import { KEY_BY_LED, codeName, usageLabel } from '../types/ajazz';
import { device, type DeviceState } from '../services/deviceService';
import { bluetoothBattery, type BluetoothBatteryState } from '../services/bluetoothBattery';

interface OverviewPageProps {
  state: DeviceState;
  bluetooth: BluetoothBatteryState;
  bluetoothOnly: boolean;
  onConnect: () => void;
  onConnectBluetooth: () => void;
}

export const OverviewPage: React.FC<OverviewPageProps> = ({
  state,
  bluetooth,
  bluetoothOnly,
  onConnect,
  onConnectBluetooth,
}) => {
  const [selectedLed, setSelectedLed] = useState<number | null>(null);
  const batteryLevel = state.battery !== null ? Math.max(0, Math.min(100, state.battery)) : null;
  const bluetoothLevel =
    bluetooth.battery !== null ? Math.max(0, Math.min(100, bluetooth.battery)) : null;
  const shownBattery = batteryLevel ?? bluetoothLevel;
  const batteryFromBluetooth = batteryLevel === null && bluetoothLevel !== null;
  const selected = selectedLed !== null ? KEY_BY_LED[selectedLed] : null;

  return (
    <div className="stack">
      {!state.isConnected && !bluetooth.connected && (
        <section className="welcome">
          <div>
            <h2>Connect your AK820 Max Plus</h2>
            <p>
              Plug in the USB cable or the 2.4 GHz receiver, then pick the keyboard in the browser
              dialog — wired USB and the receiver are detected automatically. For Bluetooth, use the
              battery-only option (no lighting or remapping is written over Bluetooth).
            </p>
          </div>
          <div className="row" style={{ gap: '0.5rem' }}>
            <button
              type="button"
              className="btn"
              onClick={onConnectBluetooth}
              disabled={bluetooth.connecting || !bluetooth.supported}
              title={
                bluetooth.supported
                  ? 'Read battery percentage over Bluetooth (read-only)'
                  : 'Web Bluetooth is not available in this browser'
              }
            >
              <Bluetooth size={15} strokeWidth={1.8} />
              {bluetooth.connecting ? 'Connecting…' : 'Bluetooth battery'}
            </button>
            <button
              type="button"
              className="btn primary"
              onClick={onConnect}
              disabled={state.isConnecting}
              title="Open the WebHID picker; wired USB and the 2.4 GHz receiver are auto-detected"
            >
              <Usb size={15} strokeWidth={1.8} />
              {state.isConnecting ? 'Opening picker…' : 'Connect keyboard'}
            </button>
          </div>
        </section>
      )}

      {bluetoothOnly && (
        <section className="welcome" style={{ borderLeftColor: 'var(--color-info)' }}>
          <div>
            <h2>Connected via Bluetooth — battery only</h2>
            <p>
              This connection reads the standard Bluetooth Battery Service only. Lighting, per-key
              colours, live frames, settings and backups require USB or 2.4 GHz; nothing is written
              over Bluetooth.
            </p>
          </div>
          <span className="badge accent">battery only</span>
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
                : shownBattery !== null
                  ? `${shownBattery}%`
                  : '—'}
            </div>
            {shownBattery !== null && (
              <div className="battery-bar" style={{ marginTop: '0.5rem' }}>
                <i
                  style={{
                    width: `${shownBattery}%`,
                    background:
                      shownBattery > 50
                        ? 'var(--color-success)'
                        : shownBattery > 20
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
              : batteryFromBluetooth
                ? 'Bluetooth battery · read-only.'
                : 'Connect over USB, 2.4 GHz or Bluetooth to read the battery.'}
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <h3>Connection</h3>
            {state.isConnected ? (
              state.linkKind === 'wireless' ? (
                <Wifi size={16} strokeWidth={1.8} className="muted" />
              ) : (
                <Usb size={16} strokeWidth={1.8} className="muted" />
              )
            ) : bluetoothOnly ? (
              <Bluetooth size={16} strokeWidth={1.8} className="muted" />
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
                : bluetoothOnly
                  ? 'Bluetooth'
                  : 'Disconnected'}
            </div>
            <div className="muted" style={{ fontSize: '0.8rem' }}>
              {state.isConnected
                ? state.linkKind === 'wireless'
                  ? 'Lighting, per-key colours, live frames and status are available over the receiver.'
                  : 'Lighting, per-key colours, live frames and status are available over USB.'
                : bluetoothOnly
                  ? 'Battery only. No RGB, remapping or settings are written over Bluetooth.'
                  : 'WebHID is not attached yet.'}
            </div>
          </div>
          {state.isConnected && (
            <div className="row" style={{ gap: '0.4rem' }}>
              <button type="button" className="btn sm" onClick={() => void device.refreshStatus()}>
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
          )}
        </div>
      </div>

      <section className="card">
        <div className="card-head">
          <h3>Bluetooth battery</h3>
          <Bluetooth size={16} strokeWidth={1.8} className="muted" />
        </div>
        <p className="muted" style={{ margin: 0, fontSize: '0.8rem' }}>
          Optional read-only percentage from the standard Bluetooth Battery Service (0x180F /
          0x2A19). Switch the keyboard to Bluetooth mode and pair it with this computer; lighting,
          per-key colours and remapping remain USB / 2.4 GHz only.
        </p>

        {!bluetooth.supported ? (
          <p className="inline-note warning">
            Web Bluetooth is not available in this browser. Use Chrome, Edge or Opera over HTTPS or
            localhost. On Linux you may need to enable Web Bluetooth in chrome://flags.
          </p>
        ) : bluetooth.connected ? (
          <div className="row between" style={{ gap: '1rem', flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: 180 }}>
              <div className="stat-value">
                {bluetoothLevel !== null ? `${bluetoothLevel}%` : 'Waiting for battery…'}
              </div>
              <div className="muted" style={{ fontSize: '0.76rem' }}>
                {bluetooth.deviceName ?? 'Bluetooth device'} · notifications
              </div>
              {bluetoothLevel !== null && (
                <div className="battery-bar" style={{ marginTop: '0.5rem', maxWidth: 260 }}>
                  <i
                    style={{
                      width: `${bluetoothLevel}%`,
                      background:
                        bluetoothLevel > 50
                          ? 'var(--color-success)'
                          : bluetoothLevel > 20
                            ? 'var(--color-warning)'
                            : 'var(--color-danger)',
                    }}
                  />
                </div>
              )}
            </div>
            <button
              type="button"
              className="btn sm"
              onClick={() => void bluetoothBattery.disconnect()}
            >
              Disconnect
            </button>
          </div>
        ) : (
          <div className="row" style={{ gap: '0.6rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn sm primary"
              disabled={bluetooth.connecting}
              onClick={() => void bluetoothBattery.connect()}
            >
              <Bluetooth size={14} strokeWidth={1.8} />
              {bluetooth.connecting ? 'Connecting…' : 'Connect Bluetooth battery'}
            </button>
            {bluetooth.error && (
              <span className="muted" style={{ fontSize: '0.76rem' }}>
                {bluetooth.error}
              </span>
            )}
          </div>
        )}

        {bluetooth.connected && bluetooth.battery === null && (
          <p className="muted" style={{ margin: 0, fontSize: '0.76rem' }}>
            Waiting for a battery notification. The keyboard may not expose the standard Battery
            Service over Bluetooth.
          </p>
        )}
      </section>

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

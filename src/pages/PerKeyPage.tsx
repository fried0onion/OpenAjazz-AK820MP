import React, { useEffect, useState } from 'react';
import { Check, RotateCcw, Send, Sparkles } from 'lucide-react';
import { COLOR_PRESETS, KEYS } from '../types/ajazz';
import { device, type DeviceState } from '../services/deviceService';
import { KeyboardCanvas } from '../components/KeyboardCanvas';

interface PerKeyPageProps {
  state: DeviceState;
}

const BLACK = '#000000';

function hslToHex(hue: number, saturation = 100, lightness = 50): string {
  const l = lightness / 100;
  const a = (saturation * Math.min(l, 1 - l)) / 100;
  const f = (n: number) => {
    const k = (n + hue / 30) % 12;
    const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

export const PerKeyPage: React.FC<PerKeyPageProps> = ({ state }) => {
  const [draft, setDraft] = useState<Record<number, string>>(state.colors);
  const [brush, setBrush] = useState('#00e5ff');
  const [brightness, setBrightness] = useState(state.lighting.brightness);
  const [status, setStatus] = useState<string | null>(null);

  // The painter is a draft, but an imported/reloaded profile should replace it.
  /* oxlint-disable react/set-state-in-effect */
  useEffect(() => {
    setDraft(state.colors);
    setBrightness(state.lighting.brightness);
  }, [state.colors, state.lighting.brightness]);
  /* oxlint-enable react/set-state-in-effect */

  const paint = (led: number) => {
    setDraft((current) => ({ ...current, [led]: brush }));
  };

  const fillAll = () => {
    const next: Record<number, string> = {};
    KEYS.forEach((key) => {
      next[key.led] = brush;
    });
    setDraft(next);
  };

  const clearAll = () => {
    const next: Record<number, string> = {};
    KEYS.forEach((key) => {
      next[key.led] = BLACK;
    });
    setDraft(next);
  };

  const gamer = () => {
    const next: Record<number, string> = {};
    KEYS.forEach((key) => {
      next[key.led] = '#080c14';
    });
    [55, 59, 60, 61].forEach((led) => {
      next[led] = '#ff2f6d';
    });
    [78, 99, 100, 101].forEach((led) => {
      next[led] = '#00e5ff';
    });
    [15, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26].forEach((led) => {
      next[led] = '#ffb300';
    });
    setDraft(next);
  };

  const rainbow = () => {
    const next: Record<number, string> = {};
    KEYS.forEach((key) => {
      next[key.led] = hslToHex(Math.round((key.col / 15) * 360));
    });
    setDraft(next);
  };

  const send = async () => {
    setStatus('Sending…');
    const ok = await device.sendPerKey(draft, brightness);
    setStatus(ok ? 'Stored on the keyboard' : state.isConnected ? 'Send failed — see Diagnostics' : 'Saved locally; connect to send');
    window.setTimeout(() => setStatus(null), 3000);
  };

  const litCount = Object.values(draft).filter((color) => color.toLowerCase() !== BLACK).length;

  return (
    <div className="stack">
      <div className="card">
        <div className="row between" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
          <div className="row">
            <span className="field-label" style={{ margin: 0 }}>
              Brush
            </span>
            <input
              type="color"
              aria-label="Brush colour"
              value={brush}
              onChange={(event) => setBrush(event.target.value)}
              className="color-input"
            />
            <span className="mono badge">{brush.toUpperCase()}</span>
            <div className="row" style={{ gap: '0.35rem', paddingLeft: '0.6rem', borderLeft: '1px solid var(--color-line)' }}>
              {COLOR_PRESETS.slice(0, 6).map((preset) => (
                <button
                  key={preset.hex}
                  type="button"
                  className={`swatch ${brush.toLowerCase() === preset.hex.toLowerCase() ? 'active' : ''}`}
                  style={{ backgroundColor: preset.hex, width: 24, height: 24 }}
                  title={preset.label}
                  onClick={() => setBrush(preset.hex)}
                />
              ))}
            </div>
          </div>

          <div className="row">
            <button type="button" className="btn sm" onClick={fillAll}>
              Fill all
            </button>
            <button type="button" className="btn sm" onClick={gamer}>
              WASD gamer
            </button>
            <button type="button" className="btn sm" onClick={rainbow}>
              <Sparkles size={14} strokeWidth={1.8} />
              Rainbow
            </button>
            <button type="button" className="btn sm danger" onClick={clearAll}>
              <RotateCcw size={14} strokeWidth={1.8} />
              Clear
            </button>
            <button type="button" className="btn sm primary" onClick={() => void send()}>
              <Send size={14} strokeWidth={1.8} />
              Send to keyboard
            </button>
          </div>
        </div>

        <div className="row between" style={{ flexWrap: 'wrap' }}>
          <div className="field" style={{ flex: 1, minWidth: 220 }}>
            <label htmlFor="per-key-brightness">Custom-mode brightness</label>
            <div className="slider">
              <input
                id="per-key-brightness"
                type="range"
                min={1}
                max={5}
                step={1}
                value={brightness}
                style={{ ['--p' as string]: `${((brightness - 1) / 4) * 100}%` }}
                onChange={(event) => setBrightness(Number(event.target.value))}
              />
              <output>{Math.round((brightness / 5) * 100)}%</output>
            </div>
          </div>
          <div className="row">
            <span className="badge">{litCount} lit slots</span>
            {status && (
              <span className="badge accent">
                <Check size={12} /> {status}
              </span>
            )}
          </div>
        </div>
      </div>

      <section className="stage interactive">
        <KeyboardCanvas
          paintMode
          colors={draft}
          onPaintKey={paint}
          colorway={state.colorway}
        />
        <div className="stage-hint">
          Click or drag across keys to paint. Changes stay local until you send the map.
        </div>
        {state.linkKind === 'wireless' && (
          <div className="hint" style={{ color: 'var(--color-warning)' }}>
            2.4 GHz works, but a full 324-byte upload is slower than the cable. The receiver settles
            in about a second.
          </div>
        )}
      </section>

      <div className="card">
        <div className="card-head">
          <h3>How the stored map works</h3>
          <span className="meta">mode 24 · 108 LED slots</span>
        </div>
        <p className="muted" style={{ fontSize: '0.8rem', margin: 0 }}>
          Sending switches the keyboard to custom mode (24), prepares it with <span className="mono">0x0B</span>,
          then writes six 54-byte chunks (<span className="mono">0xF6–0xFB</span>) covering 108 LEDs.
          This sequence is verified on hardware. The keyboard cannot report the stored map back, so
          this page remembers the last values sent from this browser.
        </p>
      </div>
    </div>
  );
};

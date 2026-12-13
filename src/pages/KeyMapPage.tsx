import React, { useMemo, useState } from 'react';
import { Info, Search, ShieldOff } from 'lucide-react';
import { KEYS, KEY_BY_LED, codeName, usageLabel } from '../types/ajazz';
import { KeyboardCanvas } from '../components/KeyboardCanvas';
import type { DeviceState } from '../services/deviceService';

interface KeyMapPageProps {
  state: DeviceState;
}

export const KeyMapPage: React.FC<KeyMapPageProps> = ({ state }) => {
  const [selected, setSelected] = useState<number | null>(null);
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();

  const keys = useMemo(
    () =>
      [...KEYS]
        .sort((a, b) => a.row - b.row || a.col - b.col)
        .filter((key) =>
          [key.label, usageLabel(key.code), codeName(key.code), String(key.led), `0x${key.code.toString(16)}`]
            .join(' ')
            .toLowerCase()
            .includes(needle),
        ),
    [needle],
  );

  const selectedKey = selected !== null ? KEY_BY_LED[selected] : null;

  return (
    <div className="stack">
      <section className="welcome" style={{ alignItems: 'flex-start', borderLeftColor: 'var(--color-warning)' }}>
        <div>
          <h2>Key map reference only</h2>
          <p>
            The physical matrix, HID usages and LED slots below are hardware-verified. Writing new
            key assignments is intentionally disabled: the <span className="mono">0x04</span> target
            byte and the <span className="mono">0x0F</span> batch command are static-only in the
            reverse-engineering notes and have not been verified on this keyboard.
          </p>
        </div>
        <span className="badge">
          <ShieldOff size={12} /> writes disabled
        </span>
      </section>

      <section className="stage interactive">
        <KeyboardCanvas
          selectedLed={selected}
          onSelectKey={setSelected}
          colorway={state.colorway}
          appearance="product"
        />
        <div className="stage-hint">Click a key to locate it in the table</div>
      </section>

      <div className="card">
        <div className="row between" style={{ flexWrap: 'wrap' }}>
          <div className="card-head" style={{ margin: 0 }}>
            <h3>82 physical keys</h3>
          </div>
          <label className="search-field">
            <Search size={15} strokeWidth={1.8} />
            <input
              type="search"
              value={query}
              placeholder="Esc, f5, 0x29, LED 15…"
              onChange={(event) => setQuery(event.target.value)}
              aria-label="Search keys"
            />
          </label>
        </div>

        {selectedKey && (
          <div className="kv-grid" style={{ padding: '0.65rem 0.75rem', border: '1px solid var(--color-line)', borderRadius: 10, background: 'var(--color-well)' }}>
            <div>
              <span className="eyebrow">Selected</span>
              <strong>{selectedKey.label}</strong>
            </div>
            <div>
              <span className="eyebrow">HID</span>
              <strong className="mono">0x{selectedKey.code.toString(16).toUpperCase()} · {codeName(selectedKey.code)}</strong>
            </div>
            <div>
              <span className="eyebrow">LED slot</span>
              <strong className="mono">{selectedKey.led}</strong>
            </div>
            <div>
              <span className="eyebrow">Row / column</span>
              <strong className="mono">r{selectedKey.row} · c{selectedKey.col}</strong>
            </div>
            <div>
              <span className="eyebrow">Colour</span>
              <strong className="mono">{state.colors[selectedKey.led] ?? '—'}</strong>
            </div>
            <div>
              <span className="eyebrow">Category</span>
              <strong>{selectedKey.category}</strong>
            </div>
          </div>
        )}

        <div className="key-table" role="table" aria-label="Key map">
          <div className="key-row head" role="row">
            <span>Key</span>
            <span>HID usage</span>
            <span>Code</span>
            <span>LED</span>
            <span>Matrix</span>
            <span>Category</span>
          </div>
          {keys.map((key) => (
            <button
              type="button"
              role="row"
              key={key.code}
              className={`key-row ${selected === key.led ? 'active' : ''}`}
              onClick={() => setSelected(key.led)}
            >
              <span className="mono">{key.label}</span>
              <span>{usageLabel(key.code)}</span>
              <span className="mono">0x{key.code.toString(16).toUpperCase()}</span>
              <span className="mono">{key.led}</span>
              <span className="mono">
                r{key.row}c{key.col}
              </span>
              <span className="muted">{key.category}</span>
            </button>
          ))}
        </div>
        {keys.length === 0 && <p className="hint">No matching key.</p>}
      </div>

      <p className="inline-note">
        <Info size={15} strokeWidth={1.8} />
        LED slots match the vendor layout&apos;s <span className="mono">key_index</span>, used by the
        verified 108-slot per-key and live-frame buffers. The decorative knob has no LED slot.
      </p>
    </div>
  );
};

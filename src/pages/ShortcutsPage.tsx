import React, { useMemo, useState } from 'react';
import { Command, Search, Volume2 } from 'lucide-react';

interface Shortcut {
  combo: string;
  win: string;
  mac: string;
  note?: string;
}

interface ShortcutGroup {
  title: string;
  description: string;
  rows: Shortcut[];
}

const GROUPS: ShortcutGroup[] = [
  {
    title: 'Function row',
    description: 'The F-row is shared between standard function keys and media/system shortcuts.',
    rows: [
      { combo: 'Fn + F1', win: 'Media player', mac: 'Screen brightness −' },
      { combo: 'Fn + F2', win: 'Volume −', mac: 'Screen brightness +' },
      { combo: 'Fn + F3', win: 'Volume +', mac: 'Mission Control' },
      { combo: 'Fn + F4', win: 'Mute', mac: 'Launchpad / Console' },
      { combo: 'Fn + F5', win: 'Stop playback', mac: 'Backlight brightness −' },
      { combo: 'Fn + F6', win: 'Previous track', mac: 'Backlight brightness +' },
      { combo: 'Fn + F7', win: 'Play / pause', mac: 'Previous track' },
      { combo: 'Fn + F8', win: 'Next track', mac: 'Play / pause' },
      { combo: 'Fn + F9', win: 'Cycle backlight mode', mac: 'Next track' },
      { combo: 'Fn + F10', win: 'Browser home', mac: 'Mute' },
      { combo: 'Fn + F11', win: 'Calculator', mac: 'Volume −' },
      { combo: 'Fn + F12', win: 'Keyboard lock', mac: 'Volume +' },
    ],
  },
  {
    title: 'Navigation & system',
    description: 'Navigation keys gain a second function on the Fn layer.',
    rows: [
      { combo: 'Fn + Home', win: 'Scroll Lock', mac: 'Scroll Lock' },
      { combo: 'Fn + PgUp', win: 'Print Screen', mac: 'Print Screen' },
      { combo: 'Fn + End', win: 'Insert', mac: 'Insert' },
      { combo: 'Fn + PgDn', win: 'Pause / Break', mac: 'Pause / Break' },
      { combo: 'Fn + Backspace', win: 'Show battery on number row', mac: 'Show battery on number row', note: 'Only while unplugged (2.4 GHz / Bluetooth).' },
    ],
  },
  {
    title: 'Lighting',
    description: 'Firmware lighting controls. These work without the configurator.',
    rows: [
      { combo: 'Fn + \\ |', win: 'Next lighting effect (16)', mac: 'Next lighting effect (16)' },
      { combo: 'Fn + T', win: 'Brightness +', mac: 'Brightness +' },
      { combo: 'Fn + J', win: 'Brightness −', mac: 'Brightness −' },
      { combo: 'Fn + ←', win: 'Slower animation', mac: 'Slower animation' },
      { combo: 'Fn + →', win: 'Faster animation / cycle colour', mac: 'Faster animation / cycle colour', note: 'Revision-dependent.' },
      { combo: 'Fn + <', win: 'Reverse effect direction', mac: 'Reverse effect direction' },
      { combo: 'Fn + -', win: 'Speed +', mac: 'Speed +' },
      { combo: 'Fn + =', win: 'Speed −', mac: 'Speed −' },
      { combo: 'Fn + X', win: 'Backlight on / off', mac: 'Backlight on / off' },
      { combo: 'Fn + 1', win: 'FPS game lighting preset', mac: 'FPS game lighting preset' },
      { combo: 'Fn + ~', win: 'Record a user lighting profile', mac: 'Record a user lighting profile' },
    ],
  },
  {
    title: 'Wireless',
    description: 'Bluetooth channels and pairing are firmware-managed; settings cannot be changed over Bluetooth.',
    rows: [
      { combo: 'Fn + Q', win: 'Bluetooth channel 1', mac: 'Bluetooth channel 1', note: 'Hold 3–5 s to pair.' },
      { combo: 'Fn + W', win: 'Bluetooth channel 2', mac: 'Bluetooth channel 2', note: 'Hold 3–5 s to pair.' },
      { combo: 'Fn + E', win: 'Bluetooth channel 3', mac: 'Bluetooth channel 3', note: 'Hold 3–5 s to pair.' },
      { combo: 'Fn + Space', win: 'Hold 3–5 s for factory reset', mac: 'Hold 3–5 s for factory reset', note: 'Destructive. Clears lighting and pairing data.' },
    ],
  },
];

export const ShortcutsPage: React.FC = () => {
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();

  const groups = useMemo(
    () =>
      GROUPS.map((group) => ({
        ...group,
        rows: group.rows.filter((row) =>
          [row.combo, row.win, row.mac, row.note]
            .filter(Boolean)
            .some((value) => value!.toLowerCase().includes(needle)),
        ),
      })).filter((group) => group.rows.length > 0),
    [needle],
  );

  return (
    <div className="stack">
      <section className="welcome" style={{ alignItems: 'flex-start' }}>
        <div>
          <h2>Firmware shortcuts</h2>
          <p>
            These combinations are handled by the keyboard firmware, not by this app. They may vary
            slightly between AK820 Max revisions; the Windows column is the default mode.
          </p>
        </div>
        <span className="badge">
          <Command size={12} /> fixed in firmware
        </span>
      </section>

      <div className="card">
        <div className="row between" style={{ flexWrap: 'wrap' }}>
          <div className="row">
            <Volume2 size={16} strokeWidth={1.8} className="muted" />
            <div>
              <div style={{ fontWeight: 600, fontSize: '0.86rem' }}>Rotary knob</div>
              <div className="muted" style={{ fontSize: '0.76rem' }}>
                Rotate for volume, press to mute. The knob is not addressable as an RGB key.
              </div>
            </div>
          </div>
          <label className="search-field">
            <Search size={15} strokeWidth={1.8} />
            <input
              type="search"
              value={query}
              placeholder="Search shortcuts…"
              onChange={(event) => setQuery(event.target.value)}
              aria-label="Search shortcuts"
            />
          </label>
        </div>
      </div>

      {groups.length === 0 ? (
        <div className="card">
          <p className="hint">No matching shortcut.</p>
        </div>
      ) : (
        groups.map((group) => (
          <section className="card" key={group.title}>
            <div className="card-head">
              <div>
                <h3>{group.title}</h3>
                <p className="muted" style={{ margin: '0.15rem 0 0', fontSize: '0.78rem' }}>
                  {group.description}
                </p>
              </div>
            </div>
            <div className="shortcut-table" role="table" aria-label={group.title}>
              <div className="shortcut-row head" role="row">
                <span>Combination</span>
                <span>Windows</span>
                <span>macOS</span>
                <span>Note</span>
              </div>
              {group.rows.map((row) => (
                <div className="shortcut-row" role="row" key={row.combo}>
                  <span className="mono">{row.combo}</span>
                  <span>{row.win}</span>
                  <span>{row.mac}</span>
                  <span className="muted">{row.note ?? '—'}</span>
                </div>
              ))}
            </div>
          </section>
        ))
      )}

      <p className="inline-note warning">
        <Command size={15} strokeWidth={1.8} />
        <span>
          <strong>Fn + Space</strong> is a destructive firmware reset (hold 3–5 s). This app never
          sends that command; the shortcuts above are the only ones it documents.
        </span>
      </p>
    </div>
  );
};

import React from 'react';
import { AlertTriangle, Calculator, FileCode2, KeyRound, ShieldOff } from 'lucide-react';

export const MacrosPage: React.FC = () => (
  <div className="stack">
    <section className="welcome" style={{ alignItems: 'flex-start', borderLeftColor: 'var(--color-warning)' }}>
      <div>
        <h2>Macro and remap writing is intentionally disabled</h2>
        <p>
          Both features exist in the vendor protocol, but neither write path has been verified on an
          AK820 Max Plus. One reverse-engineering source calls the remap target byte &ldquo;default&rdquo;;
          the other says the vendor never sends it. The macro block is documented only from static
          analysis. Sending a wrong keymap or macro block can leave keys behaving unpredictably, so
          this build exposes no controls that write them.
        </p>
      </div>
      <span className="badge">
        <ShieldOff size={12} /> no writes
      </span>
    </section>

    <div className="cards two">
      <section className="card">
        <div className="card-head">
          <h3>Single-key remap — <span className="mono">0x04</span></h3>
          <KeyRound size={16} strokeWidth={1.8} className="muted" />
        </div>
        <p className="muted" style={{ margin: 0, fontSize: '0.84rem' }}>
          Packet shape: <span className="mono">AA 55 CC 33 04 layer+1 source target</span>. Layer 0
          is base, layer 1 is Fn. Both sources agree the packet is sent by the vendor app, but the
          effect of a target byte of <span className="mono">0</span> (default vs. disabled) is
          unresolved and no hardware test has been published.
        </p>
        <div className="callout">
          <AlertTriangle size={15} strokeWidth={1.8} />
          A wrong assignment can persist in keyboard memory until a firmware reset.
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <h3>Macro block — <span className="mono">0x00–0x02</span></h3>
          <FileCode2 size={16} strokeWidth={1.8} className="muted" />
        </div>
        <p className="muted" style={{ margin: 0, fontSize: '0.84rem' }}>
          Three 54-byte chunks form a 162-byte record:{' '}
          <span className="mono">[layer+1, source, repeat, eventCount, ...(usage, timing)]</span>.
          Only key-down/key-up events are encoded; mouse events are dropped. The timing byte packs a
          release flag, time base and count.
        </p>
        <div className="callout warning">
          <Calculator size={15} strokeWidth={1.8} />
          Not implemented by ajazzctl; openajazz documents it from code but does not claim hardware
          verification.
        </div>
      </section>
    </div>

    <section className="card">
      <div className="card-head">
        <h3>Timing encoding (for future work)</h3>
        <span className="meta">vendor sub_4232d0</span>
      </div>
      <div className="timing-grid">
        <div>
          <span className="eyebrow">≤ 10 ms</span>
          <strong className="mono">count 1, base 00</strong>
        </div>
        <div>
          <span className="eyebrow">≤ 310 ms</span>
          <strong className="mono">ms / 10, base 00</strong>
        </div>
        <div>
          <span className="eyebrow">≤ 1550 ms</span>
          <strong className="mono">ms / 50, base 01</strong>
        </div>
        <div>
          <span className="eyebrow">≤ 3100 ms</span>
          <strong className="mono">ms / 100, base 01</strong>
        </div>
        <div>
          <span className="eyebrow">≤ 31 s</span>
          <strong className="mono">ms / 1000, base 11</strong>
        </div>
      </div>
      <p className="muted" style={{ margin: 0, fontSize: '0.8rem' }}>
        Bit 7 is the release flag; bits 6–5 are the time base; bits 4–0 are the count. See{' '}
        <span className="mono">docs/PROTOCOL.md</span> for the packet layout and evidence tags.
      </p>
    </section>

    <p className="inline-note">
      <KeyRound size={15} strokeWidth={1.8} />
      If you want to help enable this safely: run the vendor app once with a known remap/macro,
      capture the exact bytes, and confirm the reset behaviour on hardware. Until then the app stays
      read-only for key behaviour.
    </p>
  </div>
);

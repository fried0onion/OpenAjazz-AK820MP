import React, { useState } from 'react';
import { ArchiveRestore, ChevronLeft, ChevronRight, Moon, Power, Sparkles, Sun } from 'lucide-react';
import {
  EFFECT_BY_MODE,
  HARDWARE_EFFECTS,
  PALETTE,
  type EffectDefinition,
} from '../types/ajazz';
import { device, type DeviceState } from '../services/deviceService';
import { EffectPreview } from '../components/EffectPreview';
import { REACTIVE_MODES } from '../lib/effects';
import { KeyboardCanvas } from '../components/KeyboardCanvas';

interface LightingPageProps {
  state: DeviceState;
}

const CATEGORIES = ['all', 'motion', 'ambient', 'static', 'reactive'] as const;
type Category = (typeof CATEGORIES)[number];

const brightnessPercent = (level: number) => Math.round((level / 5) * 100);

export const LightingPage: React.FC<LightingPageProps> = ({ state }) => {
  const [mode, setMode] = useState<'studio' | 'simple'>('studio');
  const [category, setCategory] = useState<Category>('all');
  const lighting = state.lighting;
  const active = EFFECT_BY_MODE[lighting.mode];
  const simpleEffects = HARDWARE_EFFECTS;
  const currentIndex = simpleEffects.findIndex((effect) => effect.mode === lighting.mode);
  const filtered =
    category === 'all' ? HARDWARE_EFFECTS : HARDWARE_EFFECTS.filter((effect) => effect.category === category);

  const apply = (patch: Partial<typeof lighting>) => {
    void device.patchLighting(patch);
  };

  const applyEffect = (effect: EffectDefinition) => {
    apply({ mode: effect.mode });
  };

  const cycle = (direction: 1 | -1) => {
    const base = currentIndex >= 0 ? currentIndex : direction > 0 ? -1 : 0;
    const next = (base + direction + simpleEffects.length) % simpleEffects.length;
    apply({ mode: simpleEffects[next].mode });
  };

  const activeLabel = state.lightsOff
    ? 'LEDs off'
    : lighting.mode === 24
      ? 'Custom per-key map'
      : lighting.mode === 22 || lighting.mode === 23
        ? `${active?.name ?? 'Host stream'} · Music page`
        : active?.name ?? `Effect #${lighting.mode}`;

  return (
    <div className="stack">
      <div className="card">
        <div className="row between" style={{ flexWrap: 'wrap' }}>
          <div className="row">
            <div className="seg" role="tablist" aria-label="Lighting mode">
              <button type="button" className={mode === 'studio' ? 'active' : ''} onClick={() => setMode('studio')}>
                Studio
              </button>
              <button type="button" className={mode === 'simple' ? 'active' : ''} onClick={() => setMode('simple')}>
                Simple
              </button>
            </div>
            <span className="badge accent">{activeLabel}</span>
          </div>
          <div className="row">
            <button type="button" className="btn sm" onClick={() => void device.applySavedProfile()}>
              <ArchiveRestore size={14} strokeWidth={1.8} />
              Apply saved
            </button>
            {state.lightsOff ? (
              <button type="button" className="btn sm" onClick={() => void device.lightsOn()}>
                <Sun size={14} strokeWidth={1.8} />
                Lights on
              </button>
            ) : (
              <button type="button" className="btn sm danger" onClick={() => void device.lightsOff()}>
                <Power size={14} strokeWidth={1.8} />
                Lights off
              </button>
            )}
          </div>
        </div>

        <p className="muted" style={{ fontSize: '0.8rem', margin: 0 }}>
          All 16 firmware effects are available. The keyboard has no lighting read-back, so this
          panel shows the last value sent or saved in this browser.
        </p>
      </div>

      {active && REACTIVE_MODES.has(active.mode) && (
        <p className="inline-note">
          <Sparkles size={15} strokeWidth={1.8} />
          <span>
            <strong>{active.name}</strong> reacts to typing:{' '}
            {active.mode === 4
              ? 'a pressed key fires left and right along its row.'
              : 'a pressed key sends its whole column sideways.'}
          </span>
        </p>
      )}

      {mode === 'simple' ? (
        <div className="cards two">
          <div className="card">
            <div className="card-head">
              <h3>Cycle built-in effects</h3>
              <span className="meta">{simpleEffects.length} effects</span>
            </div>
            <div className="effect-hero">
              <span className="eyebrow">Current effect</span>
              <strong>{activeLabel}</strong>
              <span className="mono muted">
                Mode {lighting.mode} · brightness {lighting.brightness}/5 · speed {lighting.speed}/5
              </span>
            </div>
            <div className="row">
              <button type="button" className="btn" style={{ flex: 1 }} onClick={() => cycle(-1)}>
                <ChevronLeft size={16} />
                Previous
              </button>
              <button type="button" className="btn primary" style={{ flex: 1 }} onClick={() => cycle(1)}>
                Next
                <ChevronRight size={16} />
              </button>
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <h3>Brightness &amp; speed</h3>
              <Sun size={16} strokeWidth={1.8} className="muted" />
            </div>
            <div className="field">
              <label htmlFor="simple-brightness">Brightness</label>
              <div className="slider">
                <input
                  id="simple-brightness"
                  type="range"
                  min={1}
                  max={5}
                  step={1}
                  value={lighting.brightness}
                  style={{ ['--p' as string]: `${((lighting.brightness - 1) / 4) * 100}%` }}
                  onChange={(event) => apply({ brightness: Number(event.target.value) })}
                />
                <output>{brightnessPercent(lighting.brightness)}%</output>
              </div>
            </div>
            <div className="field">
              <label htmlFor="simple-speed">Speed</label>
              <div className="slider">
                <input
                  id="simple-speed"
                  type="range"
                  min={1}
                  max={5}
                  step={1}
                  value={lighting.speed}
                  disabled={active ? !active.hasSpeed : false}
                  style={{ ['--p' as string]: `${((lighting.speed - 1) / 4) * 100}%` }}
                  onChange={(event) => apply({ speed: Number(event.target.value) })}
                />
                <output>Level {lighting.speed}/5</output>
              </div>
            </div>
            <p className="muted" style={{ fontSize: '0.75rem', margin: 0 }}>
              Changes apply immediately. Connect over either link; live frames are on the Music page.
            </p>
          </div>
        </div>
      ) : (
        <div className="cards two">
          <section className="card">
            <div className="card-head">
              <h3>Effects</h3>
              <span className="meta">{filtered.length} available</span>
            </div>
            <div className="seg">
              {CATEGORIES.map((option) => (
                <button
                  key={option}
                  type="button"
                  className={category === option ? 'active' : ''}
                  onClick={() => setCategory(option)}
                >
                  {option}
                </button>
              ))}
            </div>
            <div className="effect-grid">
              {filtered.map((effect) => {
                const selected =
                  lighting.mode === effect.mode && !state.lightsOff;
                return (
                  <button
                    key={effect.mode}
                    type="button"
                    className={`effect ${selected ? 'active' : ''}`}
                    onClick={() => applyEffect(effect)}
                    title={effect.description}
                    aria-label={effect.name}
                    aria-pressed={selected}
                  >
                    <EffectPreview
                      mode={effect.mode}
                      config={{
                        brightness: lighting.brightness,
                        speed: lighting.speed,
                        direction: lighting.direction,
                        colorIndex: lighting.colorIndex,
                      }}
                    />
                    <span className="name">{effect.name}</span>
                    {REACTIVE_MODES.has(effect.mode) && <em className="tag">reacts to typing</em>}
                  </button>
                );
              })}
            </div>
          </section>

          <div className="stack">
            <section className="stage" style={{ padding: '0.6rem' }}>
              <KeyboardCanvas animate appearance="lighting" />
            </section>

            <section className="card">
              <div className="card-head">
                <h3>Tune</h3>
                <Sun size={16} strokeWidth={1.8} className="muted" />
              </div>
              <div className="field">
                <label htmlFor="brightness">Brightness</label>
                <div className="slider">
                  <input
                    id="brightness"
                    type="range"
                    min={1}
                    max={5}
                    step={1}
                    value={lighting.brightness}
                    style={{ ['--p' as string]: `${((lighting.brightness - 1) / 4) * 100}%` }}
                    onChange={(event) => apply({ brightness: Number(event.target.value) })}
                  />
                  <output>{brightnessPercent(lighting.brightness)}%</output>
                </div>
              </div>
              <div className="field">
                <label htmlFor="speed">Speed</label>
                <div className="slider">
                  <input
                    id="speed"
                    type="range"
                    min={1}
                    max={5}
                    step={1}
                    value={lighting.speed}
                    disabled={active ? !active.hasSpeed : false}
                    style={{ ['--p' as string]: `${((lighting.speed - 1) / 4) * 100}%` }}
                    onChange={(event) => apply({ speed: Number(event.target.value) })}
                  />
                  <output>Level {lighting.speed}/5</output>
                </div>
              </div>

              <div className="row between" style={{ paddingTop: '0.5rem', borderTop: '1px solid var(--color-line-soft)' }}>
                <div>
                  <div style={{ fontSize: '0.8rem', fontWeight: 600 }}>Direction</div>
                  <div className="muted" style={{ fontSize: '0.75rem' }}>
                    {active?.hasDirection
                      ? 'Left-to-right or right-to-left travel.'
                      : 'This effect has a fixed direction.'}
                  </div>
                </div>
                <div className="seg" aria-disabled={active ? !active.hasDirection : false}>
                  <button
                    type="button"
                    className={lighting.direction === 0 ? 'active' : ''}
                    disabled={active ? !active.hasDirection : false}
                    onClick={() => apply({ direction: 0 })}
                  >
                    L → R
                  </button>
                  <button
                    type="button"
                    className={lighting.direction === 1 ? 'active' : ''}
                    disabled={active ? !active.hasDirection : false}
                    onClick={() => apply({ direction: 1 })}
                  >
                    R → L
                  </button>
                </div>
              </div>
            </section>

            <section className="card">
              <div className="card-head">
                <h3>Colour</h3>
                <span className="meta">
                  {PALETTE.find((entry) => entry.index === lighting.colorIndex)?.name}
                </span>
              </div>
              <div className="row" style={{ gap: '0.45rem' }}>
                {PALETTE.map((entry) => (
                  <button
                    key={entry.index}
                    type="button"
                    className={`swatch ${entry.hex ? '' : 'rainbow'} ${
                      lighting.colorIndex === entry.index ? 'active' : ''
                    }`}
                    style={entry.hex ? { backgroundColor: entry.hex } : undefined}
                    title={entry.name}
                    aria-label={entry.name}
                    aria-pressed={lighting.colorIndex === entry.index}
                    disabled={active ? !active.hasColor : false}
                    onClick={() => apply({ colorIndex: entry.index })}
                  />
                ))}
              </div>
              <p className="muted" style={{ fontSize: '0.75rem', margin: 0 }}>
                {active?.hasColor
                  ? 'Firmware effects use one of eight palette colours. For arbitrary RGB, use the Per-Key page.'
                  : 'This effect renders its own palette; the colour selector does not apply.'}
              </p>
            </section>
          </div>
        </div>
      )}

      <p className="inline-note">
        <Moon size={15} strokeWidth={1.8} />
        The firmware effect list is fixed. Effects 22 and 23 are host-driven and live on the Music
        page; mode 24 is the stored per-key map.
      </p>
    </div>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import { Mic, Power, Radio, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import { device, type DeviceState } from '../services/deviceService';
import { AudioSpectrum, LIVE_STYLES, type LiveStyle } from '../lib/live';
import { LiveCanvas } from '../components/LiveCanvas';

interface MusicPageProps {
  state: DeviceState;
}

export const MusicPage: React.FC<MusicPageProps> = ({ state }) => {
  const [selected, setSelected] = useState<LiveStyle>('audio');
  const [sensitivity, setSensitivity] = useState(1);
  const sensitivityRef = useRef(1);
  const [audioReady, setAudioReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const audioRef = useRef<AudioSpectrum | null>(null);

  useEffect(() => {
    sensitivityRef.current = sensitivity;
  }, [sensitivity]);

  useEffect(() => {
    return () => {
      void device.stopLive();
      void audioRef.current?.stop();
      audioRef.current = null;
    };
  }, []);

  const bands = () => {
    const spectrum = audioRef.current;
    if (!spectrum) return [];
    return spectrum.bands(18).map((value) => Math.min(1, value * sensitivityRef.current));
  };

  const stopAll = async () => {
    await device.stopLive();
    await audioRef.current?.stop();
    audioRef.current = null;
    setAudioReady(false);
  };

  const start = async (style: LiveStyle) => {
    setError(null);
    setSelected(style);
    if (style === 'audio') {
      try {
        await stopAll();
        const audio = audioRef.current ?? new AudioSpectrum();
        audioRef.current = audio;
        await audio.start();
        setAudioReady(true);
        const ok = await device.startLive('audio', bands);
        if (!ok) {
          await audio.stop();
          setAudioReady(false);
        }
      } catch (caught) {
        const message = caught instanceof Error ? caught.message : String(caught);
        setError(`Microphone unavailable: ${message}`);
        await stopAll();
      }
      return;
    }
    await stopAll();
    await device.startLive(style);
  };

  const active = state.activeLive;
  const isActive = (style: LiveStyle) => active === style;
  const previewStyle = active ?? selected;

  return (
    <div className="stack">
      <section className="welcome" style={{ alignItems: 'flex-start' }}>
        <div>
          <h2>Host-driven lighting frames</h2>
          <p>
            The browser generates 108-slot RGB frames and streams them to the keyboard. Audio mode
            listens to your microphone locally; nothing is recorded, stored or uploaded. Frames are
            not written to keyboard memory — the stored effect returns when you stop.
          </p>
        </div>
        <span className="badge">{active ? `${active} live` : 'idle'}</span>
      </section>

      <section className="stage">
        <LiveCanvas style={previewStyle} bands={previewStyle === 'audio' ? bands : undefined} colorway={state.colorway} />
        <div className="stage-hint">
          {active
            ? `Streaming ${active} · 20 fps target · stored lighting returns on stop`
            : `Preview of ${previewStyle} · start a style to stream it`}
        </div>
      </section>

      <div className="card">
        <div className="card-head">
          <h3>Styles</h3>
          {active ? (
            <button type="button" className="btn sm danger" onClick={() => void stopAll()}>
              <Power size={14} />
              Stop stream
            </button>
          ) : (
            <span className="meta">
              <Radio size={13} style={{ verticalAlign: '-2px' }} /> ready
            </span>
          )}
        </div>

        {!state.isConnected && (
          <p className="muted" style={{ margin: 0, fontSize: '0.8rem' }}>
            Connect the keyboard over USB or 2.4 GHz to stream frames.
          </p>
        )}
        {error && <p className="inline-note danger">{error}</p>}
        {state.linkKind === 'wireless' && (
          <p className="inline-note warning">
            The 2.4 GHz receiver accepts frames, but the link is slower than USB. Expect a lower,
            slightly choppier frame rate.
          </p>
        )}

        <div className="cards" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))' }}>
          {LIVE_STYLES.map((style) => {
            const activeStyle = isActive(style.id);
            return (
              <div key={style.id} className={`card style-card ${activeStyle ? 'active' : ''}`} style={{ background: 'var(--color-well)' }}>
                <div className="row between">
                  <strong style={{ fontSize: '0.86rem' }}>{style.title}</strong>
                  <span style={{ width: 9, height: 9, borderRadius: '50%', background: style.color }} />
                </div>
                <p className="muted" style={{ margin: 0, fontSize: '0.76rem' }}>
                  {style.description}
                </p>
                <button
                  type="button"
                  className={`btn sm block ${activeStyle ? 'danger' : ''}`}
                  disabled={!state.isConnected}
                  onClick={() => (activeStyle ? void stopAll() : void start(style.id))}
                >
                  {activeStyle ? 'Stop' : style.id === 'audio' ? (
                    <>
                      <Mic size={14} /> Start microphone
                    </>
                  ) : (
                    'Launch'
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div className="cards two">
        <section className="card">
          <div className="card-head">
            <h3>Microphone sensitivity</h3>
            <SlidersHorizontal size={15} strokeWidth={1.8} className="muted" />
          </div>
          <div className="slider">
            <input
              type="range"
              min={0.4}
              max={3}
              step={0.1}
              value={sensitivity}
              style={{ ['--p' as string]: `${((sensitivity - 0.4) / 2.6) * 100}%` }}
              onChange={(event) => setSensitivity(Number(event.target.value))}
            />
            <output>{sensitivity.toFixed(1)}×</output>
          </div>
          <p className="muted" style={{ margin: 0, fontSize: '0.76rem' }}>
            Raises quiet signals without changing the system volume. Only used by the audio style.
          </p>
          {audioReady && (
            <p className="inline-note success">
              <Mic size={14} /> Microphone active — levels drive the preview and the keyboard.
            </p>
          )}
        </section>

        <section className="card">
          <div className="card-head">
            <h3>Safety</h3>
            <ShieldCheck size={15} strokeWidth={1.8} className="muted" />
          </div>
          <p className="muted" style={{ margin: 0, fontSize: '0.8rem' }}>
            Live frames use the verified <span className="mono">0x09</span> stream begin and{' '}
            <span className="mono">0xF0–0xF5</span> chunk commands. Stopping re-applies your stored
            lighting; the keyboard also reverts on its own. No firmware, keymap or macro bytes are
            sent.
          </p>
        </section>
      </div>
    </div>
  );
};

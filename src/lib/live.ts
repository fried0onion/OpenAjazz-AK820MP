import { KEY_POSITIONS } from '../lib/layout';
import { hsv, type Rgb } from '../lib/effects';

export type LiveStyle = 'spectrum' | 'pulse' | 'rain' | 'fire' | 'audio';

export const LIVE_STYLES: Array<{
  id: LiveStyle;
  title: string;
  description: string;
  color: string;
}> = [
  {
    id: 'audio',
    title: 'Audio reactive',
    description: 'Keys follow the microphone or system audio spectrum in real time.',
    color: '#ff5c8a',
  },
  {
    id: 'spectrum',
    title: 'Prism sweep',
    description: 'A rainbow wave sweeping across every key.',
    color: '#00e5ff',
  },
  {
    id: 'pulse',
    title: 'Bioluminescent pulse',
    description: 'A sine-wave breathing pulse in a pink/cyan blend.',
    color: '#ff007f',
  },
  {
    id: 'rain',
    title: 'Matrix code rain',
    description: 'Cascading digital streams in emerald green.',
    color: '#00ff66',
  },
  {
    id: 'fire',
    title: 'Inferno embers',
    description: 'Flickering heat rising from the bottom row upward.',
    color: '#ff4500',
  },
];

function rand(seed: number, salt = 0): number {
  let x = (seed + 1) * 374761393 + (salt + 1) * 668265263;
  x = (x ^ (x >> 13)) * 1274126177;
  x ^= x >> 16;
  return (x >>> 0) / 4294967295;
}

const clampChannel = (value: number) => Math.max(0, Math.min(255, Math.round(value)));

const scale = (rgb: Rgb, factor: number): Rgb => [
  clampChannel(rgb[0] * factor),
  clampChannel(rgb[1] * factor),
  clampChannel(rgb[2] * factor),
];

/**
 * Generate a host-driven LED frame. `bands` is an optional 0…1 spectrum used
 * by the audio style; when omitted the style animates on its own.
 */
export function liveFrame(
  style: LiveStyle,
  t: number,
  bands: number[] = [],
): Record<number, Rgb> {
  const out: Record<number, Rgb> = {};

  for (const [key, pos] of Object.entries(KEY_POSITIONS)) {
    const led = Number(key);
    let rgb: Rgb = [0, 0, 0];

    switch (style) {
      case 'spectrum': {
        const hue = pos.u * 0.85 + t * 0.12;
        const intensity = 0.62 + 0.38 * Math.sin(2 * Math.PI * (pos.u * 1.4 - t * 0.5));
        rgb = scale(hsv(hue, 1, 1), Math.max(0.1, intensity));
        break;
      }
      case 'pulse': {
        const wave = 0.5 - 0.5 * Math.cos(2 * Math.PI * (t * 0.55 - pos.v * 0.12));
        const hue = 0.92 + 0.12 * Math.sin(t * 0.4);
        rgb = scale(hsv(hue, 0.85, 1), 0.12 + 0.88 * wave);
        break;
      }
      case 'rain': {
        const phase = (pos.col * 0.17 + t * 0.8) % 1;
        const drop = Math.pow(Math.max(0, Math.sin(2 * Math.PI * (phase + pos.v * 1.6))), 6);
        rgb = scale([0, 255, 90], 0.04 + drop);
        break;
      }
      case 'fire': {
        const heat = Math.pow(pos.v, 1.6);
        const flicker = 0.55 + 0.45 * rand(led, Math.floor(t * 10) % 3);
        const hue = 0.03 + heat * 0.06;
        rgb = scale(hsv(hue, 1, 1), heat * flicker);
        break;
      }
      case 'audio': {
        const bandIndex = Math.min(
          Math.max(0, bands.length - 1),
          Math.floor(pos.u * Math.max(1, bands.length)),
        );
        const level = bands.length ? bands[bandIndex] ?? 0 : 0.15 + 0.15 * Math.sin(t + pos.u * 4);
        const threshold = pos.v;
        const lit = level > threshold * 0.85;
        const hue = 0.55 + pos.u * 0.25 - level * 0.2;
        const intensity = lit ? 0.35 + 0.65 * level : 0.03;
        rgb = scale(hsv(hue, 0.9, 1), intensity);
        break;
      }
    }

    out[led] = rgb;
  }

  return out;
}

/** Microphone spectrum source for the audio-reactive style. */
export class AudioSpectrum {
  private context: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private stream: MediaStream | null = null;
  private data: Uint8Array<ArrayBuffer> | null = null;

  async start(): Promise<void> {
    if (this.context) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('This browser does not expose microphone capture.');
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
    try {
      const context = new AudioContext();
      const source = context.createMediaStreamSource(stream);
      const analyser = context.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.8;
      source.connect(analyser);
      this.stream = stream;
      this.context = context;
      this.analyser = analyser;
      this.data = new Uint8Array(analyser.frequencyBinCount);
      if (context.state === 'suspended') await context.resume();
    } catch (error) {
      stream.getTracks().forEach((track) => track.stop());
      throw error;
    }
  }

  bands(count: number): number[] {
    if (!this.analyser || !this.data) return [];
    this.analyser.getByteFrequencyData(this.data);
    const out: number[] = [];
    const usable = Math.floor(this.data.length * 0.7);
    for (let index = 0; index < count; index += 1) {
      const start = Math.floor((index / count) * usable);
      const end = Math.max(start + 1, Math.floor(((index + 1) / count) * usable));
      let sum = 0;
      for (let cursor = start; cursor < end && cursor < this.data.length; cursor += 1) {
        sum += this.data[cursor];
      }
      const average = sum / Math.max(1, end - start) / 255;
      // A gentle curve makes quiet passages visible without clipping loud ones.
      out.push(Math.pow(average, 0.7));
    }
    return out;
  }

  async stop(): Promise<void> {
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
    this.analyser = null;
    this.data = null;
    if (this.context) {
      await this.context.close().catch(() => {});
      this.context = null;
    }
  }
}

import { EFFECT_BY_MODE, PALETTE, type EffectDefinition } from '../types/ajazz';
import { KEY_POSITIONS, KEY_ROW_INDEX } from './layout';

export type Rgb = [number, number, number];

export interface EffectConfig {
  mode: number;
  /** 1…5 */
  brightness: number;
  /** 1…5 */
  speed: number;
  direction: 0 | 1;
  colorIndex: number;
  lightsOff?: boolean;
}

export const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

export function hexToRgb(hex: string): Rgb {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return [0, 0, 0];
  const value = parseInt(match[1], 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

export function rgbToHex([r, g, b]: Rgb): string {
  const channel = (value: number) =>
    Math.max(0, Math.min(255, Math.round(value)))
      .toString(16)
      .padStart(2, '0');
  return `#${channel(r)}${channel(g)}${channel(b)}`;
}

/** HSV (hue in turns, saturation/value 0…1) to 0…255 RGB. */
export function hsv(hue: number, saturation = 1, value = 1): Rgb {
  const h = ((hue % 1) + 1) % 1;
  const i = Math.floor(h * 6);
  const f = h * 6 - i;
  const p = value * (1 - saturation);
  const q = value * (1 - f * saturation);
  const t = value * (1 - (1 - f) * saturation);
  let r = 0;
  let g = 0;
  let b = 0;
  switch (i % 6) {
    case 0:
      r = value;
      g = t;
      b = p;
      break;
    case 1:
      r = q;
      g = value;
      b = p;
      break;
    case 2:
      r = p;
      g = value;
      b = t;
      break;
    case 3:
      r = p;
      g = q;
      b = value;
      break;
    case 4:
      r = t;
      g = p;
      b = value;
      break;
    default:
      r = value;
      g = p;
      b = q;
      break;
  }
  return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
}

function rand(seed: number, salt = 0): number {
  let x = (seed + 1) * 374761393 + (salt + 1) * 668265263;
  x = (x ^ (x >> 13)) * 1274126177;
  x ^= x >> 16;
  return (x >>> 0) / 4294967295;
}

/** Firmware effects that only fire when a key is pressed. */
export const REACTIVE_MODES = new Set([4, 12]);

export interface EffectPress {
  led: number;
  /** Seconds on the animation clock. */
  at: number;
}

const PRESS_EVERY = 0.9;
const LEDS = Object.keys(KEY_POSITIONS)
  .map(Number)
  .sort((a, b) => a - b);

/** Deterministic simulated presses so reactive previews are not dead. */
export function autoPresses(t: number, keep = 3): EffectPress[] {
  const slot = Math.floor(t / PRESS_EVERY);
  const out: EffectPress[] = [];
  for (let s = Math.max(0, slot - keep + 1); s <= slot; s += 1) {
    const led = LEDS[Math.floor(rand(s, 7) * LEDS.length) % LEDS.length];
    out.push({ led, at: s * PRESS_EVERY });
  }
  return out;
}

function pressWave(
  u: number,
  row: number,
  t: number,
  sp: number,
  presses: EffectPress[],
  sameRow: boolean,
): [number, number] {
  let best = 0;
  let hue = 0;
  for (const press of presses) {
    const age = t - press.at;
    if (age < 0 || age >= 2.2) continue;
    const pos = KEY_POSITIONS[press.led];
    if (!pos) continue;
    if (sameRow && pos.row !== row) continue;
    const front = age * (0.35 + 0.25 * sp);
    const intensity =
      clamp01(1 - Math.abs(Math.abs(u - pos.u) - front) * 9) * (1 - age / 2.2);
    if (intensity > best) {
      best = intensity;
      hue = pos.u + age * 0.15;
    }
  }
  return [best, hue];
}

const brightnessScale = (level: number) => 0.2 + 0.8 * ((Math.max(1, Math.min(5, level)) - 1) / 4);
const speedScale = (level: number) => 0.35 + 0.2 * Math.max(1, Math.min(5, level));

const clampChannel = (value: number) => Math.max(0, Math.min(255, Math.round(value)));

const scale = (rgb: Rgb, factor: number): Rgb => [
  clampChannel(rgb[0] * factor),
  clampChannel(rgb[1] * factor),
  clampChannel(rgb[2] * factor),
];

export function paletteRgb(index: number): Rgb {
  const entry = PALETTE.find((item) => item.index === index);
  if (!entry?.hex) return hsv(0.33, 1, 1);
  return hexToRgb(entry.hex);
}

function colorFor(config: EffectConfig, effect: EffectDefinition | undefined, hue: number): Rgb {
  const useRainbow = !effect?.hasColor || config.colorIndex === 7;
  if (useRainbow) return hsv(hue, 1, 1);
  return paletteRgb(config.colorIndex);
}

/**
 * Visual approximation of a firmware effect. The keyboard renders these on
 * its own MCU and cannot report the current frame, so this is an approximation
 * of the effect family, not a mirror of device state.
 */
export function frameForEffect(
  config: EffectConfig,
  t: number,
  options: { dim?: number; presses?: EffectPress[] } = {},
): Record<number, Rgb> {
  const effect = EFFECT_BY_MODE[config.mode];
  const sp = speedScale(config.speed);
  const bscale = brightnessScale(config.brightness) * (options.dim ?? 1);
  const dir = config.direction === 1 ? -1 : 1;
  const out: Record<number, Rgb> = {};

  if (config.lightsOff) return out;

  const presses = REACTIVE_MODES.has(config.mode)
    ? [...(options.presses ?? []), ...autoPresses(t)]
    : [];

  for (const [key, pos] of Object.entries(KEY_POSITIONS)) {
    const led = Number(key);
    const u = config.direction === 1 ? 1 - pos.u : pos.u;
    const v = pos.v;
    const order = KEY_ROW_INDEX[led] ?? 0;
    let intensity = 0;
    let hue = 0;

    switch (config.mode) {
      case 1:
        intensity = 0.5 + 0.5 * Math.sin(2 * Math.PI * (u * 1.6 - t * sp * 0.35 * dir));
        hue = u * 0.8 + t * 0.03;
        break;
      case 2: {
        const twinkle = Math.pow(Math.max(0, Math.sin(2 * Math.PI * (t * sp * 0.5 + rand(led)))), 12);
        intensity = 0.04 + twinkle;
        hue = rand(led, 2);
        break;
      }
      case 3:
        intensity = 0.5 + 0.5 * Math.sin(2 * Math.PI * (v * 2 - t * sp * 0.35 * dir));
        hue = v * 0.8 + t * 0.03;
        break;
      case 4: {
        // Bidirectional ejection: a pressed key fires left and right along its row.
        [intensity, hue] = pressWave(u, pos.row, t, sp, presses, true);
        break;
      }
      case 5:
        intensity = 0.85;
        hue = u * 0.9 + t * 0.12;
        break;
      case 6: {
        const mirrored = Math.min(u, 1 - u);
        intensity = 0.5 + 0.5 * Math.sin(2 * Math.PI * (mirrored * 2.4 - t * sp * 0.3));
        hue = mirrored * 1.2 + t * 0.04;
        break;
      }
      case 7:
        intensity = 1;
        // A rainbow index on the static effect renders as a horizontal gradient;
        // a specific palette index renders as that single colour.
        hue = u * 0.85;
        break;
      case 8: {
        const breathe = 0.5 - 0.5 * Math.cos(2 * Math.PI * t * sp * 0.35);
        intensity = 0.12 + 0.88 * breathe;
        hue = 0.02;
        break;
      }
      case 9:
        intensity = 0.5 + 0.5 * Math.sin(2 * Math.PI * ((u + v) * 1.2 - t * sp * 0.4));
        hue = (u + v) * 0.4 + t * 0.03;
        break;
      case 11: {
        const pulse = 0.5 + 0.5 * Math.sin(2 * Math.PI * (t * sp * 0.4 + rand(led) * 0.25));
        intensity = 0.08 + 0.92 * pulse;
        hue = u * 0.5 + t * 0.02;
        break;
      }
      case 12: {
        // Picture scroll: a pressed key sends its whole column sideways.
        [intensity, hue] = pressWave(u, pos.row, t, sp, presses, false);
        break;
      }
      case 15: {
        const group = pos.row <= 2 ? 0 : 1;
        intensity = 0.5 + 0.5 * Math.sin(2 * Math.PI * (t * sp * 0.4 + group * 0.5));
        hue = group * 0.4 + t * 0.02;
        break;
      }
      case 16: {
        const columnPhase = (pos.col * 0.17) % 1;
        intensity = Math.pow(0.5 + 0.5 * Math.sin(2 * Math.PI * (v * 2.2 - t * sp * 0.5 + columnPhase)), 3);
        hue = 0.5 + v * 0.25;
        break;
      }
      case 17: {
        const angle = Math.atan2(v - 0.5, u - 0.5) / (2 * Math.PI);
        intensity = 0.5 + 0.5 * Math.sin(2 * Math.PI * (angle * 2 + t * sp * 0.5));
        hue = angle + 0.5 + t * 0.02;
        break;
      }
      case 18:
        intensity = 0.5 + 0.5 * Math.sin(2 * Math.PI * (v * 2 - t * sp * 0.45));
        hue = v * 0.4 + t * 0.02;
        break;
      case 19: {
        const head = (t * sp * 0.7) % 1;
        const distance = Math.abs(order / 82 - head);
        intensity = distance < 0.08 ? 1 : Math.max(0, 0.15 - distance);
        hue = u * 0.3 + t * 0.04;
        break;
      }
      case 22:
        intensity = 0.2 + 0.8 * Math.abs(Math.sin(2 * Math.PI * (u * 0.9 - t * 0.6)));
        hue = u * 0.7 + t * 0.05;
        break;
      case 23:
        intensity = 0.5 + 0.5 * Math.sin(2 * Math.PI * (v * 1.2 + t * 0.2));
        hue = v * 0.6 + t * 0.03;
        break;
      case 24:
      default:
        intensity = 0.45;
        hue = u * 0.8 + t * 0.02;
        break;
    }

    out[led] = scale(colorFor(config, effect, hue), clamp01(intensity) * bscale);
  }

  return out;
}

/** Frame from an explicit LED → hex map (per-key / live frames). */
export function frameFromHexMap(colors: Record<number, string>, dim = 1): Record<number, Rgb> {
  const out: Record<number, Rgb> = {};
  for (const [key, hex] of Object.entries(colors)) {
    out[Number(key)] = scale(hexToRgb(hex), dim);
  }
  return out;
}

export function effectFitsColor(mode: number): boolean {
  return EFFECT_BY_MODE[mode]?.hasColor ?? false;
}

export function effectName(mode: number): string {
  return EFFECT_BY_MODE[mode]?.name ?? `Effect #${mode}`;
}

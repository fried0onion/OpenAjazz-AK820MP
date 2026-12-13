import { KEY_RECTS, VIEW } from './layout';
import type { Rgb } from './effects';
import type { Colorway } from '../types/ajazz';

export interface DrawOptions {
  showLabels?: boolean;
  glow?: boolean;
  selected?: number | null;
  modified?: Set<number>;
  fnKey?: number;
  dim?: number;
  appearance?: 'product' | 'lighting';
  colorway?: Colorway;
}

interface Palette {
  caseTop: string;
  caseBottom: string;
  caseBorder: string;
  well: string;
  baseSkirt: string;
  baseTop: string;
  baseBottom: string;
  baseLabel: string;
  modSkirt: string;
  modTop: string;
  modBottom: string;
  modLabel: string;
  accentSkirt: string;
  accentTop: string;
  accentBottom: string;
  accentLabel: string;
  knobTop: string;
  knobBottom: string;
  knobRing: string;
}

const GRAPHITE: Palette = {
  caseTop: '#26282e',
  caseBottom: '#0b0c0f',
  caseBorder: 'rgba(255,255,255,0.10)',
  well: '#08090b',
  baseSkirt: '#0d0e11',
  baseTop: '#41444d',
  baseBottom: '#292c33',
  baseLabel: '#f1f2f5',
  modSkirt: '#0a0b0e',
  modTop: '#34373f',
  modBottom: '#22242a',
  modLabel: '#e7e8ec',
  accentSkirt: '#6d5107',
  accentTop: '#ffd84a',
  accentBottom: '#e0a800',
  accentLabel: '#211a06',
  knobTop: '#2a2c32',
  knobBottom: '#0c0d10',
  knobRing: '#c9ccd4',
};

const RETRO: Palette = {
  caseTop: '#c9c6bf',
  caseBottom: '#8d8a84',
  caseBorder: 'rgba(70,66,60,0.35)',
  well: '#6f6c66',
  baseSkirt: '#8b8882',
  baseTop: '#e1ded7',
  baseBottom: '#cbc8c1',
  baseLabel: '#3b3935',
  modSkirt: '#57554f',
  modTop: '#7d7a74',
  modBottom: '#66635e',
  modLabel: '#f4efe6',
  accentSkirt: '#8c2f1c',
  accentTop: '#f06b43',
  accentBottom: '#cf4c2b',
  accentLabel: '#fff5ee',
  knobTop: '#e4e6ea',
  knobBottom: '#8f9298',
  knobRing: '#f4f5f7',
};

/** Yellow/orange keycaps in both retail colourways. */
const ACCENT_KEYS = new Set<number>([15, 70, 94]);
/** Darker modifier/navigation keycaps in the retro colourway. */
const MODIFIER_KEYS = new Set<number>([
  43, 31, 32, 41, 42, 57, 58, 78, 79, 90, 91, 92, 93, 95, 97, 98, 99, 100, 101,
]);

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  if (typeof ctx.roundRect === 'function') {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    return;
  }
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

const luminance = (rgb: Rgb) => (rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114) / 255;

export function drawKeyboard(
  canvas: HTMLCanvasElement,
  colors: Record<number, Rgb>,
  options: DrawOptions = {},
): void {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height) return;

  const dpr = window.devicePixelRatio || 1;
  const pixelWidth = Math.round(width * dpr);
  const pixelHeight = Math.round(height * dpr);
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const appearance = options.appearance ?? 'lighting';
  const palette = options.colorway === 'retro' ? RETRO : GRAPHITE;
  const scale = Math.min(width / VIEW.w, height / VIEW.h);
  const ox = (width - VIEW.w * scale) / 2 - VIEW.x * scale;
  const oy = (height - VIEW.h * scale) / 2 - VIEW.y * scale;
  ctx.translate(ox, oy);
  const s = (value: number) => value * scale;

  const showLabels = options.showLabels !== false;
  const glow = options.glow !== false && appearance === 'lighting';
  const modified = options.modified ?? new Set<number>();
  const dim = options.dim ?? 1;

  // Case
  const caseGradient = ctx.createLinearGradient(0, s(VIEW.y), 0, s(VIEW.y + VIEW.h));
  caseGradient.addColorStop(0, palette.caseTop);
  caseGradient.addColorStop(1, palette.caseBottom);
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = s(18);
  ctx.shadowOffsetY = s(6);
  ctx.fillStyle = caseGradient;
  roundRect(ctx, s(VIEW.x + 1), s(VIEW.y + 1), s(VIEW.w - 2), s(VIEW.h - 2), s(18));
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = palette.caseBorder;
  ctx.lineWidth = Math.max(1, s(1.2));
  ctx.stroke();

  // Recessed key well
  const wellGradient = ctx.createLinearGradient(0, s(VIEW.y + 12), 0, s(VIEW.y + VIEW.h - 8));
  wellGradient.addColorStop(0, 'rgba(0,0,0,0.28)');
  wellGradient.addColorStop(1, 'rgba(255,255,255,0.03)');
  ctx.fillStyle = wellGradient;
  roundRect(ctx, s(VIEW.x + 9), s(VIEW.y + 11), s(VIEW.w - 18), s(VIEW.h - 22), s(11));
  ctx.fill();

  const lit = KEY_RECTS.map((key) => {
    const rgb = colors[key.id] ?? [0, 0, 0];
    return { key, rgb, value: Math.max(...rgb) / 255 };
  });

  if (glow) {
    ctx.save();
    for (const { key, rgb, value } of lit) {
      if (value < 0.04 || key.isKnob) continue;
      ctx.shadowColor = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${0.85 * value * dim})`;
      ctx.shadowBlur = s(16);
      ctx.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${0.5 * value * dim})`;
      roundRect(ctx, s(key.x + 2), s(key.y + 3), s(key.w - 7), s(key.h - 8), s(5));
      ctx.fill();
    }
    ctx.restore();
  }

  for (const { key, rgb, value } of lit) {
    const x = s(key.x);
    const y = s(key.y);
    const w = s(key.w);
    const h = s(key.h);

    if (key.isKnob) {
      const cx = x + w / 2;
      const cy = y + h / 2;
      const radius = Math.min(w, h) / 2;
      // Recess
      ctx.beginPath();
      ctx.arc(cx, cy + s(1), radius + s(1.5), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fill();
      // Metal ring
      const ring = ctx.createLinearGradient(0, cy - radius, 0, cy + radius);
      ring.addColorStop(0, palette.knobRing);
      ring.addColorStop(0.5, palette.knobBottom);
      ring.addColorStop(1, palette.knobRing);
      ctx.beginPath();
      ctx.arc(cx, cy, radius - s(1), 0, Math.PI * 2);
      ctx.fillStyle = ring;
      ctx.fill();
      // Knurled dark cap
      const cap = ctx.createLinearGradient(0, cy - radius, 0, cy + radius);
      cap.addColorStop(0, palette.knobTop);
      cap.addColorStop(1, palette.knobBottom);
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.74, 0, Math.PI * 2);
      ctx.fillStyle = cap;
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = Math.max(1, s(0.7));
      for (let i = 0; i < 18; i += 1) {
        const angle = (i / 18) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(angle) * radius * 0.8, cy + Math.sin(angle) * radius * 0.8);
        ctx.lineTo(cx + Math.cos(angle) * radius * 0.95, cy + Math.sin(angle) * radius * 0.95);
        ctx.stroke();
      }
      // Indicator dot
      ctx.beginPath();
      ctx.arc(cx, cy - radius * 0.45, Math.max(1, s(1.4)), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fill();
      continue;
    }

    const isAccent = ACCENT_KEYS.has(key.id);
    const isModifier = options.colorway === 'retro' && MODIFIER_KEYS.has(key.id);
    const skirt = isAccent ? palette.accentSkirt : isModifier ? palette.modSkirt : palette.baseSkirt;
    const top = isAccent ? palette.accentTop : isModifier ? palette.modTop : palette.baseTop;
    const bottom = isAccent
      ? palette.accentBottom
      : isModifier
        ? palette.modBottom
        : palette.baseBottom;

    // Keycap skirt
    roundRect(ctx, x, y, w, h, s(4.6));
    ctx.fillStyle = skirt;
    ctx.fill();

    // Top face
    const inset = s(2.2);
    const topX = x + inset;
    const topY = y + inset * 0.85;
    const topW = w - inset * 2;
    const topH = h - inset * 2.2;
    const face = ctx.createLinearGradient(0, topY, 0, topY + topH);
    face.addColorStop(0, top);
    face.addColorStop(1, bottom);
    roundRect(ctx, topX, topY, topW, topH, s(3.6));
    ctx.fillStyle = face;
    ctx.fill();

    // Subtle top highlight
    ctx.strokeStyle = 'rgba(255,255,255,0.10)';
    ctx.lineWidth = Math.max(0.6, s(0.7));
    roundRect(ctx, topX + s(0.5), topY + s(0.5), topW - s(1), topH - s(1), s(3.2));
    ctx.stroke();

    if (value > 0.02) {
      const strength = appearance === 'lighting' ? 0.22 + 0.62 * value * dim : 0.3 + 0.5 * value;
      ctx.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${strength})`;
      roundRect(ctx, topX, topY, topW, topH, s(3.4));
      ctx.fill();
    }

    if (options.selected === key.id) {
      ctx.strokeStyle = '#ff5c8a';
      ctx.lineWidth = Math.max(1.6, s(2.2));
      roundRect(ctx, x - s(0.8), y - s(0.8), w + s(1.6), h + s(1.6), s(6));
      ctx.stroke();
    } else if (modified.has(key.id)) {
      ctx.strokeStyle = '#f5b942';
      ctx.lineWidth = Math.max(1.4, s(1.8));
      roundRect(ctx, x + s(0.4), y + s(0.4), w - s(0.8), h - s(0.8), s(5));
      ctx.stroke();
    } else if (options.fnKey === key.id) {
      ctx.strokeStyle = '#7aa7ff';
      ctx.lineWidth = Math.max(1.2, s(1.5));
      roundRect(ctx, x + s(0.8), y + s(0.8), w - s(1.6), h - s(1.6), s(5));
      ctx.stroke();
    }

    if (showLabels) {
      const lum = luminance(rgb);
      const bright = appearance === 'lighting' && value > 0.35 && lum > 0.55;
      const labelColor = bright
        ? 'rgba(10,10,14,0.88)'
        : isAccent
          ? palette.accentLabel
          : isModifier
            ? palette.modLabel
            : palette.baseLabel;
      ctx.fillStyle = labelColor;
      const fontSize = Math.max(6, Math.min(10, (key.label.length > 4 ? 7.1 : 9.2) * scale));
      ctx.font = `600 ${fontSize}px "Inter Variable", Inter, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(key.label, x + w / 2, y + h / 2 + s(0.4), w - s(4));
    }
  }
}

/** Hit-test a pointer position in CSS pixels against the logical geometry. */
export function keyAtPoint(
  canvas: HTMLCanvasElement,
  clientX: number,
  clientY: number,
): number | null {
  const bounds = canvas.getBoundingClientRect();
  const width = bounds.width;
  const height = bounds.height;
  if (!width || !height) return null;

  const scale = Math.min(width / VIEW.w, height / VIEW.h);
  const ox = (width - VIEW.w * scale) / 2 - VIEW.x * scale;
  const oy = (height - VIEW.h * scale) / 2 - VIEW.y * scale;
  const x = (clientX - bounds.left - ox) / scale;
  const y = (clientY - bounds.top - oy) / scale;

  for (const key of KEY_RECTS) {
    if (key.isKnob) continue;
    if (x >= key.x && x <= key.x + key.w && y >= key.y && y <= key.y + key.h) {
      return key.id;
    }
  }
  return null;
}

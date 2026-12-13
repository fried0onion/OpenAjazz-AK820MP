import { KEYS, KNOB_RECT, type KeyDefinition } from '../types/ajazz';

/**
 * AJAZZ AK820 Max Plus 75% geometry, taken from the vendor layout file.
 * The canvas renderer scales this space uniformly, so the numbers are a
 * coordinate system rather than CSS pixels.
 */
export interface KeyRect {
  /** LED slot for keys, -1 for the decorative knob. */
  id: number;
  label: string;
  row: number;
  col: number;
  x: number;
  y: number;
  w: number;
  h: number;
  isKnob: boolean;
  definition: KeyDefinition | null;
}

const PAD = 14;

const keyRects: KeyRect[] = KEYS.map((key) => {
  const [x, y, w, h] = key.rect;
  return {
    id: key.led,
    label: key.label,
    row: key.row,
    col: key.col,
    x,
    y,
    w,
    h,
    isKnob: false,
    definition: key,
  };
});

const knobRect: KeyRect = {
  id: -1,
  label: 'VOL',
  row: 0,
  col: KNOB_RECT.x,
  x: KNOB_RECT.x,
  y: KNOB_RECT.y,
  w: KNOB_RECT.w,
  h: KNOB_RECT.h,
  isKnob: true,
  definition: null,
};

export const KEY_RECTS: KeyRect[] = [...keyRects, knobRect];

export const KEY_RECT_BY_LED: Record<number, KeyRect> = Object.fromEntries(
  keyRects.map((rect) => [rect.id, rect]),
);

const minX = Math.min(...KEY_RECTS.map((rect) => rect.x));
const minY = Math.min(...KEY_RECTS.map((rect) => rect.y));
const maxX = Math.max(...KEY_RECTS.map((rect) => rect.x + rect.w));
const maxY = Math.max(...KEY_RECTS.map((rect) => rect.y + rect.h));

export const VIEW = {
  x: minX - PAD,
  y: minY - PAD,
  w: maxX - minX + PAD * 2,
  h: maxY - minY + PAD * 2,
};

export const VIEW_ASPECT = VIEW.w / VIEW.h;

export interface NormalizedPosition {
  u: number;
  v: number;
  row: number;
  col: number;
}

export const KEY_POSITIONS: Record<number, NormalizedPosition> = Object.fromEntries(
  keyRects.map((rect) => [
    rect.id,
    {
      u: (rect.x + rect.w / 2 - minX) / (maxX - minX),
      v: (rect.y + rect.h / 2 - minY) / (maxY - minY),
      row: rect.row,
      col: rect.col,
    },
  ]),
);

/** Row-major order used by sweeping effects. */
export const KEY_ORDER: number[] = [...keyRects]
  .sort((a, b) => a.row - b.row || a.x - b.x)
  .map((rect) => rect.id);

export const KEY_ROW_INDEX: Record<number, number> = Object.fromEntries(
  KEY_ORDER.map((led, index) => [led, index]),
);

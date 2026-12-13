import { describe, expect, it } from 'vitest';
import {
  COLORWAYS,
  EFFECTS,
  FN_CODE,
  HARDWARE_EFFECTS,
  KEYS,
  KEY_BY_CODE,
  KEY_BY_LED,
  LED_SLOTS,
  PALETTE,
  codeName,
  keyCode,
  targetCode,
  usageLabel,
} from '../src/types/ajazz';
import { KEY_POSITIONS, KEY_RECTS, VIEW } from '../src/lib/layout';

describe('AK820 Max Plus key map', () => {
  it('has 82 physical keys with unique codes and LED slots', () => {
    expect(KEYS).toHaveLength(82);
    expect(new Set(KEYS.map((key) => key.code)).size).toBe(82);
    expect(new Set(KEYS.map((key) => key.led)).size).toBe(82);
  });

  it('keeps every LED slot inside the 108-slot buffer', () => {
    for (const key of KEYS) {
      expect(key.led).toBeGreaterThanOrEqual(0);
      expect(key.led).toBeLessThan(LED_SLOTS);
    }
  });

  it('maps the known anchor keys', () => {
    expect(KEY_BY_LED[15]?.label).toBe('Esc');
    expect(KEY_BY_LED[59]?.label).toBe('A');
    expect(KEY_BY_LED[94]?.label).toBe('Space');
    expect(KEY_BY_LED[97]?.label).toBe('Fn');
    expect(KEY_BY_CODE[FN_CODE]?.led).toBe(97);
    expect(KEY_BY_LED[15]?.code).toBe(0x29);
  });

  it('has a positive vendor rectangle for every key', () => {
    for (const key of KEYS) {
      const [x, y, w, h] = key.rect;
      expect(x).toBeGreaterThan(0);
      expect(y).toBeGreaterThan(0);
      expect(w).toBeGreaterThanOrEqual(33);
      expect(h).toBeGreaterThanOrEqual(33);
    }
  });

  it('renders 82 keys plus the decorative knob', () => {
    expect(KEY_RECTS).toHaveLength(83);
    expect(KEY_RECTS.filter((rect) => rect.isKnob)).toHaveLength(1);
    expect(KEY_RECTS.filter((rect) => !rect.isKnob)).toHaveLength(82);
  });

  it('normalises key positions to 0..1', () => {
    for (const position of Object.values(KEY_POSITIONS)) {
      expect(position.u).toBeGreaterThanOrEqual(0);
      expect(position.u).toBeLessThanOrEqual(1);
      expect(position.v).toBeGreaterThanOrEqual(0);
      expect(position.v).toBeLessThanOrEqual(1);
    }
    expect(VIEW.w).toBeGreaterThan(VIEW.h);
  });
});

describe('name tables', () => {
  it('round-trips key names and media targets', () => {
    expect(keyCode('esc')).toBe(0x29);
    expect(keyCode('Escape')).toBe(0x29);
    expect(keyCode('lctrl')).toBe(0xe0);
    expect(keyCode('fn')).toBe(FN_CODE);
    expect(targetCode('volup')).toBe(0xea);
    expect(targetCode('playpause')).toBe(0xee);
    expect(codeName(0xaf)).toBe('fn');
    expect(codeName(0x29)).toBe('esc');
    expect(usageLabel(0x29)).toBe('Escape');
    expect(usageLabel(0xea)).toBe('Volume Up');
  });

  it('throws on unknown names', () => {
    expect(() => keyCode('not-a-key')).toThrow(/unknown key/);
  });
});

describe('effects and palette', () => {
  it('exposes 16 hardware effects plus host/custom modes', () => {
    expect(HARDWARE_EFFECTS).toHaveLength(16);
    expect(HARDWARE_EFFECTS.map((effect) => effect.mode).sort((a, b) => a - b)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 15, 16, 17, 18, 19,
    ]);
    expect(EFFECTS.find((effect) => effect.mode === 22)?.category).toBe('host');
    expect(EFFECTS.find((effect) => effect.mode === 24)?.category).toBe('custom');
  });

  it('has the eight firmware palette entries', () => {
    expect(PALETTE).toHaveLength(8);
    expect(PALETTE[7].hex).toBeNull();
  });

  it('offers both retail colourways', () => {
    expect(COLORWAYS.map((option) => option.id)).toEqual(['graphite', 'retro']);
  });
});

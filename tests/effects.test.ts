import { describe, expect, it } from 'vitest';
import { HARDWARE_EFFECTS, KEYS } from '../src/types/ajazz';
import { frameForEffect, frameFromHexMap, hexToRgb, hsv, autoPresses, REACTIVE_MODES } from '../src/lib/effects';
import { liveFrame, type LiveStyle } from '../src/lib/live';

describe('colour helpers', () => {
  it('parses hex and rejects malformed input as black', () => {
    expect(hexToRgb('#ff0080')).toEqual([255, 0, 128]);
    expect(hexToRgb('00FF00')).toEqual([0, 255, 0]);
    expect(hexToRgb('nope')).toEqual([0, 0, 0]);
  });

  it('produces bounded HSV channels', () => {
    for (let i = 0; i < 12; i += 1) {
      for (const channel of hsv(i / 12)) {
        expect(channel).toBeGreaterThanOrEqual(0);
        expect(channel).toBeLessThanOrEqual(255);
      }
    }
  });
});

describe('firmware effect preview', () => {
  it('returns a valid frame for every hardware effect', () => {
    for (const effect of HARDWARE_EFFECTS) {
      const frame = frameForEffect(
        { mode: effect.mode, brightness: 5, speed: 3, direction: 0, colorIndex: 7 },
        1.25,
      );
      expect(Object.keys(frame)).toHaveLength(82);
      for (const key of KEYS) {
        const rgb = frame[key.led];
        expect(rgb).toBeDefined();
        for (const channel of rgb) {
          expect(channel).toBeGreaterThanOrEqual(0);
          expect(channel).toBeLessThanOrEqual(255);
        }
      }
    }
  });

  it('is dark when lights off is requested', () => {
    const frame = frameForEffect(
      { mode: 7, brightness: 5, speed: 3, direction: 0, colorIndex: 7, lightsOff: true },
      0,
    );
    expect(frame).toEqual({});
  });

  it('respects the direction bit', () => {
    const forward = frameForEffect(
      { mode: 1, brightness: 5, speed: 3, direction: 0, colorIndex: 7 },
      0.4,
    );
    const reverse = frameForEffect(
      { mode: 1, brightness: 5, speed: 3, direction: 1, colorIndex: 7 },
      0.4,
    );
    expect(forward[15]).not.toEqual(reverse[15]);
  });
});

describe('live frames', () => {
  it('produces bounded frames for every style', () => {
    const styles: LiveStyle[] = ['spectrum', 'pulse', 'rain', 'fire', 'audio'];
    for (const style of styles) {
      const frame = liveFrame(style, 2.2, [0.1, 0.4, 0.9, 0.2, 0.5]);
      expect(Object.keys(frame)).toHaveLength(82);
      for (const rgb of Object.values(frame)) {
        for (const channel of rgb) {
          expect(channel).toBeGreaterThanOrEqual(0);
          expect(channel).toBeLessThanOrEqual(255);
        }
      }
    }
  });

  it('maps explicit hex maps only for supplied slots', () => {
    const frame = frameFromHexMap({ 15: '#ff0000' });
    expect(Object.keys(frame)).toEqual(['15']);
    expect(frame[15]).toEqual([255, 0, 0]);
  });
});
describe('reactive firmware effects', () => {
  it('marks Ejection and Scroll as reactive', () => {
    expect(REACTIVE_MODES.has(4)).toBe(true);
    expect(REACTIVE_MODES.has(12)).toBe(true);
  });

  it('simulates presses so reactive previews are not dead', () => {
    const presses = autoPresses(2.0);
    expect(presses.length).toBeGreaterThan(0);
    for (const press of presses) {
      expect(press.at).toBeLessThanOrEqual(2.0);
    }
  });

  it('lights keys over time for both reactive effects', () => {
    for (const mode of [4, 12]) {
      const early = frameForEffect(
        { mode, brightness: 5, speed: 3, direction: 0, colorIndex: 7 },
        0.4,
      );
      const later = frameForEffect(
        { mode, brightness: 5, speed: 3, direction: 0, colorIndex: 7 },
        0.9,
      );
      const lit = Object.values(early).filter((rgb) => Math.max(...rgb) > 0).length;
      expect(lit).toBeGreaterThan(0);
      expect(early).not.toEqual(later);
    }
  });
});


import { describe, expect, it } from 'vitest';
import {
  SAFE_MODE,
  buildPacket,
  isAllowedCommand,
  ledBuffer,
  parseStatus,
  validateLighting,
} from '../src/services/ajazz';
import { DEFAULT_LIGHTING, PRODUCT_WIRED, PRODUCT_WIRELESS, VENDOR_ID } from '../src/types/ajazz';

describe('safe command allowlist', () => {
  it('targets only the two known AK820 Max Plus product IDs', () => {
    expect(VENDOR_ID).toBe(0x1a2c);
    expect(SAFE_MODE.products).toEqual([PRODUCT_WIRED, PRODUCT_WIRELESS]);
  });

  it('allows verified writes and frame ranges', () => {
    for (const cmd of [0x07, 0x09, 0x0b, 0x0c, 0x0d, 0x0e, 0x10]) {
      expect(isAllowedCommand(cmd)).toBe(true);
    }
    for (let cmd = 0xf0; cmd <= 0xfb; cmd += 1) {
      expect(isAllowedCommand(cmd)).toBe(true);
    }
  });

  it('refuses remap, macro, reset, factory and unknown commands', () => {
    for (const cmd of [0x00, 0x01, 0x02, 0x04, 0x08, 0x0a, 0x0f, 0x11, 0xef, 0xfc, 0xff]) {
      expect(isAllowedCommand(cmd)).toBe(false);
      expect(() => buildPacket(cmd)).toThrow(/Blocked command/);
    }
  });
});

describe('buildPacket', () => {
  it('builds a zero-padded 64-byte report with the magic header', () => {
    const packet = buildPacket(0x07, [6, 4, 3, 0, 7]);
    expect(packet).toHaveLength(64);
    expect(Array.from(packet.slice(0, 10))).toEqual([0xaa, 0x55, 0xcc, 0x33, 0x07, 6, 4, 3, 0, 7]);
    expect(packet.slice(10).every((byte) => byte === 0)).toBe(true);
  });

  it('rejects oversized payloads', () => {
    expect(() => buildPacket(0x07, new Array(60).fill(0))).toThrow(/oversized/);
  });

  it('rejects non-byte arguments', () => {
    expect(() => buildPacket(0x07, [256])).toThrow(/non-byte/);
    expect(() => buildPacket(0x07, [-1])).toThrow(/non-byte/);
    expect(() => buildPacket(0x07, [1.5])).toThrow(/non-byte/);
  });
});

describe('lighting validation', () => {
  it('accepts the default and custom mode', () => {
    expect(() => validateLighting(DEFAULT_LIGHTING)).not.toThrow();
    expect(() => validateLighting({ ...DEFAULT_LIGHTING, mode: 24 })).not.toThrow();
  });

  it('accepts every hardware effect mode', () => {
    for (const mode of [1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 15, 16, 17, 18, 19]) {
      expect(() => validateLighting({ ...DEFAULT_LIGHTING, mode })).not.toThrow();
    }
  });

  it('rejects disabled, out-of-range and unknown modes', () => {
    for (const mode of [0, 10, 13, 14, 20, 25, -1]) {
      expect(() => validateLighting({ ...DEFAULT_LIGHTING, mode })).toThrow(/mode/);
    }
  });

  it('rejects out-of-range brightness, speed, direction and colour', () => {
    expect(() => validateLighting({ ...DEFAULT_LIGHTING, brightness: 0 })).toThrow(/Brightness/);
    expect(() => validateLighting({ ...DEFAULT_LIGHTING, brightness: 6 })).toThrow(/Brightness/);
    expect(() => validateLighting({ ...DEFAULT_LIGHTING, speed: 0 })).toThrow(/Speed/);
    expect(() => validateLighting({ ...DEFAULT_LIGHTING, speed: 6 })).toThrow(/Speed/);
    expect(() => validateLighting({ ...DEFAULT_LIGHTING, direction: 2 as 0 | 1 })).toThrow(/Direction/);
    expect(() => validateLighting({ ...DEFAULT_LIGHTING, colorIndex: 8 })).toThrow(/Colour/);
  });
});

describe('ledBuffer', () => {
  it('places an LED colour at slot * 3 in a 324-byte buffer', () => {
    const buffer = ledBuffer({ 15: '#ff0000', 59: '#00ff00' });
    expect(buffer).toHaveLength(108 * 3);
    expect(Array.from(buffer.slice(45, 48))).toEqual([255, 0, 0]);
    expect(Array.from(buffer.slice(177, 180))).toEqual([0, 255, 0]);
    expect(buffer.slice(0, 45).every((byte) => byte === 0)).toBe(true);
  });

  it('rejects LED slots outside 0..107 and malformed colours', () => {
    expect(() => ledBuffer({ 108: '#ffffff' })).toThrow(/LED index/);
    expect(() => ledBuffer({ '-1': '#ffffff' })).toThrow(/LED index/);
    expect(() => ledBuffer({ 1: 'red' })).toThrow(/Invalid colour/);
    expect(() => ledBuffer({ 1: '#fff' })).toThrow(/Invalid colour/);
  });
});

describe('parseStatus', () => {
  const packet = (battery: number, power: number) =>
    Uint8Array.from([0xaa, 0x55, 0xcc, 0x33, 0x0e, battery, power, 0, 0]);

  it('parses battery and power state', () => {
    expect(parseStatus(packet(87, 2))).toMatchObject({
      battery: 87,
      power: 2,
      onCharger: false,
      online: true,
    });
    expect(parseStatus(packet(100, 3))).toMatchObject({
      battery: 100,
      onCharger: true,
    });
  });

  it('ignores battery values above 100', () => {
    expect(parseStatus(packet(120, 1))?.battery).toBeNull();
  });

  it('rejects wrong magic, wrong command and short replies', () => {
    expect(parseStatus(Uint8Array.from([0, 1, 2, 3, 0x0e, 50, 2]))).toBeNull();
    expect(parseStatus(Uint8Array.from([0xaa, 0x55, 0xcc, 0x33, 0x07, 50, 2]))).toBeNull();
    expect(parseStatus(Uint8Array.from([0xaa, 0x55, 0xcc, 0x33, 0x0e]))).toBeNull();
  });
});

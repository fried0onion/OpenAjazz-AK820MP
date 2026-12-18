import { describe, expect, it } from 'vitest';
import {
  BluetoothBattery,
  isWebBluetoothSupported,
  parseBatteryLevel,
} from '../src/services/bluetoothBattery';

const dataView = (bytes: number[]) => new DataView(new Uint8Array(bytes).buffer);

describe('Bluetooth battery parsing', () => {
  it('reads a valid percentage', () => {
    expect(parseBatteryLevel(dataView([73]))).toBe(73);
    expect(parseBatteryLevel(dataView([0]))).toBe(0);
    expect(parseBatteryLevel(dataView([100]))).toBe(100);
  });

  it('ignores out-of-range and empty values', () => {
    expect(parseBatteryLevel(dataView([101]))).toBeNull();
    expect(parseBatteryLevel(dataView([]))).toBeNull();
    expect(parseBatteryLevel(null)).toBeNull();
    expect(parseBatteryLevel(undefined)).toBeNull();
  });
});

describe('Web Bluetooth availability', () => {
  it('reports unsupported when navigator.bluetooth is absent', async () => {
    const original = (navigator as Navigator & { bluetooth?: unknown }).bluetooth;
    if (original !== undefined) {
      Object.defineProperty(navigator, 'bluetooth', { value: undefined, configurable: true });
    }
    try {
      expect(isWebBluetoothSupported()).toBe(false);
      const reader = new BluetoothBattery();
      expect(await reader.connect()).toBe(false);
      expect(reader.getState()).toMatchObject({
        supported: false,
        connected: false,
        connecting: false,
      });
      expect(reader.getState().error).toMatch(/not available/i);
      expect(await reader.tryReconnect()).toBe(false);
    } finally {
      if (original !== undefined) {
        Object.defineProperty(navigator, 'bluetooth', { value: original, configurable: true });
      }
    }
  });
});

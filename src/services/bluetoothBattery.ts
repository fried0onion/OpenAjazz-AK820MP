// Read-only Bluetooth battery reader using the standard BLE Battery Service.
//
// This is deliberately separate from the vendor HID configurator:
//   * Service 0x180F ("battery_service"), characteristic 0x2A19 ("battery_level")
//   * Read / notifications only — never writes to any characteristic
//   * Never touches vendor services (no OTA / firmware paths)
//
// Web Bluetooth is Chromium-only and requires HTTPS or localhost. The AK820
// Max Plus is not verified to expose this service; it depends on the keyboard's
// Bluetooth firmware / OS GATT table.

const BATTERY_SERVICE = 'battery_service';
const BATTERY_LEVEL = 'battery_level';

export interface BluetoothBatteryState {
  supported: boolean;
  connected: boolean;
  connecting: boolean;
  deviceName: string | null;
  battery: number | null;
  error: string | null;
}

type Listener = (state: BluetoothBatteryState) => void;

/** Parse the standard Battery Level characteristic (0..100). */
export function parseBatteryLevel(value: DataView | null | undefined): number | null {
  if (!value || value.byteLength < 1) return null;
  const percent = value.getUint8(0);
  return percent <= 100 ? percent : null;
}

export function isWebBluetoothSupported(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.bluetooth !== 'undefined';
}

export class BluetoothBattery {
  private device: BluetoothDevice | null = null;
  private characteristic: BluetoothRemoteGATTCharacteristic | null = null;
  private listeners: Listener[] = [];
  private state: BluetoothBatteryState = {
    supported: isWebBluetoothSupported(),
    connected: false,
    connecting: false,
    deviceName: null,
    battery: null,
    error: null,
  };

  getState(): BluetoothBatteryState {
    return this.state;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.push(listener);
    listener(this.state);
    return () => {
      this.listeners = this.listeners.filter((item) => item !== listener);
    };
  }

  private emit(patch: Partial<BluetoothBatteryState>): void {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((listener) => listener(this.state));
  }

  private readonly onValue = (event: Event): void => {
    const target = event.target as BluetoothRemoteGATTCharacteristic | null;
    const percent = parseBatteryLevel(target?.value);
    if (percent !== null) this.emit({ battery: percent, error: null });
  };

  private readonly onDisconnected = (): void => {
    this.cleanupConnection();
    this.emit({
      connected: false,
      connecting: false,
      battery: null,
      error: 'Bluetooth device disconnected.',
    });
  };

  private cleanupConnection(): void {
    if (this.characteristic) {
      this.characteristic.removeEventListener('characteristicvaluechanged', this.onValue);
      void this.characteristic.stopNotifications().catch(() => {});
    }
    if (this.device) {
      this.device.removeEventListener('gattserverdisconnected', this.onDisconnected);
    }
    this.characteristic = null;
    this.device = null;
  }

  private async connectDevice(device: BluetoothDevice): Promise<boolean> {
    this.emit({ connecting: true, error: null });
    try {
      if (!device.gatt) throw new Error('This Bluetooth device does not expose GATT.');
      const server = await device.gatt.connect();
      const service = await server.getPrimaryService(BATTERY_SERVICE);
      const characteristic = await service.getCharacteristic(BATTERY_LEVEL);

      this.device = device;
      this.characteristic = characteristic;
      device.addEventListener('gattserverdisconnected', this.onDisconnected);
      characteristic.addEventListener('characteristicvaluechanged', this.onValue);

      this.emit({
        connected: true,
        connecting: false,
        deviceName: device.name || 'Bluetooth keyboard',
        battery: null,
        error: null,
      });

      // Prefer notifications, but fall back to a one-shot read for devices
      // that only answer readValue(). Notifications are also less likely to
      // return a stale cached value.
      let notifications = false;
      try {
        await characteristic.startNotifications();
        notifications = true;
      } catch {
        /* fall back to readValue() below */
      }

      let initial: number | null = null;
      try {
        initial = parseBatteryLevel(await characteristic.readValue());
      } catch {
        /* notifications may still supply the level */
      }
      if (initial !== null) this.emit({ battery: initial });
      if (!notifications && initial === null) {
        throw new Error('The keyboard did not return a Bluetooth battery level.');
      }
      return true;
    } catch (error) {
      this.cleanupConnection();
      if (device.gatt?.connected) {
        try {
          device.gatt.disconnect();
        } catch {
          /* already gone */
        }
      }
      this.device = null;
      this.characteristic = null;
      const name = error instanceof Error ? error.name : '';
      const message =
        name === 'NotFoundError'
          ? 'No Bluetooth device selected.'
          : name === 'SecurityError' || name === 'NotAllowedError'
            ? 'Bluetooth permission was denied.'
            : error instanceof Error
              ? error.message
              : String(error);
      this.emit({ connected: false, connecting: false, battery: null, error: message });
      return false;
    }
  }

  async connect(): Promise<boolean> {
    if (!isWebBluetoothSupported()) {
      this.emit({
        supported: false,
        error: 'Web Bluetooth is not available in this browser.',
      });
      return false;
    }
    if (this.state.connecting || this.state.connected) return false;

    let device: BluetoothDevice;
    try {
      // acceptAllDevices avoids hiding keyboards that do not advertise the
      // Battery Service in their advertisement packet.
      device = await navigator.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: [BATTERY_SERVICE],
      });
    } catch (error) {
      const name = error instanceof Error ? error.name : '';
      this.emit({
        connected: false,
        connecting: false,
        battery: null,
        error:
          name === 'NotFoundError'
            ? 'No Bluetooth device selected.'
            : name === 'SecurityError' || name === 'NotAllowedError'
              ? 'Bluetooth permission was denied.'
              : error instanceof Error
                ? error.message
                : String(error),
      });
      return false;
    }
    return this.connectDevice(device);
  }

  /** Silently reconnect to a previously granted Bluetooth device when supported. */
  async tryReconnect(): Promise<boolean> {
    if (!isWebBluetoothSupported() || this.state.connected || this.state.connecting) {
      return false;
    }
    const getDevices = navigator.bluetooth.getDevices;
    if (typeof getDevices !== 'function') return false;
    try {
      const devices = await getDevices.call(navigator.bluetooth);
      if (devices.length === 0) return false;
      return await this.connectDevice(devices[0]);
    } catch {
      return false;
    }
  }

  async disconnect(): Promise<void> {
    const device = this.device;
    this.cleanupConnection();
    if (device?.gatt?.connected) {
      try {
        device.gatt.disconnect();
      } catch {
        /* already gone */
      }
    }
    this.emit({
      connected: false,
      connecting: false,
      deviceName: null,
      battery: null,
      error: null,
    });
  }
}

export const bluetoothBattery = new BluetoothBattery();

import { describe, expect, it } from 'vitest';
import { AjazzKeyboard, isAllowedCommand } from '../src/services/ajazz';
import { DEFAULT_LIGHTING, PRODUCT_WIRED, VENDOR_ID } from '../src/types/ajazz';

class FakeHidDevice {
  vendorId = VENDOR_ID;
  productId = PRODUCT_WIRED;
  productName = 'Fake AK820 Max Plus';
  opened = false;
  collections = [{ usagePage: 0xff02, usage: 0x02, type: 1 }];
  packets: Uint8Array[] = [];
  private listeners: Array<(event: unknown) => void> = [];

  async open() {
    this.opened = true;
  }

  async close() {
    this.opened = false;
  }

  addEventListener(type: string, listener: (event: unknown) => void) {
    if (type === 'inputreport') this.listeners.push(listener);
  }

  removeEventListener(type: string, listener: (event: unknown) => void) {
    if (type === 'inputreport') this.listeners = this.listeners.filter((item) => item !== listener);
  }

  async sendReport(_reportId: number, data: Uint8Array | number[]) {
    const packet = Uint8Array.from(data as Uint8Array);
    this.packets.push(packet);
    if (packet[4] === 0x0e) {
      const reply = new Uint8Array(64);
      reply.set([0xaa, 0x55, 0xcc, 0x33, 0x0e, 87, 2]);
      const event = { data: new DataView(reply.buffer), device: this, reportId: 0 };
      this.listeners.forEach((listener) => listener(event));
    }
  }
}

const open = async (device = new FakeHidDevice()) => {
  const keyboard = await AjazzKeyboard.open(device as unknown as HIDDevice);
  return { keyboard, device };
};

describe('transport safety invariants', () => {
  it('emits only allowlisted, 64-byte, magic-prefixed packets for every operation', async () => {
    const { keyboard, device } = await open();

    const status = await keyboard.status();
    expect(status?.battery).toBe(87);
    expect(status?.power).toBe(2);

    await keyboard.applyLighting(DEFAULT_LIGHTING);
    await keyboard.setCustomColors({ 15: '#ff0000', 59: '#00ff00' }, 5);
    await keyboard.lightsOff();
    await keyboard.enterLiveMode(22);
    await keyboard.sendFrame({ 15: '#00ff00', 59: '#0000ff' });
    await keyboard.setSleepTime(1);
    await keyboard.setResponseTime(2);
    await keyboard.setFnSwitch(true);
    await keyboard.close();

    expect(device.packets.length).toBeGreaterThan(10);
    for (const packet of device.packets) {
      expect(packet).toHaveLength(64);
      expect(Array.from(packet.slice(0, 4))).toEqual([0xaa, 0x55, 0xcc, 0x33]);
      expect(isAllowedCommand(packet[4])).toBe(true);
    }

    const commands = new Set(device.packets.map((packet) => packet[4]));
    for (const blocked of [0x00, 0x01, 0x02, 0x04, 0x08, 0x0a, 0x0f]) {
      expect(commands.has(blocked)).toBe(false);
    }
  });

  it('refuses unsupported lighting before opening a report', async () => {
    const { keyboard, device } = await open();
    await expect(
      keyboard.applyLighting({ ...DEFAULT_LIGHTING, mode: 10 }),
    ).rejects.toThrow(/mode/);
    expect(device.packets).toHaveLength(0);
  });

  it('refuses out-of-range LED slots and colours', async () => {
    const { keyboard, device } = await open();
    await expect(keyboard.setCustomColors({ 108: '#ffffff' })).rejects.toThrow(/LED index/);
    await expect(keyboard.setCustomColors({ 15: 'red' })).rejects.toThrow(/Invalid colour/);
    expect(device.packets).toHaveLength(0);
  });

  it('refuses settings values outside the vendor ranges', async () => {
    const { keyboard, device } = await open();
    await expect(keyboard.setSleepTime(0)).rejects.toThrow(/Sleep/);
    await expect(keyboard.setResponseTime(4)).rejects.toThrow(/Response/);
    expect(device.packets).toHaveLength(0);
  });

  it('rejects a device with the wrong product or missing vendor collection', async () => {
    const wrongProduct = new FakeHidDevice();
    wrongProduct.productId = 0x1234;
    await expect(
      AjazzKeyboard.open(wrongProduct as unknown as HIDDevice),
    ).rejects.toThrow(/Refusing product/);

    const wrongCollection = new FakeHidDevice();
    wrongCollection.collections = [{ usagePage: 0x01, usage: 0x06, type: 1 }];
    await expect(
      AjazzKeyboard.open(wrongCollection as unknown as HIDDevice),
    ).rejects.toThrow(/configuration collection/);
  });
});

describe('explicit link picker filters', () => {
  it('can restrict the WebHID picker to a single known product', () => {
    expect(AjazzKeyboard.filters(PRODUCT_WIRED)).toEqual([
      { vendorId: VENDOR_ID, productId: PRODUCT_WIRED, usagePage: 0xff02, usage: 0x02 },
    ]);
    expect(AjazzKeyboard.filters()).toHaveLength(2);
  });
});

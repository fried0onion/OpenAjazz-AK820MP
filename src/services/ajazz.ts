// AJAZZ AK820 Max Plus HID transport — safety-first.
//
// Only the subset of the reverse-engineered protocol that has been exercised
// on real AK820 Max Plus hardware (or is a non-destructive vendor settings
// command) is implemented. Every packet must pass an explicit allowlist and
// every argument is range-checked before a report is written.
//
// Deliberately NOT implemented:
//   * 0x08 restore defaults / factory reset        — destructive, not needed
//   * 0x04 key assignment                          — static-only, hardware test pending
//   * 0x00–0x02 macro blocks                       — not hardware-verified
//   * 0x0F keymap batch reset                      — could leave keys unmapped
//   * 0x0A unknown command                         — unknown semantics
//
// docs/PROTOCOL.md records the evidence for every command that remains.

import {
  EFFECTS,
  POWER_STATES,
  PRODUCT_WIRED,
  PRODUCT_WIRELESS,
  VENDOR_ID,
  type LightingState,
  type StatusInfo,
} from '../types/ajazz';
import { hexToRgb, type Rgb } from '../lib/effects';

const MAGIC = [0xaa, 0x55, 0xcc, 0x33];
const REPORT_LENGTH = 64;
const CHUNK = 54;
const LED_SLOTS = 108;
const REPLY_TIMEOUT_MS = 700;

const CMD = {
  SET_LIGHT: 0x07,
  STREAM_BEGIN: 0x09,
  CUSTOM_PREPARE: 0x0b,
  SLEEP_TIME: 0x0c,
  RESPONSE_TIME: 0x0d,
  STATUS: 0x0e,
  FN_SWITCH: 0x10,
  LIVE_CHUNK_BASE: 0xf0,
  CUSTOM_CHUNK_BASE: 0xf6,
} as const;

/**
 * The only command bytes this client may ever write. Anything else throws
 * before a HID report is produced. Keep this list short and evidence-backed.
 */
const SAFE_COMMANDS = new Set<number>([
  CMD.SET_LIGHT,
  CMD.STREAM_BEGIN,
  CMD.CUSTOM_PREPARE,
  CMD.SLEEP_TIME,
  CMD.RESPONSE_TIME,
  CMD.STATUS,
  CMD.FN_SWITCH,
]);

const isFrameOrCustomChunk = (cmd: number) =>
  cmd >= CMD.LIVE_CHUNK_BASE && cmd <= CMD.CUSTOM_CHUNK_BASE + 5;

const EFFECT_MODES = new Set(EFFECTS.map((effect) => effect.mode));

export const SAFE_MODE = {
  products: [PRODUCT_WIRED, PRODUCT_WIRELESS],
  commands: Array.from(SAFE_COMMANDS),
} as const;

export function isAllowedCommand(cmd: number): boolean {
  return SAFE_COMMANDS.has(cmd) || isFrameOrCustomChunk(cmd);
}

/** Build a zero-padded 64-byte report. Throws on out-of-range input. */
export function buildPacket(cmd: number, args: ArrayLike<number> = []): Uint8Array {
  if (!isAllowedCommand(cmd)) {
    throw new Error(
      `Blocked command 0x${cmd.toString(16).padStart(2, '0')}: not in the safe allowlist.`,
    );
  }
  if (args.length > REPORT_LENGTH - 5) {
    throw new Error(`Refusing oversized report for cmd 0x${cmd.toString(16)}.`);
  }
  const buffer = new Uint8Array(REPORT_LENGTH);
  buffer.set(MAGIC, 0);
  buffer[4] = cmd;
  for (let index = 0; index < args.length; index += 1) {
    const value = args[index];
    if (!isByte(value)) {
      throw new Error(`Refusing non-byte argument ${value} for cmd 0x${cmd.toString(16)}.`);
    }
    buffer[5 + index] = value;
  }
  return buffer;
}

/** Parse a status reply (`0x0E`). Returns null if it is not a valid reply. */
export function parseStatus(data: ArrayLike<number>): StatusInfo | null {
  if (data.length < 7) return null;
  if (MAGIC.some((byte, index) => data[index] !== byte) || data[4] !== CMD.STATUS) {
    return null;
  }
  const battery = data[5] <= 100 ? data[5] : null;
  const power = data[6];
  return {
    battery,
    power,
    powerName: POWER_STATES[power] ?? `Unknown power state (${power})`,
    onCharger: power === 1 || power === 3,
    online: power !== 0,
  };
}

export interface TransportOptions {
  /** Diagnostics logger. Raw packets are only logged when this is supplied. */
  log?: (line: string) => void;
  /** Skip WebHID I/O (used by tests and the demo preview). */
  simulated?: boolean;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const isByte = (value: number) => Number.isInteger(value) && value >= 0 && value <= 255;

export function validateLighting(lighting: LightingState): void {
  if (!EFFECT_MODES.has(lighting.mode)) {
    throw new Error(`Refusing unsupported lighting mode ${lighting.mode}.`);
  }
  if (![1, 2, 3, 4, 5].includes(lighting.brightness)) {
    throw new Error('Brightness must be 1–5.');
  }
  if (![1, 2, 3, 4, 5].includes(lighting.speed)) {
    throw new Error('Speed must be 1–5.');
  }
  if (lighting.direction !== 0 && lighting.direction !== 1) {
    throw new Error('Direction must be 0 or 1.');
  }
  if (![0, 1, 2, 3, 4, 5, 6, 7].includes(lighting.colorIndex)) {
    throw new Error('Colour index must be 0–7.');
  }
}

/** Validate and serialise 108 LED slots into the vendor's 324-byte buffer. */
export function ledBuffer(colors: Record<number, string>): Uint8Array {
  const buffer = new Uint8Array(LED_SLOTS * 3);
  for (const [slot, hex] of Object.entries(colors)) {
    const index = Number(slot);
    if (!Number.isInteger(index) || index < 0 || index >= LED_SLOTS) {
      throw new Error(`LED index ${slot} is outside 0–${LED_SLOTS - 1}.`);
    }
    if (!/^#[0-9a-f]{6}$/i.test(hex)) {
      throw new Error(`Invalid colour '${hex}' for LED ${index}.`);
    }
    const rgb = hexToRgb(hex);
    if (rgb.some((channel) => !isByte(channel))) {
      throw new Error(`Colour out of range for LED ${index}.`);
    }
    buffer.set(rgb, index * 3);
  }
  return buffer;
}

export class AjazzKeyboard {
  readonly device: HIDDevice | null;
  private readonly options: TransportOptions;
  private readonly simulated: boolean;
  private readonly log: (line: string) => void;
  private waiters: Array<{ cmd: number; resolve: (data: Uint8Array | null) => void }> = [];
  private queue: Promise<void> = Promise.resolve();
  private readonly onInput = (event: HIDInputReportEvent) => this.handleInput(event);

  constructor(device: HIDDevice | null, options: TransportOptions = {}) {
    this.device = device;
    this.options = options;
    this.simulated = options.simulated ?? false;
    this.log = options.log ?? (() => {});
    if (device) device.addEventListener('inputreport', this.onInput);
  }

  static isSupported(): boolean {
    return typeof navigator !== 'undefined' && 'hid' in navigator;
  }

  /** Both known AK820 Max Plus PIDs, restricted to the vendor collection. */
  static filters(productId?: number): Array<Record<string, number>> {
    const products = productId ? [productId] : SAFE_MODE.products;
    return products.map((id) => ({
      vendorId: VENDOR_ID,
      productId: id,
      usagePage: 0xff02,
      usage: 0x02,
    }));
  }

  static isControl(device: HIDDevice): boolean {
    return device.collections.some(
      (collection) => collection.usagePage === 0xff02 && collection.usage === 0x02,
    );
  }

  private static assertSupportedDevice(device: HIDDevice): void {
    if (device.vendorId !== VENDOR_ID) {
      throw new Error(
        `Refusing device ${device.vendorId.toString(16)}:${device.productId.toString(16)} — not an AJAZZ AK820 Max Plus.`,
      );
    }
    if (!SAFE_MODE.products.includes(device.productId as 0xa036 | 0x8fff)) {
      throw new Error(
        `Refusing product 0x${device.productId.toString(16)} — expected 0xa036 (wired) or 0x8fff (receiver).`,
      );
    }
    if (!AjazzKeyboard.isControl(device)) {
      throw new Error('Refusing device: vendor configuration collection (0xFF02/0x02) is missing.');
    }
  }

  static async request(
    options: TransportOptions & { productId?: number } = {},
  ): Promise<AjazzKeyboard | null> {
    if (!AjazzKeyboard.isSupported()) return null;
    if (
      options.productId !== undefined &&
      !SAFE_MODE.products.includes(options.productId as 0xa036 | 0x8fff)
    ) {
      throw new Error(`Refusing unsupported product 0x${options.productId.toString(16)}.`);
    }
    const devices = await navigator.hid.requestDevice({
      filters: AjazzKeyboard.filters(options.productId),
    });
    const device = devices.find(
      (candidate) =>
        candidate.vendorId === VENDOR_ID &&
        SAFE_MODE.products.includes(candidate.productId as 0xa036 | 0x8fff) &&
        (options.productId === undefined || candidate.productId === options.productId) &&
        AjazzKeyboard.isControl(candidate),
    );
    if (!device) return null;
    return AjazzKeyboard.open(device, options);
  }

  static async reconnect(options: TransportOptions = {}): Promise<AjazzKeyboard | null> {
    if (!AjazzKeyboard.isSupported()) return null;
    const devices = await navigator.hid.getDevices();
    const device = devices.find(
      (candidate) =>
        candidate.vendorId === VENDOR_ID &&
        SAFE_MODE.products.includes(candidate.productId as 0xa036 | 0x8fff) &&
        AjazzKeyboard.isControl(candidate),
    );
    if (!device) return null;
    return AjazzKeyboard.open(device, options);
  }

  static async open(device: HIDDevice, options: TransportOptions = {}): Promise<AjazzKeyboard> {
    AjazzKeyboard.assertSupportedDevice(device);
    if (!device.opened) await device.open();
    return new AjazzKeyboard(device, options);
  }

  async close(): Promise<void> {
    this.waiters.forEach((waiter) => waiter.resolve(null));
    this.waiters = [];
    if (this.device) {
      this.device.removeEventListener('inputreport', this.onInput);
      await this.device.close().catch(() => {});
    }
  }

  private handleInput(event: HIDInputReportEvent): void {
    const data = new Uint8Array(
      event.data.buffer,
      event.data.byteOffset,
      event.data.byteLength,
    );
    if (data.length < 7) return;
    if (MAGIC.some((byte, index) => data[index] !== byte)) return;
    const index = this.waiters.findIndex((waiter) => waiter.cmd === data[4]);
    if (index >= 0) {
      this.waiters.splice(index, 1)[0].resolve(data);
    }
  }

  private report(cmd: number, args: ArrayLike<number> = []): Uint8Array {
    return buildPacket(cmd, args);
  }

  private locked<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.queue.then(fn, fn);
    this.queue = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  private async write(buffer: Uint8Array): Promise<void> {
    if (!isAllowedCommand(buffer[4])) {
      throw new Error(
        `Blocked command 0x${buffer[4].toString(16).padStart(2, '0')}: not in the safe allowlist.`,
      );
    }
    // Frames are streamed at ~20 fps; don't flood the diagnostic log with them.
    if (this.options.log && !isFrameOrCustomChunk(buffer[4])) {
      let end = buffer.length;
      while (end > 5 && buffer[end - 1] === 0) end -= 1;
      this.log(
        `TX ${Array.from(buffer.slice(0, end), (byte) => byte.toString(16).padStart(2, '0')).join(' ')}`,
      );
    }
    if (this.simulated || !this.device) return;
    await this.device.sendReport(0, buffer);
  }

  private send(
    cmd: number,
    args: ArrayLike<number> = [],
    options: { reply?: boolean; timeout?: number } = {},
  ): Promise<Uint8Array | null> {
    if (!isAllowedCommand(cmd)) {
      return Promise.reject(
        new Error(`Blocked command 0x${cmd.toString(16).padStart(2, '0')}: not in the safe allowlist.`),
      );
    }
    return this.locked(async () => {
      const buffer = this.report(cmd, args);
      if (!options.reply) {
        await this.write(buffer);
        return null;
      }

      const waiting = new Promise<Uint8Array | null>((resolve) => {
        const waiter = { cmd, resolve };
        this.waiters.push(waiter);
        setTimeout(() => {
          const index = this.waiters.indexOf(waiter);
          if (index >= 0) {
            this.waiters.splice(index, 1);
            this.log(`RX timeout for cmd 0x${cmd.toString(16).padStart(2, '0')}`);
            resolve(null);
          }
        }, options.timeout ?? REPLY_TIMEOUT_MS);
      });

      await this.write(buffer);
      if (this.simulated) return Uint8Array.from([...MAGIC, CMD.STATUS, 87, 2]);
      return waiting;
    });
  }

  // -- verified operations --------------------------------------------------

  async status(): Promise<StatusInfo | null> {
    const reply = await this.send(CMD.STATUS, [], { reply: true });
    return reply ? parseStatus(reply) : null;
  }

  /** Hardware-verified lighting write (all 16 firmware effects + custom mode). */
  async applyLighting(lighting: LightingState): Promise<void> {
    validateLighting(lighting);
    await this.send(CMD.SET_LIGHT, [
      lighting.mode - 1,
      lighting.brightness - 1,
      lighting.speed - 1,
      lighting.direction,
      lighting.colorIndex,
    ]);
    await sleep(10);
  }

  /** Verified custom per-key sequence: mode 24 → 0x0B → 0xF6…0xFB. */
  async setCustomColors(colors: Record<number, string>, brightness = 5): Promise<void> {
    if (![1, 2, 3, 4, 5].includes(brightness)) throw new Error('Brightness must be 1–5.');
    const buffer = ledBuffer(colors);
    // Match the vendor/hardware-tested sequence: mode 24, speed level 4,
    // direction 0, rainbow index 7.
    await this.applyLighting({
      mode: 24,
      brightness,
      speed: 4,
      direction: 0,
      colorIndex: 7,
    });
    await this.send(CMD.CUSTOM_PREPARE);
    await sleep(10);
    for (let index = 0; index < 6; index += 1) {
      await this.send(CMD.CUSTOM_CHUNK_BASE + index, Array.from(buffer.slice(index * CHUNK, (index + 1) * CHUNK)));
      await sleep(3);
    }
  }

  /** All-black custom map; there is no dedicated "off" command. */
  lightsOff(): Promise<void> {
    return this.setCustomColors({}, 1);
  }

  /** Verified host-driven stream (modes 22 music / 23 screen). */
  async enterLiveMode(mode = 22): Promise<void> {
    if (mode !== 22 && mode !== 23) {
      throw new Error('Live mode must be 22 (music) or 23 (screen).');
    }
    await this.applyLighting({
      mode,
      brightness: 5,
      speed: 3,
      direction: 0,
      colorIndex: 7,
    });
    await this.send(CMD.STREAM_BEGIN);
    await sleep(50);
  }

  /** Verified 6-chunk live frame (not stored on the keyboard). */
  sendFrame(colors: Record<number, string>): Promise<void> {
    const buffer = ledBuffer(colors);
    return this.locked(async () => {
      for (let index = 0; index < 6; index += 1) {
        await this.write(
          this.report(
            CMD.LIVE_CHUNK_BASE + index,
            Array.from(buffer.slice(index * CHUNK, (index + 1) * CHUNK)),
          ),
        );
      }
    });
  }

  /** Vendor settings commands. Non-destructive; effect is not independently
   *  verified, so the UI labels them as "sent". */
  async setSleepTime(option: number): Promise<void> {
    // Vendor combo box data is 1..4 (5 / 15 / 30 min / never).
    if (![1, 2, 3, 4].includes(option)) throw new Error('Sleep option must be 1–4.');
    await this.send(CMD.SLEEP_TIME, [option]);
  }

  async setResponseTime(gear: number): Promise<void> {
    // Vendor combo box data is 1..3.
    if (![1, 2, 3].includes(gear)) throw new Error('Response gear must be 1–3.');
    await this.send(CMD.RESPONSE_TIME, [gear]);
  }

  async setFnSwitch(on: boolean): Promise<void> {
    await this.send(CMD.FN_SWITCH, [on ? 1 : 0]);
  }
}

/** Frame helper used by the demo/simulated preview. */
export function frameBuffer(colors: Record<number, Rgb>): Uint8Array {
  const buffer = new Uint8Array(LED_SLOTS * 3);
  for (const [slot, rgb] of Object.entries(colors)) {
    const index = Number(slot);
    if (!Number.isInteger(index) || index < 0 || index >= LED_SLOTS) continue;
    buffer.set(rgb.map((channel) => Math.max(0, Math.min(255, Math.round(channel)))), index * 3);
  }
  return buffer;
}

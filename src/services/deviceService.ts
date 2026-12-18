// High-level device state for the AK820 Max Plus.
//
// This is the only place UI code talks to hardware. It exposes verified
// lighting/per-key/live-frame/status operations plus the vendor's
// non-destructive settings commands. Key remap and macro writes are absent on
// purpose — see docs/PROTOCOL.md.

import {
  DEFAULT_LIGHTING,
  DEFAULT_SETTINGS,
  EFFECTS,
  LINK_FOR_PRODUCT,
  PRODUCT_WIRED,
  PRODUCT_WIRELESS,
  STORAGE_KEY,
  VENDOR_ID,
  defaultState,
  powerForLink,
  type Colorway,
  type LightingState,
  type LinkKind,
  type PersistedState,
  type SettingsState,
} from '../types/ajazz';
import { AjazzKeyboard } from './ajazz';
import { debugLog } from '../debug/debugLog';
import { liveFrame, type LiveStyle } from '../lib/live';

const MAX_LOG_LINES = 800;
const STATUS_INTERVAL_MS = 5000;
const FRAME_INTERVAL_MS = 50;
const VALID_MODES = new Set(EFFECTS.map((effect) => effect.mode));
const isLightingValid = (lighting: LightingState) =>
  VALID_MODES.has(lighting.mode) &&
  [1, 2, 3, 4, 5].includes(lighting.brightness) &&
  [1, 2, 3, 4, 5].includes(lighting.speed) &&
  (lighting.direction === 0 || lighting.direction === 1) &&
  [0, 1, 2, 3, 4, 5, 6, 7].includes(lighting.colorIndex);
const isSettingsValid = (settings: SettingsState) =>
  [1, 2, 3, 4].includes(settings.sleep) &&
  [1, 2, 3].includes(settings.response) &&
  typeof settings.fnSwitch === 'boolean';

export interface DeviceState {
  isConnected: boolean;
  isConnecting: boolean;
  deviceName: string;
  detectedModel: string;
  vendorId: string;
  productId: string;
  linkKind: LinkKind | null;
  battery: number | null;
  power: number;
  powerName: string;
  onCharger: boolean;
  online: boolean;
  lighting: LightingState;
  lightsOff: boolean;
  colors: Record<number, string>;
  settings: SettingsState;
  colorway: Colorway;
  activeLive: LiveStyle | null;
  logs: string[];
}

type Listener = (state: DeviceState) => void;

const hex = (value: number) => `0x${value.toString(16).toUpperCase().padStart(4, '0')}`;

function loadPersisted(): PersistedState {
  const fallback = defaultState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    const lightingCandidate = { ...DEFAULT_LIGHTING, ...(parsed.lighting ?? {}) };
    const settingsCandidate = { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) };
    const lighting = isLightingValid(lightingCandidate) ? lightingCandidate : { ...DEFAULT_LIGHTING };
    const settings = isSettingsValid(settingsCandidate) ? settingsCandidate : { ...DEFAULT_SETTINGS };
    const colors =
      parsed.colors && typeof parsed.colors === 'object'
        ? Object.fromEntries(
            Object.entries(parsed.colors).filter(
              ([key, value]) =>
                Number.isInteger(Number(key)) && typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value),
            ),
          )
        : {};
    return {
      version: 1,
      lighting,
      lightsOff: Boolean(parsed.lightsOff),
      colors,
      settings,
      colorway: parsed.colorway === 'retro' ? 'retro' : 'graphite',
    };
  } catch {
    return fallback;
  }
}

function persist(state: DeviceState): void {
  try {
    const snapshot: PersistedState = {
      version: 1,
      lighting: state.lighting,
      lightsOff: state.lightsOff,
      colors: state.colors,
      settings: state.settings,
      colorway: state.colorway,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    /* storage can be blocked; the session still works */
  }
}

class DeviceService {
  private keyboard: AjazzKeyboard | null = null;
  private listeners: Listener[] = [];
  private statusTimer: number | null = null;
  private liveTimer: number | null = null;
  private liveStarted = 0;
  private liveInFlight = false;
  private liveGeneration = 0;
  private liveStyle: LiveStyle | null = null;
  private bands: (() => number[]) | null = null;
  private readonly persisted = loadPersisted();

  private state: DeviceState = {
    isConnected: false,
    isConnecting: false,
    deviceName: 'AJAZZ AK820 Max Plus',
    detectedModel: 'AK820 Max Plus',
    vendorId: hex(VENDOR_ID),
    productId: '—',
    linkKind: null,
    battery: null,
    power: 0,
    powerName: 'Not connected',
    onCharger: false,
    online: false,
    lighting: this.persisted.lighting,
    lightsOff: this.persisted.lightsOff,
    colors: this.persisted.colors,
    settings: this.persisted.settings,
    colorway: this.persisted.colorway,
    activeLive: null,
    logs: ['[Init] OpenAjazz AK820 Max Plus configurator ready.'],
  };

  getState(): DeviceState {
    return this.state;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.push(listener);
    listener(this.state);
    return () => {
      this.listeners = this.listeners.filter((item) => item !== listener);
    };
  }

  isSupported(): boolean {
    return AjazzKeyboard.isSupported();
  }

  private emit(patch: Partial<DeviceState>): void {
    this.state = { ...this.state, ...patch };
    persist(this.state);
    this.listeners.forEach((listener) => listener(this.state));
  }

  log(line: string): void {
    const stamp = new Date().toLocaleTimeString('en-GB', { hour12: false });
    const logs = [...this.state.logs, `[${stamp}] ${line}`];
    if (logs.length > MAX_LOG_LINES) logs.splice(0, logs.length - MAX_LOG_LINES);
    this.state = { ...this.state, logs };
    this.listeners.forEach((listener) => listener(this.state));
  }

  clearLogs(): void {
    this.emit({ logs: [] });
  }

  async connect(mode?: 'wired' | 'wireless'): Promise<boolean> {
    if (!this.isSupported()) {
      this.log('[Connect] WebHID is not available in this browser.');
      return false;
    }
    if (this.state.isConnecting || this.keyboard) return true;
    if (mode === 'wireless' && !this.isSupported()) return false;
    const productId =
      mode === 'wired' ? PRODUCT_WIRED : mode === 'wireless' ? PRODUCT_WIRELESS : undefined;
    this.emit({ isConnecting: true });
    try {
      const keyboard = await AjazzKeyboard.request({
        productId,
        log: (line) => {
          this.log(line);
          debugLog('hid', line);
        },
      });
      if (!keyboard) {
        this.emit({ isConnecting: false });
        this.log('[Connect] No AK820 Max Plus control interface selected.');
        return false;
      }
      await this.attach(keyboard);
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.emit({ isConnecting: false });
      this.log(`[Connect] ${message}`);
      debugLog('session', 'connect-failed', { message });
      return false;
    }
  }

  /** Silent reconnect to a device the user already granted. */
  async tryReconnect(): Promise<boolean> {
    if (!this.isSupported() || this.keyboard) return false;
    try {
      const keyboard = await AjazzKeyboard.reconnect({
        log: (line) => {
          this.log(line);
          debugLog('hid', line);
        },
      });
      if (!keyboard) return false;
      await this.attach(keyboard);
      this.log('[Connect] Reconnected to a previously authorised keyboard.');
      return true;
    } catch (error) {
      debugLog('session', 'reconnect-failed', {
        message: error instanceof Error ? error.message : String(error),
      });
      return false;
    }
  }

  private async attach(keyboard: AjazzKeyboard): Promise<void> {
    this.keyboard = keyboard;
    const device = keyboard.device;
    const productId = device?.productId ?? PRODUCT_WIRED;
    const linkKind = LINK_FOR_PRODUCT[productId] ?? 'wired';
    this.emit({
      isConnected: true,
      isConnecting: false,
      deviceName: device?.productName || 'AJAZZ AK820 Max Plus',
      productId: hex(productId),
      linkKind,
      battery: null,
      power: 0,
      powerName: 'Reading…',
      onCharger: false,
      online: true,
    });
    this.log(
      `[Connect] ${linkKind === 'wireless' ? '2.4 GHz receiver' : 'Wired USB'} · VID ${hex(VENDOR_ID)} · PID ${hex(productId)}`,
    );
    await this.refreshStatus();
    this.startStatusPolling();
  }

  async disconnect(): Promise<void> {
    await this.stopLive();
    this.stopStatusPolling();
    const keyboard = this.keyboard;
    this.keyboard = null;
    if (keyboard) await keyboard.close().catch(() => {});
    this.emit({
      isConnected: false,
      isConnecting: false,
      productId: '—',
      linkKind: null,
      battery: null,
      power: 0,
      powerName: 'Not connected',
      onCharger: false,
      online: false,
    });
    this.log('[Connect] Disconnected.');
  }

  private startStatusPolling(): void {
    this.stopStatusPolling();
    this.statusTimer = window.setInterval(() => {
      void this.refreshStatus();
    }, STATUS_INTERVAL_MS);
  }

  private stopStatusPolling(): void {
    if (this.statusTimer !== null) {
      window.clearInterval(this.statusTimer);
      this.statusTimer = null;
    }
  }

  async refreshStatus(): Promise<void> {
    if (!this.keyboard) return;
    try {
      const status = await this.keyboard.status();
      if (!status) {
        this.log('[Status] No reply from the keyboard (asleep or switched off?).');
        this.emit({ powerName: 'No reply', online: false });
        return;
      }
      const power = powerForLink(status, this.state.linkKind);
      this.emit({
        battery: status.battery,
        power: status.power,
        powerName: power.powerName,
        onCharger: power.onCharger,
        online: status.online,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.log(`[Status] ${message}`);
      if (/not open|disconnected|device/i.test(message)) {
        this.log('[Status] The keyboard appears to be gone; disconnecting.');
        await this.disconnect();
      }
    }
  }

  // -- lighting -------------------------------------------------------------

  async applyLighting(lighting: LightingState, options: { silent?: boolean } = {}): Promise<boolean> {
    await this.stopLive();
    this.emit({ lighting, lightsOff: false });
    if (!this.keyboard) {
      if (!options.silent) this.log('[Lighting] Saved locally; connect to send it to the keyboard.');
      return false;
    }
    try {
      await this.keyboard.applyLighting(lighting);
      if (!options.silent) this.log(`[Lighting] Mode ${lighting.mode} applied.`);
      debugLog('rgb', 'apply-lighting', lighting);
      return true;
    } catch (error) {
      this.log(`[Lighting] ${error instanceof Error ? error.message : String(error)}`);
      return false;
    }
  }

  async patchLighting(patch: Partial<LightingState>): Promise<boolean> {
    return this.applyLighting({ ...this.state.lighting, ...patch });
  }

  async lightsOff(): Promise<boolean> {
    await this.stopLive();
    this.emit({ lightsOff: true });
    if (!this.keyboard) {
      this.log('[Lighting] Saved off state locally; connect to send it.');
      return false;
    }
    try {
      await this.keyboard.lightsOff();
      this.log('[Lighting] All LEDs off.');
      return true;
    } catch (error) {
      this.log(`[Lighting] ${error instanceof Error ? error.message : String(error)}`);
      return false;
    }
  }

  async lightsOn(): Promise<boolean> {
    if (!this.state.lightsOff) return this.applyLighting(this.state.lighting, { silent: true });
    this.emit({ lightsOff: false });
    if (!this.keyboard) {
      this.log('[Lighting] Saved on state locally; connect to restore it.');
      return false;
    }
    try {
      if (this.state.lighting.mode === 24 && Object.keys(this.state.colors).length > 0) {
        await this.keyboard.setCustomColors(this.state.colors, this.state.lighting.brightness);
      } else {
        await this.keyboard.applyLighting(this.state.lighting);
      }
      this.log('[Lighting] Lighting restored.');
      return true;
    } catch (error) {
      this.log(`[Lighting] ${error instanceof Error ? error.message : String(error)}`);
      return false;
    }
  }

  async sendPerKey(colors: Record<number, string>, brightness = this.state.lighting.brightness): Promise<boolean> {
    await this.stopLive();
    this.emit({
      colors,
      lightsOff: false,
      lighting: { ...this.state.lighting, mode: 24, brightness },
    });
    if (!this.keyboard) {
      this.log('[Per-key] Saved locally; connect to send the map.');
      return false;
    }
    try {
      await this.keyboard.setCustomColors(colors, brightness);
      this.log(`[Per-key] ${Object.keys(colors).length} LED slots written.`);
      debugLog('rgb', 'per-key-upload', { count: Object.keys(colors).length, brightness });
      return true;
    } catch (error) {
      this.log(`[Per-key] ${error instanceof Error ? error.message : String(error)}`);
      return false;
    }
  }

  // -- host-driven live frames ---------------------------------------------

  async startLive(style: LiveStyle, bands?: () => number[]): Promise<boolean> {
    if (!this.keyboard) {
      this.log('[Live] Connect the keyboard to stream frames.');
      return false;
    }
    await this.stopLive();
    try {
      await this.keyboard.enterLiveMode(22);
      this.liveStyle = style;
      this.liveStarted = performance.now();
      this.bands = bands ?? null;
      const generation = ++this.liveGeneration;
      this.emit({ activeLive: style });
      this.log(`[Live] Streaming ${style} frames at ~${Math.round(1000 / FRAME_INTERVAL_MS)} fps.`);
      void this.frameLoop(generation);
      return true;
    } catch (error) {
      this.log(`[Live] ${error instanceof Error ? error.message : String(error)}`);
      this.liveStyle = null;
      this.emit({ activeLive: null });
      return false;
    }
  }

  async stopLive(): Promise<void> {
    this.liveGeneration += 1;
    if (this.liveTimer !== null) {
      window.clearTimeout(this.liveTimer);
      this.liveTimer = null;
    }
    const wasLive = this.liveStyle !== null || this.state.activeLive !== null;
    this.liveStyle = null;
    this.bands = null;
    if (this.state.activeLive !== null) this.emit({ activeLive: null });
    if (!wasLive || !this.keyboard) return;
    try {
      if (this.state.lightsOff) {
        await this.keyboard.lightsOff();
      } else if (this.state.lighting.mode === 24 && Object.keys(this.state.colors).length > 0) {
        await this.keyboard.setCustomColors(this.state.colors, this.state.lighting.brightness);
      } else {
        await this.keyboard.applyLighting(this.state.lighting);
      }
      this.log('[Live] Stream stopped; stored lighting restored.');
    } catch (error) {
      this.log(`[Live] Stop failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  private async frameLoop(generation: number): Promise<void> {
    if (!this.liveStyle || !this.keyboard || generation !== this.liveGeneration) return;
    if (this.liveInFlight) {
      this.liveTimer = window.setTimeout(() => void this.frameLoop(generation), FRAME_INTERVAL_MS);
      return;
    }
    this.liveInFlight = true;
    try {
      const t = (performance.now() - this.liveStarted) / 1000;
      const bands = this.bands?.() ?? [];
      const frame = liveFrame(this.liveStyle, t, bands);
      const hexFrame = Object.fromEntries(
        Object.entries(frame).map(([led, rgb]) => [
          led,
          `#${rgb.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`,
        ]),
      );
      await this.keyboard.sendFrame(hexFrame);
    } catch (error) {
      if (generation === this.liveGeneration) {
        this.log(`[Live] ${error instanceof Error ? error.message : String(error)}`);
        this.liveStyle = null;
        this.emit({ activeLive: null });
      }
      this.liveInFlight = false;
      return;
    }
    this.liveInFlight = false;
    if (this.liveStyle && generation === this.liveGeneration) {
      this.liveTimer = window.setTimeout(() => void this.frameLoop(generation), FRAME_INTERVAL_MS);
    }
  }

  // -- settings -------------------------------------------------------------

  async setSleep(option: number): Promise<boolean> {
    this.emit({ settings: { ...this.state.settings, sleep: option } });
    if (!this.keyboard) {
      this.log('[Settings] Sleep time saved locally; connect to send it.');
      return false;
    }
    try {
      await this.keyboard.setSleepTime(option);
      this.log(`[Settings] Sleep option ${option} sent.`);
      return true;
    } catch (error) {
      this.log(`[Settings] ${error instanceof Error ? error.message : String(error)}`);
      return false;
    }
  }

  async setResponse(gear: number): Promise<boolean> {
    this.emit({ settings: { ...this.state.settings, response: gear } });
    if (!this.keyboard) {
      this.log('[Settings] Response gear saved locally; connect to send it.');
      return false;
    }
    try {
      await this.keyboard.setResponseTime(gear);
      this.log(`[Settings] Response gear ${gear} sent.`);
      return true;
    } catch (error) {
      this.log(`[Settings] ${error instanceof Error ? error.message : String(error)}`);
      return false;
    }
  }

  setColorway(colorway: Colorway): void {
    this.emit({ colorway });
  }

  /** Reset only the locally remembered profile. Nothing is written to hardware. */
  resetLocalConfig(): void {
    const fresh = defaultState();
    this.emit({
      lighting: fresh.lighting,
      lightsOff: fresh.lightsOff,
      colors: fresh.colors,
      settings: fresh.settings,
      colorway: fresh.colorway,
    });
    this.log('[Backup] Local profile reset. The keyboard was not touched.');
  }

  async setFnSwitch(on: boolean): Promise<boolean> {
    this.emit({ settings: { ...this.state.settings, fnSwitch: on } });
    if (!this.keyboard) {
      this.log('[Settings] Fn switch saved locally; connect to send it.');
      return false;
    }
    try {
      await this.keyboard.setFnSwitch(on);
      this.log(`[Settings] Fn switch ${on ? 'on' : 'off'} sent.`);
      return true;
    } catch (error) {
      this.log(`[Settings] ${error instanceof Error ? error.message : String(error)}`);
      return false;
    }
  }

  async applySavedProfile(): Promise<void> {
    if (!this.keyboard) {
      this.log('[Profile] Connect the keyboard first.');
      return;
    }
    if (this.state.lightsOff) {
      await this.lightsOff();
    } else if (this.state.lighting.mode === 24 && Object.keys(this.state.colors).length > 0) {
      await this.sendPerKey(this.state.colors, this.state.lighting.brightness);
    } else {
      await this.applyLighting(this.state.lighting);
    }
    await this.setSleep(this.state.settings.sleep);
    await this.setResponse(this.state.settings.response);
    await this.setFnSwitch(this.state.settings.fnSwitch);
    this.log('[Profile] Saved lighting, per-key map and settings sent.');
  }

  // -- backup ---------------------------------------------------------------

  exportConfig(): string {
    const payload = {
      app: 'OpenAjazz AK820 Max Plus',
      format: 1,
      exportedAt: new Date().toISOString(),
      device: {
        vendorId: hex(VENDOR_ID),
        productId: this.state.productId,
        linkKind: this.state.linkKind,
      },
      config: {
        version: 1,
        lighting: this.state.lighting,
        lightsOff: this.state.lightsOff,
        colors: this.state.colors,
        settings: this.state.settings,
        colorway: this.state.colorway,
      } satisfies PersistedState,
    };
    return JSON.stringify(payload, null, 2);
  }

  importConfig(raw: string): { ok: boolean; message: string } {
    try {
      const parsed = JSON.parse(raw) as { config?: Partial<PersistedState> };
      const config = parsed.config;
      if (!config) return { ok: false, message: 'No config object found in this file.' };
      const lighting = { ...this.state.lighting, ...(config.lighting ?? {}) };
      if (!isLightingValid(lighting)) {
        return { ok: false, message: 'Lighting values in this file are out of range or not enabled for this keyboard.' };
      }
      const settings = { ...this.state.settings, ...(config.settings ?? {}) };
      if (!isSettingsValid(settings)) {
        return { ok: false, message: 'Settings values in this file are out of range.' };
      }
      const colors =
        config.colors && typeof config.colors === 'object'
          ? Object.fromEntries(
              Object.entries(config.colors).filter(
                ([key, value]) =>
                  Number.isInteger(Number(key)) &&
                  Number(key) >= 0 &&
                  Number(key) < 108 &&
                  typeof value === 'string' &&
                  /^#[0-9a-f]{6}$/i.test(value),
              ),
            )
          : {};
      this.emit({
        lighting,
        settings,
        colors,
        lightsOff: Boolean(config.lightsOff),
        colorway: config.colorway === 'retro' ? 'retro' : this.state.colorway,
      });
      this.log('[Backup] Configuration imported. Use “Apply saved profile” to send it.');
      return { ok: true, message: 'Configuration loaded. Nothing was sent to the keyboard yet.' };
    } catch (error) {
      return {
        ok: false,
        message: `Could not parse the file: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  }
}

export const device = new DeviceService();

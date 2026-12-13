/**
 * AJAZZ AK820 Max Plus — device model, key tables and persisted state.
 *
 * Key, LED and lighting tables are recovered from the vendor driver package
 * (layout `kb-k600t.xml`, XYUI.dll key-function data) and are documented in
 * docs/PROTOCOL.md. Key geometry is the vendor 75% layout (82 physical keys).
 */

export const VENDOR_ID = 0x1a2c;
export const PRODUCT_WIRED = 0xa036;
export const PRODUCT_WIRELESS = 0x8fff;

export type LinkKind = 'wired' | 'wireless';

export const LINK_FOR_PRODUCT: Record<number, LinkKind> = {
  [PRODUCT_WIRED]: 'wired',
  [PRODUCT_WIRELESS]: 'wireless',
};

export const linkLabel = (link: LinkKind | null): string =>
  link === 'wireless' ? '2.4 GHz receiver' : link === 'wired' ? 'Wired USB' : 'Disconnected';

export interface KeyDefinition {
  /** HID keyboard-page usage; Fn is the vendor code 0xAF. */
  code: number;
  label: string;
  /** LED / matrix slot used by per-key colour and live frames (0…107). */
  led: number;
  row: number;
  col: number;
  /** Vendor rectangle (x, y, w, h) in the layout file's pixel grid. */
  rect: [number, number, number, number];
  category: 'standard' | 'modifier' | 'function' | 'navigation' | 'fn';
}

const categoryFor = (code: number, label: string): KeyDefinition['category'] => {
  if (code === 0xaf) return 'fn';
  if (code >= 0xe0 && code <= 0xe7) return 'modifier';
  if (/^F\d+$/.test(label)) return 'function';
  if (['Del', 'Home', 'End', 'PgUp', 'PgDn', '↑', '↓', '←', '→'].includes(label)) {
    return 'navigation';
  }
  return 'standard';
};

const rawKeys: Array<[number, string, number, number, number, number, number, number, number]> = [
  [41, 'Esc', 15, 0, 0, 30, 40, 33, 33],
  [58, 'F1', 14, 0, 1, 71, 40, 33, 33],
  [59, 'F2', 13, 0, 2, 104, 40, 33, 33],
  [60, 'F3', 12, 0, 3, 137, 40, 33, 33],
  [61, 'F4', 11, 0, 4, 170, 40, 33, 33],
  [62, 'F5', 10, 0, 5, 212, 40, 33, 33],
  [63, 'F6', 9, 0, 6, 244, 40, 33, 33],
  [64, 'F7', 8, 0, 7, 278, 40, 33, 33],
  [65, 'F8', 7, 0, 8, 310, 40, 33, 33],
  [66, 'F9', 6, 0, 9, 352, 40, 33, 33],
  [67, 'F10', 5, 0, 10, 385, 40, 33, 33],
  [68, 'F11', 4, 0, 11, 418, 40, 33, 33],
  [69, 'F12', 3, 0, 12, 451, 40, 33, 33],
  [76, 'Delete', 43, 0, 13, 533, 40, 33, 33],
  [53, '`', 16, 1, 0, 30, 81, 33, 33],
  [30, '1', 17, 1, 1, 63, 81, 33, 33],
  [31, '2', 18, 1, 2, 96, 81, 33, 33],
  [32, '3', 19, 1, 3, 129, 81, 33, 33],
  [33, '4', 20, 1, 4, 162, 81, 33, 33],
  [34, '5', 21, 1, 5, 195, 81, 33, 33],
  [35, '6', 22, 1, 6, 228, 81, 33, 33],
  [36, '7', 23, 1, 7, 261, 81, 33, 33],
  [37, '8', 24, 1, 8, 294, 81, 33, 33],
  [38, '9', 25, 1, 9, 327, 81, 33, 33],
  [39, '0', 26, 1, 10, 360, 81, 33, 33],
  [45, '-', 27, 1, 11, 393, 81, 33, 33],
  [46, '=', 28, 1, 12, 426, 81, 33, 33],
  [42, 'Backspace', 29, 1, 13, 459, 81, 66, 33],
  [74, 'Home', 31, 1, 14, 533, 81, 33, 33],
  [43, 'Tab', 57, 2, 0, 30, 114, 50, 33],
  [20, 'Q', 56, 2, 1, 80, 114, 33, 33],
  [26, 'W', 55, 2, 2, 112, 114, 33, 33],
  [8, 'E', 54, 2, 3, 146, 114, 33, 33],
  [21, 'R', 53, 2, 4, 178, 114, 33, 33],
  [23, 'T', 52, 2, 5, 212, 114, 33, 33],
  [28, 'Y', 51, 2, 6, 244, 114, 33, 33],
  [24, 'U', 50, 2, 7, 278, 114, 33, 33],
  [12, 'I', 49, 2, 8, 310, 114, 33, 33],
  [18, 'O', 48, 2, 9, 344, 114, 33, 33],
  [19, 'P', 47, 2, 10, 376, 114, 33, 33],
  [47, '[', 46, 2, 11, 410, 114, 33, 33],
  [48, ']', 45, 2, 12, 442, 114, 33, 33],
  [49, '\\', 44, 2, 13, 476, 114, 50, 33],
  [75, 'PgUp', 32, 2, 14, 533, 114, 33, 33],
  [57, 'Caps Lock', 58, 3, 0, 30, 147, 58, 33],
  [4, 'A', 59, 3, 1, 88, 147, 33, 33],
  [22, 'S', 60, 3, 2, 121, 147, 33, 33],
  [7, 'D', 61, 3, 3, 154, 147, 33, 33],
  [9, 'F', 62, 3, 4, 187, 147, 33, 33],
  [10, 'G', 63, 3, 5, 220, 147, 33, 33],
  [11, 'H', 64, 3, 6, 253, 147, 33, 33],
  [13, 'J', 65, 3, 7, 286, 147, 33, 33],
  [14, 'K', 66, 3, 8, 319, 147, 33, 33],
  [15, 'L', 67, 3, 9, 352, 147, 33, 33],
  [51, ';', 68, 3, 10, 385, 147, 33, 33],
  [52, "'", 69, 3, 11, 418, 147, 33, 33],
  [40, 'Enter', 70, 3, 12, 451, 147, 74, 33],
  [78, 'PgDn', 41, 3, 13, 533, 147, 33, 33],
  [225, 'Shift', 90, 4, 0, 30, 180, 74, 33],
  [29, 'Z', 89, 4, 1, 104, 180, 33, 33],
  [27, 'X', 88, 4, 2, 137, 180, 33, 33],
  [6, 'C', 87, 4, 3, 170, 180, 33, 33],
  [25, 'V', 86, 4, 4, 203, 180, 33, 33],
  [5, 'B', 85, 4, 5, 236, 180, 33, 33],
  [17, 'N', 84, 4, 6, 269, 180, 33, 33],
  [16, 'M', 83, 4, 7, 302, 180, 33, 33],
  [54, ',', 82, 4, 8, 335, 180, 33, 33],
  [55, '.', 81, 4, 9, 368, 180, 33, 33],
  [56, '/', 80, 4, 10, 401, 180, 33, 33],
  [229, 'Shift', 79, 4, 11, 434, 180, 58, 33],
  [82, '↑', 78, 4, 12, 500, 188, 33, 33],
  [77, 'End', 42, 4, 13, 533, 180, 33, 33],
  [224, 'Ctrl', 91, 5, 0, 30, 213, 41, 33],
  [227, 'Win', 92, 5, 1, 71, 213, 41, 33],
  [226, 'Alt', 93, 5, 2, 112, 213, 41, 33],
  [44, 'Space', 94, 5, 3, 154, 213, 206, 33],
  [230, 'Alt', 95, 5, 4, 360, 213, 33, 33],
  [175, 'Fn', 97, 5, 5, 393, 213, 33, 33],
  [228, 'Ctrl', 98, 5, 6, 426, 213, 33, 33],
  [80, '←', 99, 5, 7, 467, 222, 33, 33],
  [81, '↓', 100, 5, 8, 500, 222, 33, 33],
  [79, '→', 101, 5, 9, 533, 222, 33, 33],
];

export const KEYS: KeyDefinition[] = rawKeys.map(
  ([code, label, led, row, col, x, y, w, h]) => ({
    code,
    label,
    led,
    row,
    col,
    rect: [x, y, w, h],
    category: categoryFor(code, label),
  }),
);

export const KEY_BY_LED: Record<number, KeyDefinition> = Object.fromEntries(
  KEYS.map((key) => [key.led, key]),
);

export const KEY_BY_CODE: Record<number, KeyDefinition> = Object.fromEntries(
  KEYS.map((key) => [key.code, key]),
);

/** Vendor code for the physical Fn key. */
export const FN_CODE = 0xaf;
/** Number of addressable LED slots in the vendor LED map. */
export const LED_SLOTS = 108;

/** Decorative rotary knob (no addressable LED) drawn to the right of Del. */
export const KNOB_RECT = { x: 576, y: 40, w: 33, h: 33 };

export type Colorway = 'graphite' | 'retro';

export const COLORWAYS: Array<{ id: Colorway; label: string; hint: string }> = [
  { id: 'graphite', label: 'Graphite / Yellow', hint: 'Black case, grey keycaps, yellow accents' },
  { id: 'retro', label: 'Retro / Orange', hint: 'Beige case, two-tone keycaps, orange accents' },
];

// ---------------------------------------------------------------------------
// HID usages and media codes
// ---------------------------------------------------------------------------

export type UsageCategory =
  | 'Standard'
  | 'Modifiers'
  | 'Function'
  | 'Navigation'
  | 'Media'
  | 'Special';

const usage = (code: number, label: string, category: UsageCategory) => ({
  code,
  label,
  category,
});

const letter = (letterName: string, code: number) =>
  usage(code, letterName.toUpperCase(), 'Standard');

export const HID_USAGES = [
  usage(0x00, 'Disabled / None', 'Special'),
  ...'abcdefghijklmnopqrstuvwxyz'
    .split('')
    .map((name, index) => letter(name, 0x04 + index)),
  usage(0x1e, '1 !', 'Standard'),
  usage(0x1f, '2 @', 'Standard'),
  usage(0x20, '3 #', 'Standard'),
  usage(0x21, '4 $', 'Standard'),
  usage(0x22, '5 %', 'Standard'),
  usage(0x23, '6 ^', 'Standard'),
  usage(0x24, '7 &', 'Standard'),
  usage(0x25, '8 *', 'Standard'),
  usage(0x26, '9 (', 'Standard'),
  usage(0x27, '0 )', 'Standard'),
  usage(0x28, 'Enter', 'Standard'),
  usage(0x29, 'Escape', 'Standard'),
  usage(0x2a, 'Backspace', 'Standard'),
  usage(0x2b, 'Tab', 'Standard'),
  usage(0x2c, 'Space', 'Standard'),
  usage(0x2d, '- _', 'Standard'),
  usage(0x2e, '= +', 'Standard'),
  usage(0x2f, '[ {', 'Standard'),
  usage(0x30, '] }', 'Standard'),
  usage(0x31, '\\ |', 'Standard'),
  usage(0x33, '; :', 'Standard'),
  usage(0x34, "' \"", 'Standard'),
  usage(0x35, '` ~', 'Standard'),
  usage(0x36, ', <', 'Standard'),
  usage(0x37, '. >', 'Standard'),
  usage(0x38, '/ ?', 'Standard'),
  usage(0x39, 'Caps Lock', 'Standard'),
  usage(0xe0, 'Left Control', 'Modifiers'),
  usage(0xe1, 'Left Shift', 'Modifiers'),
  usage(0xe2, 'Left Alt', 'Modifiers'),
  usage(0xe3, 'Left GUI / Win', 'Modifiers'),
  usage(0xe4, 'Right Control', 'Modifiers'),
  usage(0xe5, 'Right Shift', 'Modifiers'),
  usage(0xe6, 'Right Alt', 'Modifiers'),
  usage(0xe7, 'Right GUI / Win', 'Modifiers'),
  usage(0x3a, 'F1', 'Function'),
  usage(0x3b, 'F2', 'Function'),
  usage(0x3c, 'F3', 'Function'),
  usage(0x3d, 'F4', 'Function'),
  usage(0x3e, 'F5', 'Function'),
  usage(0x3f, 'F6', 'Function'),
  usage(0x40, 'F7', 'Function'),
  usage(0x41, 'F8', 'Function'),
  usage(0x42, 'F9', 'Function'),
  usage(0x43, 'F10', 'Function'),
  usage(0x44, 'F11', 'Function'),
  usage(0x45, 'F12', 'Function'),
  usage(0x46, 'Print Screen', 'Function'),
  usage(0x47, 'Scroll Lock', 'Function'),
  usage(0x48, 'Pause / Break', 'Function'),
  usage(0x49, 'Insert', 'Navigation'),
  usage(0x4a, 'Home', 'Navigation'),
  usage(0x4b, 'Page Up', 'Navigation'),
  usage(0x4c, 'Delete', 'Navigation'),
  usage(0x4d, 'End', 'Navigation'),
  usage(0x4e, 'Page Down', 'Navigation'),
  usage(0x4f, 'Right Arrow', 'Navigation'),
  usage(0x50, 'Left Arrow', 'Navigation'),
  usage(0x51, 'Down Arrow', 'Navigation'),
  usage(0x52, 'Up Arrow', 'Navigation'),
  usage(0x53, 'Num Lock', 'Navigation'),
  usage(0x54, 'Keypad /', 'Navigation'),
  usage(0x55, 'Keypad *', 'Navigation'),
  usage(0x56, 'Keypad -', 'Navigation'),
  usage(0x57, 'Keypad +', 'Navigation'),
  usage(0x58, 'Keypad Enter', 'Navigation'),
  usage(0x59, 'Keypad 1', 'Navigation'),
  usage(0x5a, 'Keypad 2', 'Navigation'),
  usage(0x5b, 'Keypad 3', 'Navigation'),
  usage(0x5c, 'Keypad 4', 'Navigation'),
  usage(0x5d, 'Keypad 5', 'Navigation'),
  usage(0x5e, 'Keypad 6', 'Navigation'),
  usage(0x5f, 'Keypad 7', 'Navigation'),
  usage(0x60, 'Keypad 8', 'Navigation'),
  usage(0x61, 'Keypad 9', 'Navigation'),
  usage(0x62, 'Keypad 0', 'Navigation'),
  usage(0x63, 'Keypad .', 'Navigation'),
  usage(0x65, 'Application / Menu', 'Navigation'),
  usage(0xe8, 'Media Player', 'Media'),
  usage(0xe9, 'Volume Down', 'Media'),
  usage(0xea, 'Volume Up', 'Media'),
  usage(0xeb, 'Mute', 'Media'),
  usage(0xec, 'Stop', 'Media'),
  usage(0xed, 'Previous Track', 'Media'),
  usage(0xee, 'Play / Pause', 'Media'),
  usage(0xef, 'Next Track', 'Media'),
  usage(0xf0, 'Email', 'Media'),
  usage(0xf1, 'Browser Home', 'Media'),
  usage(0xf2, 'Calculator', 'Media'),
  usage(0xf3, 'Browser Back', 'Media'),
  usage(0xf4, 'Browser Forward', 'Media'),
  usage(0xf5, 'Browser Stop', 'Media'),
  usage(0xf6, 'Browser Refresh', 'Media'),
  usage(0xf7, 'Browser Search', 'Media'),
  usage(0xf8, 'Browser Favorites', 'Media'),
  usage(0xf9, 'My Computer', 'Media'),
];

export const MEDIA_CODES: Record<string, number> = {
  media: 0xe8,
  voldown: 0xe9,
  volup: 0xea,
  mute: 0xeb,
  stop: 0xec,
  prev: 0xed,
  playpause: 0xee,
  next: 0xef,
  email: 0xf0,
  www_home: 0xf1,
  calculator: 0xf2,
  www_back: 0xf3,
  www_forward: 0xf4,
  www_stop: 0xf5,
  www_refresh: 0xf6,
  www_search: 0xf7,
  www_favorites: 0xf8,
  mycomputer: 0xf9,
};

export const ALIASES: Record<string, string> = {
  escape: 'esc',
  return: 'enter',
  del: 'delete',
  ins: 'insert',
  pgup: 'pageup',
  pgdn: 'pagedown',
  caps: 'capslock',
  bksp: 'backspace',
  ctrl: 'lctrl',
  shift: 'lshift',
  alt: 'lalt',
  win: 'lwin',
  super: 'lwin',
  meta: 'lwin',
  menu: 'app',
  '`': 'grave',
  '-': 'minus',
  '=': 'equal',
  '[': 'lbracket',
  ']': 'rbracket',
  '\\': 'backslash',
  ';': 'semicolon',
  "'": 'quote',
  ',': 'comma',
  '.': 'period',
  '/': 'slash',
};

const HID_BY_NAME: Record<string, number> = {
  ...Object.fromEntries(
    'abcdefghijklmnopqrstuvwxyz'.split('').map((name, index) => [name, 0x04 + index]),
  ),
  ...Object.fromEntries(
    Array.from({ length: 10 }, (_, index) => [String((index + 1) % 10), 0x1e + index]),
  ),
  enter: 0x28,
  esc: 0x29,
  backspace: 0x2a,
  tab: 0x2b,
  space: 0x2c,
  minus: 0x2d,
  equal: 0x2e,
  lbracket: 0x2f,
  rbracket: 0x30,
  backslash: 0x31,
  semicolon: 0x33,
  quote: 0x34,
  grave: 0x35,
  comma: 0x36,
  period: 0x37,
  slash: 0x38,
  capslock: 0x39,
  ...Object.fromEntries(Array.from({ length: 12 }, (_, index) => [`f${index + 1}`, 0x3a + index])),
  printscreen: 0x46,
  scrolllock: 0x47,
  pause: 0x48,
  insert: 0x49,
  home: 0x4a,
  pageup: 0x4b,
  delete: 0x4c,
  end: 0x4d,
  pagedown: 0x4e,
  right: 0x4f,
  left: 0x50,
  down: 0x51,
  up: 0x52,
  numlock: 0x53,
  app: 0x65,
  lctrl: 0xe0,
  lshift: 0xe1,
  lalt: 0xe2,
  lwin: 0xe3,
  rctrl: 0xe4,
  rshift: 0xe5,
  ralt: 0xe6,
  rwin: 0xe7,
};

const normalizeName = (name: string): string => {
  const trimmed = name.trim().toLowerCase();
  return ALIASES[trimmed] ?? trimmed;
};

export function keyCode(name: string): number {
  const lower = name.trim().toLowerCase();
  if (lower.startsWith('0x')) return parseInt(lower, 16);
  const normalized = normalizeName(name);
  if (normalized === 'fn') return FN_CODE;
  if (normalized in HID_BY_NAME) return HID_BY_NAME[normalized];
  throw new Error(`unknown key '${name}'`);
}

export function targetCode(name: string): number {
  const normalized = normalizeName(name);
  if (normalized in MEDIA_CODES) return MEDIA_CODES[normalized];
  return keyCode(name);
}

export function codeName(code: number): string {
  if (code === FN_CODE) return 'fn';
  for (const [name, value] of Object.entries(HID_BY_NAME)) {
    if (value === code) return name;
  }
  for (const [name, value] of Object.entries(MEDIA_CODES)) {
    if (value === code) return name;
  }
  return `0x${code.toString(16).padStart(2, '0')}`;
}

export function usageLabel(code: number): string {
  if (code === FN_CODE) return 'Fn';
  const match = HID_USAGES.find((item) => item.code === code);
  return match ? match.label : codeName(code);
}

// ---------------------------------------------------------------------------
// Lighting
// ---------------------------------------------------------------------------

export interface PaletteColor {
  index: number;
  name: string;
  hex: string | null;
}

/** Firmware colour index, vendor buttons 0x58–0x5F. `null` = rainbow. */
export const PALETTE: PaletteColor[] = [
  { index: 0, name: 'Red', hex: '#ff0000' },
  { index: 1, name: 'Green', hex: '#00ff00' },
  { index: 2, name: 'Blue', hex: '#0000ff' },
  { index: 3, name: 'Yellow', hex: '#ffff00' },
  { index: 4, name: 'Magenta', hex: '#ff00ff' },
  { index: 5, name: 'Cyan', hex: '#00ffff' },
  { index: 6, name: 'White', hex: '#ffffff' },
  { index: 7, name: 'Rainbow', hex: null },
];

export const RAINBOW_INDEX = 7;

export type EffectCategory = 'motion' | 'ambient' | 'static' | 'reactive' | 'host' | 'custom';

export interface EffectDefinition {
  mode: number;
  slug: string;
  name: string;
  category: EffectCategory;
  description: string;
  hasSpeed: boolean;
  hasDirection: boolean;
  hasColor: boolean;
}

const effect = (
  mode: number,
  slug: string,
  name: string,
  category: EffectCategory,
  description: string,
  attrs = 3,
): EffectDefinition => ({
  mode,
  slug,
  name,
  category,
  description,
  hasSpeed: (attrs & 2) !== 0,
  hasDirection: (attrs & 4) !== 0,
  hasColor: (attrs & 64) !== 0,
});

/** Modes enabled in the vendor layout file. 22–24 are host/custom driven. */
export const EFFECTS: EffectDefinition[] = [
  effect(1, 'ripple-lr', 'Ripple LR', 'motion', 'Ripples that travel from left to right across the board.', 71),
  effect(2, 'starry', 'Starry Dots', 'ambient', 'Random stars twinkle across the key field.', 3),
  effect(3, 'ripple-ud', 'Ripple UD', 'motion', 'Ripples that travel from top to bottom.', 71),
  effect(4, 'ejection', 'Ejection', 'motion', 'A pressed key fires left and right along its row.', 67),
  effect(5, 'spectrum', 'Spectrum Cycle', 'ambient', 'The whole board cycles smoothly through the spectrum.', 3),
  effect(6, 'kaleidoscope', 'Kaleidoscope', 'motion', 'Mirrored colour patterns rotating across the keys.', 71),
  effect(7, 'static', 'Static', 'static', 'One uniform colour with no animation.', 65),
  effect(8, 'breathing', 'Breathing', 'ambient', 'The whole board fades in and out together.', 67),
  effect(9, 'cross', 'Cross', 'motion', 'Light crosses the board diagonally.', 71),
  effect(11, 'key-breathing', 'Key Breathing', 'reactive', 'Individual keys breathe at staggered phases.', 67),
  effect(12, 'scroll', 'Scroll', 'motion', 'A pressed key sends its whole column sideways.', 67),
  effect(15, 'top-bottom', 'Top & Bottom', 'motion', 'Alternating top and bottom rows light up.', 67),
  effect(16, 'rain', 'Rain', 'motion', 'Drops fall down the columns like rain.', 67),
  effect(17, 'windmill', 'Windmill', 'motion', 'A rotating windmill sweep.', 67),
  effect(18, 'sine', 'Sine Wave', 'motion', 'A smooth sine wave rolling across the board.', 67),
  effect(19, 'galloping', 'Galloping', 'motion', 'A fast chasing light, like a galloping horse.', 71),
  effect(22, 'music', 'Music Rhythm', 'host', 'Browser-driven frames from the Music page.', 512),
  effect(23, 'screen', 'Screen Rhythm', 'host', 'Browser-driven frames from the screen/canvas.', 1024),
  effect(24, 'custom', 'Custom Per-Key', 'custom', 'Static per-key colour map.', 256),
];

export const EFFECT_BY_MODE: Record<number, EffectDefinition> = Object.fromEntries(
  EFFECTS.map((item) => [item.mode, item]),
);

export const HARDWARE_EFFECTS = EFFECTS.filter(
  (item) => item.category !== 'host' && item.category !== 'custom',
);

export const CUSTOM_MODE = 24;
export const MUSIC_MODE = 22;

export interface LightingState {
  mode: number;
  /** 1…5 */
  brightness: number;
  /** 1…5 */
  speed: number;
  direction: 0 | 1;
  /** Firmware palette index 0…7 (7 = rainbow). */
  colorIndex: number;
}

export const DEFAULT_LIGHTING: LightingState = {
  mode: 7,
  brightness: 5,
  speed: 4,
  direction: 0,
  colorIndex: RAINBOW_INDEX,
};

export const COLOR_PRESETS = [
  { label: 'Cyber Cyan', hex: '#00e5ff' },
  { label: 'True Blue', hex: '#0066ff' },
  { label: 'Matrix Green', hex: '#00ff66' },
  { label: 'Neon Magenta', hex: '#ff007f' },
  { label: 'Amber Gold', hex: '#ffb300' },
  { label: 'Pure White', hex: '#ffffff' },
  { label: 'Royal Violet', hex: '#7000ff' },
  { label: 'Crimson Red', hex: '#ff1744' },
  { label: 'Vivid Orange', hex: '#ff6d00' },
  { label: 'Ice Blue', hex: '#00d4ff' },
];

// ---------------------------------------------------------------------------
// Persisted configuration and device settings
// ---------------------------------------------------------------------------

export interface SettingsState {
  /** Firmware option 1…4 = 5 / 15 / 30 minutes / never. */
  sleep: number;
  /** Key response gear 1…3. */
  response: number;
  /** Fn switch: 0 = normal, 1 = Fn. */
  fnSwitch: boolean;
}

export const DEFAULT_SETTINGS: SettingsState = {
  sleep: 1,
  response: 1,
  fnSwitch: false,
};

export const SLEEP_OPTIONS = [
  { value: 1, label: '5 minutes' },
  { value: 2, label: '15 minutes' },
  { value: 3, label: '30 minutes' },
  { value: 4, label: 'Never' },
];

export const RESPONSE_OPTIONS = [
  { value: 1, label: 'Gear 1' },
  { value: 2, label: 'Gear 2' },
  { value: 3, label: 'Gear 3' },
];

export const POWER_STATES: Record<number, string> = {
  0: 'No keyboard behind this link',
  1: 'Charging',
  2: 'On battery',
  3: 'Fully charged',
};

/**
 * Only settings this app can safely write are persisted. Key remaps and macros
 * are deliberately absent: both are static-only in the reverse-engineering
 * notes and have not been verified on AK820 Max Plus hardware.
 */
export interface PersistedState {
  version: 1;
  lighting: LightingState;
  lightsOff: boolean;
  /** LED slot (0…107) → #RRGGBB */
  colors: Record<number, string>;
  settings: SettingsState;
  /** Visual shell colourway only; not written to the keyboard. */
  colorway: Colorway;
}

export const STORAGE_KEY = 'openajazz-ak820-state';

export const defaultState = (): PersistedState => ({
  version: 1,
  lighting: { ...DEFAULT_LIGHTING },
  lightsOff: false,
  colors: {},
  settings: { ...DEFAULT_SETTINGS },
  colorway: 'graphite',
});

export interface StatusInfo {
  battery: number | null;
  power: number;
  powerName: string;
  onCharger: boolean;
  online: boolean;
}

/**
 * The 2.4 GHz receiver reports power state 1 for both “on battery” and
 * “charging” on several Semico/1A2C boards. Do not claim charging on that
 * link; show the level and “On battery” instead. Wired reports are reliable.
 */
export function powerForLink(
  status: StatusInfo,
  link: LinkKind | null,
): { onCharger: boolean; powerName: string } {
  if (link !== 'wireless') {
    return { onCharger: status.onCharger, powerName: status.powerName };
  }
  if (status.power === 1 || status.power === 2) {
    return { onCharger: false, powerName: 'On battery' };
  }
  if (status.power === 3) {
    return { onCharger: false, powerName: 'Fully charged' };
  }
  return { onCharger: false, powerName: status.powerName };
}

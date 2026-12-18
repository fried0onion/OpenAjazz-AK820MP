# OpenAjazz — AK820 Max Plus Configurator

**[openak820mp.vercel.app](https://openak820mp.vercel.app)**

[![CI](https://github.com/fried0onion/OpenAjazz-AK820MP/actions/workflows/ci.yml/badge.svg)](https://github.com/fried0onion/OpenAjazz-AK820MP/actions/workflows/ci.yml)
[![Docker](https://github.com/fried0onion/OpenAjazz-AK820MP/actions/workflows/docker.yml/badge.svg)](https://github.com/fried0onion/OpenAjazz-AK820MP/actions/workflows/docker.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

An open-source, browser-based configurator for the **AJAZZ AK820 Max Plus** tri-mode RGB
keyboard. It runs entirely in Chromium via the WebHID API — no desktop driver, no installer,
no telemetry.

The UI follows the OpenAjazz / Aula F75 design language: a flat dark (or light) shell, a
compact sidebar, animated keyboard previews, and a safety-first command allowlist.

> **Unofficial.** Not affiliated with AJAZZ. The protocol was reverse-engineered from the
> vendor driver and cross-checked against published hardware tests. Use at your own risk.
> The app never writes firmware and never sends a command outside its hardware-verified or non-destructive vendor allowlist.

## AI disclaimer

> **Note:** This project was 100% vibecoded. Nobody is forcing you to clone, run, or use it.
> If you have philosophical objections to vibecoded software, feel free to close this tab.

---

## Safety first

This build is deliberately narrower than the protocol. A wrong keymap or macro block can leave
a keyboard behaving unpredictably, and a firmware write can brick it. So:

| Guarantee | Implementation |
| :--- | :--- |
| Only the AK820 Max Plus is opened | WebHID filters require VID `0x1A2C` and PID `0xA036` (wired) or `0x8FFF` (2.4 GHz), plus the vendor collection `usagePage 0xFF02 / usage 0x02`. |
| Only known commands are written | `src/services/ajazz.ts` has a hard allowlist. Anything else throws **before** a HID report exists. |
| Every argument is range-checked | Effects, brightness/speed, direction, palette index, LED slot, colour bytes and payload length are validated. |
| No firmware, factory reset or keymap writes | `0x08` (restore defaults), `0x0F` (keymap batch/reset), `0x04` (key remap), `0x00–0x02` (macros) and `0x0A` (unknown) are blocked. |
| Mic is local and opt-in | Only the Music page asks for audio, only when you press **Start microphone**. Nothing is recorded or uploaded. |
| Destructive actions are local-only | “Clear local profile” wipes this browser’s saved values; it does not touch the keyboard. |

Full details and evidence: [`docs/PROTOCOL.md`](docs/PROTOCOL.md) and
[`docs/SAFETY.md`](docs/SAFETY.md).

---

## Supported hardware

| Link | USB ID | Control interface | Status |
| :--- | :--- | :--- | :--- |
| Wired USB | `1A2C:A036` | HID collection `0xFF02:0x02` | Verified |
| 2.4 GHz receiver | `1A2C:8FFF` | Same vendor collection | Verified for status + lighting |
| Bluetooth | — | No vendor config interface | Optional read-only battery via standard BLE GATT (Web Bluetooth) |

Typing is untouched: the configurator only talks to the separate vendor configuration
interface. The keyboard's keyboard/mouse collections are not used.

---

## Features

### Enabled (hardware-verified or vendor settings)

| Feature | Notes |
| :--- | :--- |
| Battery / charge status | `0x0E` reply over USB / 2.4 GHz: percent + charging / on-battery / full. Polled every 5 s. |
| Bluetooth battery (optional) | Read-only standard Battery Service (`0x180F` / `0x2A19`) via Web Bluetooth. Chromium only; hardware support on the AK820 Max Plus is not yet verified. When Bluetooth is the only connection, the app enters battery-only mode: Overview is shown and every write-capable section is disabled. |
| 16 firmware lighting effects | Ripple LR/UD, Starry, Ejection, Spectrum, Kaleidoscope, Static, Breathing, Cross, Key Breathing, Scroll, Top/Bottom, Rain, Windmill, Sine, Galloping. |
| Brightness / speed / direction | 1–5 levels; direction on the effects that support it. |
| 8-colour palette | Red, green, blue, yellow, magenta, cyan, white, rainbow. |
| Per-key RGB | 108-slot custom map, painted in the browser and stored on the keyboard (mode 24). |
| Music / live frames | Host-generated frames at a 20 fps target; five styles including microphone-reactive audio. |
| Sleep timer / key response / Fn switch | Vendor `0x0C`, `0x0D`, `0x10` settings. The reports are sent; their effects are labelled as not independently measured. |
| Backup / restore | JSON export + import of lighting, per-key map and settings. |
| Diagnostics | 800-line packet log, opt-in capture, JSON download, command allowlist view. |
| Theme-matched colourway | Dark mode renders Graphite/Yellow; light mode renders Retro/Orange, everywhere automatically (visual only). |
| Dark / light UI theme | Persisted in `localStorage`. |

### Deliberately disabled

| Feature | Why |
| :--- | :--- |
| Key remapping (`0x04`) | Static-only in both reference projects; the target-`0` semantics conflict and no hardware test exists. |
| Macros (`0x00–0x02`) | Documented from static analysis only; not hardware-verified. The Macros page is read-only documentation. |
| Factory reset (`0x08`) | Destructive; not exposed. Use the keyboard's own `Fn + Space` hold if needed. |
| Keymap batch/reset (`0x0F`) | Semantics disputed (“reset” vs “begin batch”); sending it alone can leave keys unmapped. |
| Firmware update | Out of scope, and the safest possible default. |

---

## Quick start

Requirements: Node `>= 20.19`, npm, and a Chromium browser (Chrome, Edge, Brave, Opera).

```sh
npm install
npm run dev
# open http://localhost:5173
```

Production build:

```sh
npm run build
npm run preview
```

Checks:

```sh
npm test        # protocol, safety allowlist, transport, layout, effects
npm run lint    # oxlint
```

### Connecting

- **Connect keyboard** opens the WebHID picker for wired USB and the 2.4 GHz receiver. The app
  detects which link was chosen from the USB product ID — no manual wired/2.4 GHz switch is
  needed.
- **Bluetooth battery** is a separate read-only Web Bluetooth action on the Overview page. It
  reads only the standard Battery Service and never writes RGB, keymaps, settings or firmware.
- A previously authorised WebHID device and a previously authorised Bluetooth device are both
  re-opened silently on page load when the browser supports it.
- While connected via Bluetooth only, the app forces the Overview battery view and disables
  Lighting, Per-Key, Music, Backup & Recovery and Settings.

### Permissions (Linux)

WebHID in Chrome needs access to the hidraw node. The simplest path is a udev rule that grants
your user access to the **config interface only**:

```udev
# /etc/udev/rules.d/70-openajazz.rules
SUBSYSTEM=="hidraw", ATTRS{idVendor}=="1a2c", ATTRS{idProduct}=="a036", TAG+="uaccess"
SUBSYSTEM=="hidraw", ATTRS{idVendor}=="1a2c", ATTRS{idProduct}=="8fff", TAG+="uaccess"
```

```sh
sudo udevadm control --reload && sudo udevadm trigger --subsystem-match=hidraw
```

Replug the keyboard. On Windows and macOS the browser picker is enough.

> WebHID works on `localhost` and HTTPS. Firefox and Safari do not implement WebHID.

---

## Technical Specifications & Protocol Architecture

The full evidence trail — including the conflicts between the two reference projects — lives in
[`docs/PROTOCOL.md`](docs/PROTOCOL.md). This section is the working summary used by the code.

### Report framing

The keyboard exposes a vendor HID collection used only for configuration. All traffic is a
64-byte report with **report ID 0** in both directions:

| Offset | Size | Meaning |
| :--- | :--- | :--- |
| `0..3` | 4 | magic `AA 55 CC 33` |
| `4` | 1 | command byte |
| `5..63` | 59 | arguments, zero padded |

```
AA 55 CC 33 07 06 04 03 00 07 00 … 00
│           │  │  │  │  │  │
│           │  │  │  │  │  └ colour index (0–7, 7 = rainbow)
│           │  │  │  │  └──── direction (0 = L→R, 1 = R→L)
│           │  │  │  └─────── speed − 1 (0–4)
│           │  │  └────────── brightness − 1 (0–4)
│           │  └───────────── mode − 1
│           └──────────────── command 0x07 = set lighting
└──────────────────────────── magic
```

Replies echo the command byte. A reply may be duplicated shortly after it is sent, so the
transport matches by command and ignores stale input. Writes are serialised; a request that
expects a reply waits up to ~700 ms.

### Command set

Only the following command bytes can ever be written. Everything else is rejected before a HID
report is produced.

| Cmd | Payload | Meaning | Evidence |
| :--- | :--- | :--- | :--- |
| `0x07` | `mode−1, brightness−1, speed−1, direction, colourIndex` | Set lighting | **Verified** |
| `0x09` | — | Begin live frame stream | **Verified** |
| `0x0B` | — | Prepare custom per-key mode | **Verified** |
| `0x0C` | `1..4` | Sleep: 5 / 15 / 30 min / never | Vendor |
| `0x0D` | `1..3` | Key response gear | Vendor |
| `0x0E` | — | Status query; reply carries battery + power | **Verified** |
| `0x10` | `0` / `1` | Fn switch | Vendor (no visible effect observed) |
| `0xF0–0xF5` | 54 bytes each | Live frame chunks (18 LEDs × RGB) | **Verified** |
| `0xF6–0xFB` | 54 bytes each | Stored custom-mode chunks | **Verified** |

### Blocked commands

| Cmd | What it is | Why it is blocked |
| :--- | :--- | :--- |
| `0x00–0x02` | Macro block, three 54-byte chunks | Documented from static analysis only; no hardware test. |
| `0x04` | Key assignment: `layer+1, source, target` | Target-`0` semantics conflict; remap is “hardware test pending” in the other reference. |
| `0x08` | Restore defaults / factory reset | Destructive; deliberately not exposed. |
| `0x0F` | Keymap batch/reset | “Reset key assignments” vs “begin keymap batch”; sending it alone can leave keys unmapped. |
| `0x0A` | Unknown | Vendor UI-only command with unknown semantics. |

### Lighting (`0x07`)

```
AA 55 CC 33 07 [mode−1] [brightness−1] [speed−1] [direction] [colourIndex]
```

- **Modes** come from the vendor layout `kb-k600t.xml`. The 16 enabled hardware effects are
  `1–9, 11, 12, 15–19`; `22`/`23` are host-driven; `24` is stored per-key custom.
- **Brightness** and **speed** are 1–5 in the UI, sent as 0–4.
- **Direction**: `0` = left-to-right, `1` = right-to-left; only meaningful on effects with the
  direction attribute.
- **Colour index**: `0` red, `1` green, `2` blue, `3` yellow, `4` magenta, `5` cyan,
  `6` white, `7` rainbow. Arbitrary RGB is only possible in per-key custom mode.
- There is **no lighting read-back**; the app remembers the last value sent in `localStorage`.

| Mode | Slug | Name | Speed | Direction | Colour |
| ---: | :--- | :--- | :---: | :---: | :---: |
| 1 | `ripple-lr` | Ripple LR | ✓ | ✓ | ✓ |
| 2 | `starry` | Starry Dots | ✓ | — | — |
| 3 | `ripple-ud` | Ripple UD | ✓ | ✓ | ✓ |
| 4 | `ejection` | Ejection | ✓ | — | ✓ |
| 5 | `spectrum` | Spectrum Cycle | ✓ | — | — |
| 6 | `kaleidoscope` | Kaleidoscope | ✓ | ✓ | ✓ |
| 7 | `static` | Static | — | — | ✓ |
| 8 | `breathing` | Breathing | ✓ | — | ✓ |
| 9 | `cross` | Cross | ✓ | ✓ | ✓ |
| 11 | `key-breathing` | Key Breathing | ✓ | — | ✓ |
| 12 | `scroll` | Scroll | ✓ | — | ✓ |
| 15 | `top-bottom` | Top & Bottom | ✓ | — | ✓ |
| 16 | `rain` | Rain | ✓ | — | ✓ |
| 17 | `windmill` | Windmill | ✓ | — | ✓ |
| 18 | `sine` | Sine Wave | ✓ | — | ✓ |
| 19 | `galloping` | Galloping | ✓ | ✓ | ✓ |
| 22 | `music` | Music rhythm (host) | — | — | — |
| 23 | `screen` | Screen rhythm (host) | — | — | — |
| 24 | `custom` | Custom per-key | — | — | — |

Modes `10`, `13`, `14` and `20–21` are disabled in the vendor layout for this board.

**Modes 4 (Ejection) and 12 (Scroll) are reactive by firmware design.** Ejection fires left and
right along the pressed key's row; Scroll sends the pressed key's whole column sideways. They do
not animate continuously like the other effects. The UI labels them “reacts to typing” and the
preview simulates presses so the behaviour is visible without touching the keyboard.

### Per-key custom colours (mode 24)

Verified sequence:

1. `0x07` with `mode−1 = 0x17`, brightness 1–5, speed level 4, direction 0, rainbow 7.
2. `0x0B` (prepare).
3. Six packets `0xF6`…`0xFB`, 54 bytes each, with a 3 ms gap.
4. The six packets form a 324-byte buffer = **108 LEDs × (R, G, B)**.
5. The LED index is the vendor layout's `key_index` (see `src/types/ajazz.ts`).

The firmware stores the map. There is no read-back. An all-black map is used for “lights off”
because the protocol has no dedicated off command.

### Live frames (modes 22 / 23)

Verified sequence:

1. `0x07` with mode 22 (music) or 23 (screen), brightness 5, speed 3.
2. `0x09` (begin stream; the vendor app waits for a reply that never arrives).
3. Repeated frames of `0xF0`…`0xF5`, 54 bytes each, same 108-LED layout.

Frames are **not** stored. The keyboard reverts to its stored effect when frames stop. The app
targets 20 fps and re-applies the stored lighting on stop.

### Status (`0x0E`)

```
AA 55 CC 33 0E [battery] [power] …
```

| Byte | Meaning |
| :--- | :--- |
| 5 | Battery percent; values > 100 are ignored (treated as unknown). |
| 6 | `0` no data / keyboard off, `1` charging, `2` on battery, `3` fully charged. |

The vendor app treats `1` and `3` as “charger connected”. This app polls every 5 s and treats
state `0` as “no keyboard behind this link” (relevant for the receiver).

Over the 2.4 GHz receiver, state `1` is ambiguous: several 1A2C/Semico boards report it both on
battery and while charging. This app therefore never shows a charging state on the receiver — it
shows the percentage and “On battery”, and keeps the charging indicator for wired USB only.

### Bluetooth battery (standard GATT, not vendor protocol)

The vendor configuration protocol is not exposed over Bluetooth. Separately, the app offers an
optional read-only battery reader through the browser's Web Bluetooth API:

- Service `0x180F` (`battery_service`), characteristic `0x2A19` (`battery_level`).
- Subscribes to notifications and performs one initial `readValue()` fallback. The initial read
  may be cached/stale; notifications keep it current.
- Values above 100 are ignored.
- Strictly read/notify on the battery characteristic. No writes and no vendor/OTA services.
- Chromium only (Chrome/Edge/Opera) over HTTPS or localhost. Linux may require enabling Web
  Bluetooth in `chrome://flags`.
- Whether the AK820 Max Plus exposes this service is not verified; if the OS shows the keyboard's
  battery in Bluetooth settings, this reader should be able to subscribe to the same GATT service.
- When Bluetooth is the only active link, the app is in **battery-only mode**: Overview is forced,
  write-capable navigation sections are disabled, and no WebHID/Bluetooth writes are possible.

### Settings

| Cmd | Values | Notes |
| :--- | :--- | :--- |
| `0x0C` | `1` 5 min, `2` 15 min, `3` 30 min, `4` never | Vendor combo-box data is 1–4. Some tools use 0-based indexes; this app follows the vendor data. |
| `0x0D` | `1`, `2`, `3` | Key response gear. Effect not independently measured. |
| `0x10` | `0` normal, `1` Fn | Published hardware tests saw no visible change; labelled experimental in the UI. |

### Key map and LED slots

The verified layout has **82 physical keys**. Each key has a HID keyboard-page usage (`Fn` is the
vendor code `0xAF`), an LED slot (`key_index`, 0–107), a row/column and a vendor rectangle.

Examples: `Esc = 0x29 / LED 15`, `A = 0x04 / LED 59`, `Space = 0x2C / LED 94`,
`Fn = 0xAF / LED 97`. The full table is in `src/types/ajazz.ts` and on the Key map page. The
rotary knob has no addressable LED. The per-key and live buffers always carry 108 slots; slots
without a physical key stay black.

### Adding a command safely

1. Capture the exact packets from the vendor app for a known action.
2. Confirm the action, its inverse and a replug cycle on a real AK820 Max Plus.
3. Add the command byte to the allowlist in `src/services/ajazz.ts`.
4. Add argument validation before `buildPacket()`.
5. Add a test proving blocked commands still throw.
6. Record the evidence level in `docs/PROTOCOL.md` and `docs/SAFETY.md`.
7. Keep a recovery path: the keyboard's own `Fn + Space` hold (3–5 s) restores factory settings.

---

## Application Architecture & Data Flow

### Project layout

```
OpenAjazz-AK820MP/
├── src/
│   ├── components/
│   │   ├── Sidebar.tsx            # 220px section rail, device card + mobile bottom nav
│   │   ├── Header.tsx             # Page title, connection pill, safe-mode chip, theme
│   │   ├── ThemeToggle.tsx        # Persisted dark/light theme switch
│   │   ├── AiDisclaimer.tsx       # Global AI disclaimer banner
│   │   ├── SiteFooter.tsx         # Unofficial / not-affiliated legal footer
│   │   ├── KeyboardCanvas.tsx     # Select/paint/animatable keyboard stage
│   │   ├── EffectPreview.tsx      # Animated firmware-effect thumbnails
│   │   ├── LiveCanvas.tsx         # Host-driven live-frame preview
│   │   ├── LogViewer.tsx          # Bounded WebHID packet console
│   │   └── ErrorBoundary.tsx      # UI error fallback
│   ├── pages/
│   │   ├── OverviewPage.tsx       # Canvas, device/battery/connection cards, key inspector
│   │   ├── LightingPage.tsx       # Effect gallery, tune controls, palette, simple mode
│   │   ├── PerKeyPage.tsx         # Static per-key painter, presets and explicit upload
│   │   ├── MusicPage.tsx          # Audio-reactive and built-in live-frame styles
│   │   ├── ShortcutsPage.tsx      # Searchable Fn shortcut reference by OS mode
│   │   ├── KeyMapPage.tsx         # 82-key HID/LED/matrix reference (read-only)
│   │   ├── MacrosPage.tsx         # Macro/remap safety explainer (read-only)
│   │   ├── BackupPage.tsx         # JSON export/import + apply saved profile
│   │   ├── DiagnosticsPage.tsx    # Device info, allowlist, packet log, capture
│   │   └── SettingsPage.tsx       # Sleep, response, Fn switch, appearance preview, profile
│   ├── lib/
│   │   ├── canvasRenderer.ts      # DPR-aware product/lighting keyboard renderer
│   │   ├── effects.ts             # Approximate firmware-effect frames & colour helpers
│   │   ├── layout.ts              # Logical AK820 75% key rectangles and positions
│   │   ├── theme.ts               # Dark→Graphite / Light→Retro colourway mapping
│   │   └── live.ts                # Live animation styles + microphone spectrum source
│   ├── services/
│   │   ├── ajazz.ts               # Transport, framing, validation and command allowlist
│   │   ├── bluetoothBattery.ts    # Read-only BLE Battery Service (0x180F/0x2A19) via Web Bluetooth
│   │   └── deviceService.ts       # Singleton state, status polling, live loop, backup
│   ├── types/
│   │   ├── ajazz.ts               # Key/usage/palette/effect tables, persisted state
│   │   ├── webhid.d.ts            # Minimal WebHID typings
│   │   └── webbluetooth.d.ts      # Minimal Web Bluetooth typings
│   ├── debug/
│   │   ├── DebugCapturePanel.tsx  # Opt-in local capture and JSON export
│   │   └── debugLog.ts            # Bounded client-side diagnostic log
│   ├── App.tsx                    # Shell, hash-synced sections, connect orchestration
│   ├── navigation.ts              # Ten section definitions (id, label, title, icon)
│   ├── main.tsx                   # React entry point
│   └── index.css                  # Design tokens, shell and component styles
├── tests/
│   ├── protocol.test.ts           # Framing, validation, status parsing, allowlist
│   ├── transport.test.ts          # Fake-HID safety integration test
│   ├── layout.test.ts             # 82-key/LED map invariants
│   ├── effects.test.ts            # Effect/live frame bounds
│   ├── power.test.ts              # Wired vs 2.4 GHz charging interpretation
│   └── bluetoothBattery.test.ts   # BLE battery parsing + unsupported fallback
├── docs/
│   ├── PROTOCOL.md                # Full command/evidence reference
│   └── SAFETY.md                  # Safety model, recovery and extension checklist
├── public/
│   └── favicon.svg                # App icon
├── docker/
│   └── nginx.conf                 # SPA, caching and security headers
├── udev/
│   └── 70-openajazz.rules         # User access to the config interface only
├── .github/workflows/
│   ├── ci.yml                     # Lint, test and build on push/PR
│   └── docker.yml                 # GHCR multi-arch image build on main
├── Dockerfile                     # Multi-stage Node build + nginx runtime
├── docker-compose.yml             # Local build / GHCR pull + port 8080
├── .dockerignore
├── LICENSE                        # MIT
├── .nvmrc                         # Node 22
├── vitest.config.ts
├── package.json
├── vite.config.ts
├── tsconfig.json
└── README.md
```

### Layered architecture

The codebase is organized into a small set of layers with a one-way dependency flow:

| Layer | Files | Responsibility |
| :--- | :--- | :--- |
| **Presentation** | `App.tsx`, `pages/*`, `components/*` | Renders the ten sections, canvas stage, painter, lighting controls and diagnostics. Holds React-level UI state. |
| **Controller / state** | `services/deviceService.ts` | Owns connection state, status polling, saved profile, live-frame loop, logging and all high-level operations. |
| **Transport / protocol** | `services/ajazz.ts` | Device discovery, report framing, serialised writes, reply matching, argument validation and the command allowlist. |
| **Rendering / animation** | `lib/canvasRenderer.ts`, `lib/effects.ts`, `lib/layout.ts`, `lib/live.ts` | DPR-aware keyboard drawing, effect previews, 75% geometry and host-driven frame generation. |
| **Domain model** | `types/ajazz.ts` | Single source of truth for keys, HID usages, LED slots, palette, effects, status and persisted state. |
| **Diagnostics** | `debug/*`, `LogViewer.tsx` | Bounded local packet log and opt-in diagnostic capture. |

`deviceService` is a module-level singleton with a `subscribe()` callback; `App.tsx` fans its
state into React. Components never call `navigator.hid` directly. The transport is the only place
that can call `sendReport()`.

### Transport contract

```ts
interface AjazzTransport {
  status(): Promise<StatusInfo | null>;
  applyLighting(lighting: LightingState): Promise<void>;
  setCustomColors(colors: Record<number, string>, brightness?: number): Promise<void>;
  lightsOff(): Promise<void>;
  enterLiveMode(mode?: 22 | 23): Promise<void>;
  sendFrame(colors: Record<number, string>): Promise<void>;
  setSleepTime(option: number): Promise<void>;
  setResponseTime(gear: number): Promise<void>;
  setFnSwitch(on: boolean): Promise<void>;
}
```

- `AjazzKeyboard` implements the contract over WebHID report ID `0` and the vendor collection.
- Its private `send()` is unreachable from UI code and re-checks the allowlist before every
  `sendReport()`.
- The class also refuses to open a device whose VID/PID or vendor collection does not match,
  and validates every byte before a packet is built.

### Runtime data flow

```mermaid
graph TD
  UI[React pages] --> APP[App.tsx state and hash router]
  APP --> DS[deviceService singleton]
  DS --> KB[AjazzKeyboard transport]
  KB --> HID[(Vendor collection 0xFF02 / 0x02)]
  UI --> CANVAS[canvasRenderer / effects / live]
  DS --> DBG[debugLog + packet log]
```

#### 1. Connection and initial status

`Connect` → `AjazzKeyboard.request()` with the two known VID/PID filters → `assertSupportedDevice()`
→ `device.open()` → attach input-report listener → `DeviceService.attach()` → `0x0E` status query
→ 5 s polling interval. A previously authorised device is silently reopened by `tryReconnect()`
on load.

#### 2. Lighting change

`LightingPage` → `device.patchLighting()` → `validateLighting()` → `0x07` packet → persist profile
→ re-render canvas and effect tiles. The keyboard has no read-back, so the UI reflects the last
value saved or sent.

#### 3. Per-key upload

`PerKeyPage` keeps a local draft → **Send to keyboard** → `device.sendPerKey()` → `0x07` mode 24
→ `0x0B` → six `0xF6–0xFB` chunks (3 ms gaps) → persist draft. Painting itself never touches the
device, so a mis-click cannot partially overwrite keyboard memory.

#### 4. Live frames

`MusicPage` → microphone analyser or built-in animation → `device.startLive()` → `0x07` mode 22
→ `0x09` → `frameLoop()` at 20 fps → six `0xF0–0xF5` chunks per frame. Stop cancels the loop and
re-applies the stored lighting or per-key map. A generation token prevents overlapping loops when
styles are switched quickly.

#### 5. Status and diagnostics

Status polling sends `0x0E`; `parseStatus()` extracts battery and power state. Every transport
write is mirrored into the 800-line packet log and, only while capture is enabled, the bounded
diagnostic log. Neither leaves the browser tab.

#### 6. Backup and restore

`BackupPage` exports `{ lighting, lightsOff, colors, settings }`. Import validates every
mode, range, LED slot and colour, stores the profile locally, and sends nothing until **Apply
saved profile** is pressed.

### Runtime state model

`PersistedState` (localStorage):

```ts
{
  version: 1,
  lighting: { mode, brightness, speed, direction, colorIndex },
  lightsOff: boolean,
  colors: Record<number, string>,   // LED slot -> #RRGGBB
  settings: { sleep, response, fnSwitch }
}
```

`DeviceState` adds `isConnected`, `isConnecting`, device name, VID/PID, link kind, battery, power
state, `activeLive` and the packet log. Key remaps and macros are intentionally absent: the app
cannot write them, so there is no state to lose.

### Link capability matrix

| Feature | Wired USB | 2.4 GHz receiver | Bluetooth |
| :--- | :---: | :---: | :---: |
| Status / battery | ✓ | ✓ | — |
| Firmware lighting effects | ✓ | ✓ | — |
| Per-key custom map | ✓ | ✓ | — |
| Live frames | ✓ | ✓ (slower RF) | — |
| Sleep / response / Fn settings | ✓ | ✓ | — |
| Key remap / macros | — | — | — |
| Firmware update | — | — | — |

Bluetooth is not supported because the vendor software exposes no configuration mode over it.

---

## Music, microphone and privacy

The Music page streams **host-generated frames**; this is not audio stored on the keyboard.
The audio-reactive style calls `getUserMedia({ audio: true })` only after you press
**Start microphone**. The analyser runs in the page, drives colour frames, and stops when you
stop the stream or leave the page. No audio is recorded, persisted or sent anywhere.

The packet log and diagnostic capture are local to the browser tab. Capture is off by default;
you choose whether to download the JSON.

---

## Backup format

Exported JSON contains only values this app can safely write:

```json
{
  "app": "OpenAjazz AK820 Max Plus",
  "format": 1,
  "exportedAt": "…",
  "device": { "vendorId": "0x1A2C", "productId": "0xA036", "linkKind": "wired" },
  "config": {
    "version": 1,
    "lighting": { "mode": 7, "brightness": 5, "speed": 4, "direction": 0, "colorIndex": 7 },
    "lightsOff": false,
    "colors": { "15": "#ff0000" },
    "settings": { "sleep": 1, "response": 1, "fnSwitch": false }
  }
}
```

Import loads values into the browser. Nothing is sent until you press **Apply saved profile**.

---

## Self-hosting

### Docker Compose

Build and run locally:

```sh
docker compose up -d --build
# open http://localhost:8080

docker compose down
```

Or use the prebuilt image:

```sh
docker compose pull
docker compose up -d
```

`docker-compose.yml` exposes the static nginx image on port `8080`.

### Docker

Build and run the image directly:

```sh
docker build -t openajazz-ak820 .
docker run --rm -p 8080:80 openajazz-ak820
# open http://localhost:8080
```

Prebuilt multi-arch images (`linux/amd64` and `linux/arm64`) are published to GitHub Container
Registry on every push to `main`:

```sh
docker pull ghcr.io/fried0onion/openajazz-ak820mp:latest
docker run --rm -p 8080:80 ghcr.io/fried0onion/openajazz-ak820mp:latest
```

The final image contains only nginx and the built static files. The included
`docker/nginx.conf` sets cache rules, SPA fallback and basic security headers.

For a remote server, put the container behind an HTTPS reverse proxy (Caddy, Traefik, nginx)
and expose port `80` only to that proxy. WebHID requires a secure context; plain HTTP on a
non-localhost hostname will not work.

### Vercel

Production: <https://openak820mp.vercel.app>

The app is a static Vite build; no server functions are required.

```sh
npm run build
# deploy dist/ or connect the repository to Vercel
```

`vercel.json` is intentionally omitted: the default static build works. Add SPA rewrites only
if you introduce path-based routing (the app uses hash navigation).

### Deployment policy

- **Vercel:** production deployments come from `main` only; preview deployments are disabled.
- **Docker:** `.github/workflows/docker.yml` runs only for pushes to `main` and publishes
  `latest` plus `sha-<commit>` tags to GHCR.
- **CI:** lint, test and production build run only for pushes to `main`. Pull requests
  intentionally have no CI checks, and dev branches never trigger any workflow, Docker build,
  package or deployment.
- **Git format:** this repository uses Git's SHA-256 object format. Both workflows pin
  `actions/checkout@v7`; SHA-256 support requires v6.0.3 or newer, and older checkout actions
  fail with `couldn't find remote ref <64-character-sha>`.

---

## Credits and sources

This project stands on two independent reverse-engineering efforts:

- **[shrey715/openajazz](https://github.com/shrey715/openajazz)** — protocol and feature set
  for the AK820 Max Plus; the web app was a major reference for lighting, per-key and live
  frames.
- **[prasoondev/ajazz-linux](https://github.com/prasoondev/ajazz-linux)** — hardware verification
  logs (status, effects, per-key, live frames) and a deliberately safety-scoped Linux tool.
- The UI/design language and several reusable presentation patterns come from
  **[fried0onion/OpenAula-F75](https://github.com/fried0onion/OpenAula-F75)**.

Trademarks belong to their owners and are used only to describe the hardware.

---

## License

MIT — see [`LICENSE`](LICENSE).

# OpenAjazz — AK820 Max Plus WebHID Configurator

An open-source, browser-based configurator for the **AJAZZ AK820 Max Plus** tri-mode RGB
keyboard. It runs entirely in Chromium via the WebHID API — no desktop driver, no installer,
no telemetry.

The UI follows the OpenAjazz / Aula F75 design language: a flat dark (or light) shell, a
compact sidebar, animated keyboard previews, and a safety-first command allowlist.

> **Unofficial.** Not affiliated with AJAZZ. The protocol was reverse-engineered from the
> vendor driver and cross-checked against published hardware tests. Use at your own risk.
> The app never writes firmware and never sends a command outside its hardware-verified or non-destructive vendor allowlist.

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
| Bluetooth | — | Not exposed by the vendor software | Not supported |

Typing is untouched: the configurator only talks to the separate vendor configuration
interface. The keyboard's keyboard/mouse collections are not used.

---

## Features

### Enabled (hardware-verified or vendor settings)

| Feature | Notes |
| :--- | :--- |
| Battery / charge status | `0x0E` reply: percent + charging / on-battery / full. Polled every 5 s. |
| 16 firmware lighting effects | Ripple LR/UD, Starry, Ejection, Spectrum, Kaleidoscope, Static, Breathing, Cross, Key Breathing, Scroll, Top/Bottom, Rain, Windmill, Sine, Galloping. |
| Brightness / speed / direction | 1–5 levels; direction on the effects that support it. |
| 8-colour palette | Red, green, blue, yellow, magenta, cyan, white, rainbow. |
| Per-key RGB | 108-slot custom map, painted in the browser and stored on the keyboard (mode 24). |
| Music / live frames | Host-generated frames at a 20 fps target; five styles including microphone-reactive audio. |
| Sleep timer / key response / Fn switch | Vendor `0x0C`, `0x0D`, `0x10` settings. The reports are sent; their effects are labelled as not independently measured. |
| Backup / restore | JSON export + import of lighting, per-key map, settings and visual colourway. |
| Diagnostics | 800-line packet log, opt-in capture, JSON download, command allowlist view. |
| Two colourways | Graphite/Yellow and Retro/Orange keyboard renders (visual only). |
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
npm test        # protocol, safety allowlist, layout, effects
npm run lint    # oxlint
```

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

## How it works

The keyboard exposes a vendor HID collection used only for configuration:

```
Host (browser)                          AK820 Max Plus
┌───────────────┐   64-byte output      ┌──────────────────┐
│ AjazzKeyboard │ ────────────────────▶ │ vendor collection│
│  report ID 0  │   AA 55 CC 33 cmd …   │ 0xFF02 / 0x02    │
│               │ ◀──────────────────── │                  │
└───────────────┘   64-byte input       └──────────────────┘
        │             (status replies)
        ▼
┌───────────────┐   subscribe()   ┌──────────────┐
│ DeviceService │ ──────────────▶ │ React pages  │
│ state + loop  │                 │ Overview …   │
└───────────────┘                 └──────────────┘
```

- **Transport** (`src/services/ajazz.ts`): opens the device, serialises writes, waits for
  status replies, validates every packet, and enforces the command allowlist.
- **Device service** (`src/services/deviceService.ts`): owns connection state, status polling,
  saved profile, lighting/per-key/live operations and logging.
- **Pages** subscribe to the service and render; the canvas renderer is shared by the overview,
  painters, effect thumbnails and the live preview.

Data flow for a lighting change:

```
click effect → device.patchLighting() → validate → 0x07 packet → keyboard
                                            │
                                            └→ persist profile → re-render preview
```

### Project layout

```
src/
  components/   shell, keyboard canvas, previews, log viewer
  pages/        Overview, Lighting, Per-Key, Music, Shortcuts, Key map,
                Macros, Backup, Diagnostics, Settings
  services/     ajazz transport, device service
  lib/          key geometry, LED/effect frames, live animations
  types/        device model, key/usage/palette tables, WebHID typings
  debug/        opt-in local diagnostics capture
tests/          protocol/allowlist, layout, effects
docs/           PROTOCOL.md, SAFETY.md
```

---

## Protocol summary

Every packet is 64 bytes, report ID `0`, magic `AA 55 CC 33`, command at offset 4,
arguments from offset 5:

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

The full command table, LED map, custom/live sequences, status reply and the evidence level
for each command live in [`docs/PROTOCOL.md`](docs/PROTOCOL.md).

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
    "settings": { "sleep": 1, "response": 1, "fnSwitch": false },
    "colorway": "graphite"
  }
}
```

Import loads values into the browser. Nothing is sent until you press **Apply saved profile**.

---

## Self-hosting

### Docker

```sh
docker build -t openajazz-ak820 .
docker run --rm -p 8080:80 openajazz-ak820
# open http://localhost:8080
```

The image is a static nginx build. The included `docker/nginx.conf` sets security headers,
cache rules and SPA fallback.

### Vercel

The app is a static Vite build; no server functions are required.

```sh
npm run build
# deploy dist/ or connect the repository to Vercel
```

`vercel.json` is intentionally omitted: the default static build works. Add SPA rewrites only
if you introduce path-based routing (the app uses hash navigation).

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

## AI disclaimer

> **Note:** This project was 100% vibecoded. Nobody is forcing you to clone, run, or use it.
> If you have philosophical objections to vibecoded software, feel free to close this tab.

## License

MIT — see [`LICENSE`](LICENSE).

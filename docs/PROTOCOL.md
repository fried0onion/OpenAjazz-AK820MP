# AK820 Max Plus HID protocol

Recovered from the vendor driver and cross-checked against two independent reverse-engineering
projects:

- [`shrey715/openajazz`](https://github.com/shrey715/openajazz) — static analysis of
  `DeviceDriver.exe` v1.0.4.6 plus feature work.
- [`prasoondev/ajazz-linux`](https://github.com/prasoondev/ajazz-linux) — static analysis plus a
  published hardware test log (firmware `bcdDevice 0x0030`).

Confidence tags used below:

| Tag | Meaning |
| :--- | :--- |
| **Verified** | Exercised on a physical AK820 Max Plus; behaviour observed. |
| **Vendor** | Read from the vendor driver and sent by the vendor app; effect not independently measured. |
| **Static** | Read from vendor code, no published hardware confirmation. |
| **Unresolved** | The two references disagree. This app does not send it. |

This document describes **only** what `src/services/ajazz.ts` is allowed to send. Everything
outside the allowlist is described in the last section so future work can proceed carefully.

---

## Transport

| Item | Value | Confidence |
| :--- | :--- | :--- |
| Wired keyboard | `1A2C:A036` | Verified |
| 2.4 GHz receiver | `1A2C:8FFF` | Verified (status + lighting) |
| Configuration interface | HID collection `usagePage 0xFF02`, `usage 0x02` | Verified |
| Reports | 64-byte output + 64-byte input, **report ID 0** | Verified |
| Host → device | `sendReport(0, 64 bytes)` (hidraw: `write(0x00 + 64 bytes)`) | Verified |
| Device → host | HID input report; the first 4 bytes are the magic header | Verified |
| Flow control | Serialise writes; a reply-expecting request waits up to ~700 ms | Vendor timing (100 ms sleep + 500 ms read) |
| Typing interfaces | Never opened or written by this app | — |

The keyboard also exposes normal keyboard/mouse/consumer collections. They are separate from
the vendor configuration collection and are ignored.

### Framing

```
offset 0..3   AA 55 CC 33     magic
offset 4      command byte
offset 5..63  arguments, zero padded
```

The device echoes the command byte in replies. A reply may be duplicated shortly after it is
sent; readers should match by command and ignore stale input.

---

## Allowed commands

`SAFE_COMMANDS` in `src/services/ajazz.ts` contains exactly these bytes. The frame/custom
chunk ranges are also allowed:

| Cmd | Payload | Meaning | Confidence |
| :--- | :--- | :--- | :--- |
| `0x07` | `mode−1, brightness−1, speed−1, direction, colourIndex` | Set lighting | **Verified** |
| `0x09` | — | Begin live frame stream | **Verified** |
| `0x0B` | — | Prepare custom per-key mode | **Verified** |
| `0x0C` | `1..4` | Sleep timer: 5 / 15 / 30 min / never | Vendor |
| `0x0D` | `1..3` | Key response gear | Vendor |
| `0x0E` | — | Status query; reply carries battery + power | **Verified** |
| `0x10` | `0` / `1` | Fn switch | Vendor (no visible effect observed) |
| `0xF0–0xF5` | 54 bytes each | Live frame chunks (18 LEDs × RGB) | **Verified** |
| `0xF6–0xFB` | 54 bytes each | Stored custom-mode chunks | **Verified** |

No other command byte leaves the browser. `buildPacket()` throws for blocked commands, and the
transport checks again before `sendReport()`.

---

## Lighting — `0x07`

```
AA 55 CC 33 07 [mode−1] [brightness−1] [speed−1] [direction] [colourIndex]
```

- **Modes** come from the vendor layout `kb-k600t.xml`. The 16 enabled hardware effects are
  `1–9, 11, 12, 15–19`; `22`/`23` are host-driven; `24` is stored per-key custom.
- **Brightness** 1–5 maps to byte 0–4. Level 1 is dim, not off.
- **Speed** 1–5 maps to byte 0–4; higher is faster.
- **Direction**: `0` = left-to-right, `1` = right-to-left. Only meaningful on effects with the
  direction attribute.
- **Colour index**: `0` red, `1` green, `2` blue, `3` yellow, `4` magenta, `5` cyan,
  `6` white, `7` rainbow.
- The vendor `colorful` / `color_value` fields are **not** sent. Arbitrary RGB is only possible
  in per-key custom mode.
- There is **no read-back** command for lighting. The app stores the last value it sent locally.

### Effect table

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

Modes `4` (Ejection) and `12` (Scroll) are **reactive**: Ejection fires along the pressed key's
row, and Scroll sends the pressed key's column sideways. This is firmware behaviour, not a
missing animation. The app labels them “reacts to typing” and simulates presses in previews.

---

## Per-key custom colours — mode 24

Verified sequence:

1. `0x07` with `mode−1 = 0x17`, brightness 1–5.
2. `0x0B` (prepare).
3. Six packets `0xF6`…`0xFB`, 54 bytes each, with a 3 ms gap.
4. The six packets form a 324-byte buffer = **108 LEDs × (R, G, B)**.
5. LED index is the vendor layout's `key_index` (see `src/types/ajazz.ts`).

The firmware stores the map. There is no read-back; the app remembers what it sent.

There is no dedicated “lights off” command. An all-black custom map is used instead.

---

## Live frames — modes 22 / 23

Verified sequence:

1. `0x07` with mode 22 (music) or 23 (screen), brightness 5, speed 3.
2. `0x09` (begin stream; the vendor app waits for a reply that never arrives).
3. Repeated frames of `0xF0`…`0xF5`, 54 bytes each, same 108-LED layout.

Frames are **not** stored. The keyboard reverts to its stored effect when frames stop. The
reference hardware log reports smooth 20 fps for 120 s. This app targets 20 fps and restores
the stored lighting on stop.

---

## Status — `0x0E`

Reply:

```
AA 55 CC 33 0E [battery] [power] …
```

| Byte | Meaning |
| :--- | :--- |
| 5 | Battery percent; values > 100 are ignored (treated as unknown). |
| 6 | `0` no data / keyboard off, `1` charging, `2` on battery, `3` fully charged. |

The vendor app treats 1 and 3 as “charger connected”. This app polls every 5 s and treats
state `0` as “no keyboard behind this link” (relevant for the receiver).

**2.4 GHz ambiguity:** the receiver can report state `1` while the keyboard is on battery, so
`1` is not a reliable charging flag over RF. The app maps wireless `1`/`2` to “On battery”,
wireless `3` to “Fully charged”, and only shows the charging indicator on wired USB.

---

## Bluetooth battery (optional standard GATT)

The vendor config protocol is not available over Bluetooth. The web app separately offers an
optional **read-only** Web Bluetooth battery reader using the standard BLE Battery Service:

| Item | Value |
| :--- | :--- |
| Service | `0x180F` (`battery_service`) |
| Characteristic | `0x2A19` (`battery_level`) |
| Operations | `startNotifications()`, `readValue()` fallback |
| Validation | 1 byte; values > 100 ignored |
| Writes | None |
| Vendor / OTA services | Never accessed |

The app requests `acceptAllDevices: true` with `optionalServices: ['battery_service']` so
keyboards that do not advertise the service in their advertisement packet remain selectable.
The initial read can be stale; notifications are authoritative. Whether the AK820 Max Plus
exposes this service is hardware-dependent and not verified in the reference repos.

When Bluetooth is the only active connection, the web app enters **battery-only mode**: it forces
the Overview page and disables Lighting, Per-Key, Music, Backup and Settings. Bluetooth is never
used for RGB, remap, settings or firmware traffic.

## Settings

| Cmd | Values | Notes |
| :--- | :--- | :--- |
| `0x0C` | `1` 5 min, `2` 15 min, `3` 30 min, `4` never | Vendor combo box data is 1–4. Some tools use 0-based indexes; this app follows the vendor data. |
| `0x0D` | `1`, `2`, `3` | Key response gear. The vendor data is 1–3. Effect not independently measured. |
| `0x10` | `0` normal, `1` Fn | Published hardware tests saw no visible change. Labelled experimental in the UI. |

These are non-destructive settings, so they remain available. The UI states that the keyboard
cannot report them back.

---

## Key map and LED slots

The verified layout has **82 physical keys**. Each key has:

- a HID keyboard-page usage (`Fn` is the vendor code `0xAF`),
- an LED slot (`key_index`, 0–107),
- a row/column and a vendor UI rectangle.

Examples: `Esc = 0x29 / LED 15`, `A = 0x04 / LED 59`, `Space = 0x2C / LED 94`,
`Fn = 0xAF / LED 97`. The full table is in `src/types/ajazz.ts` and rendered on the Key map
page. The rotary knob has no addressable LED.

The per-key and live buffers always carry 108 slots; slots without a physical key stay black.

---

## Blocked commands (do not enable without hardware evidence)

| Cmd | What it is | Why it is blocked |
| :--- | :--- | :--- |
| `0x00–0x02` | Macro block, three 54-byte chunks | Documented from static analysis only; no hardware test. |
| `0x04` | Key assignment: `layer+1, source, target` | **Unresolved**: one source says target `0` restores the default, the other says the vendor never sends a default target. Remap is “experimental / hardware test pending” in ajazz-linux. |
| `0x08` | Restore defaults | Destructive; ajazz-linux deliberately does not expose it. |
| `0x0F` | Keymap batch / reset | Sources disagree: “reset key assignments” vs “begin keymap batch”. Sending it alone can leave keys unmapped until a full re-upload. |
| `0x0A` | Unknown | Sent by a vendor UI handler; semantics unknown. |
| — | Firmware update | Separate vendor updater; out of scope. |

The UI never exposes controls that would send these bytes. The Diagnostics page lists them as
blocked on purpose.

---

## How to add a command safely

1. Capture the exact packets from the vendor app for a known action (wired link, fresh state).
2. Confirm the action, its inverse and a reconnect/replug cycle on a real AK820 Max Plus.
3. Add the command byte to a **new** allowlist constant only after the hardware test.
4. Add argument validation before `buildPacket()`.
5. Add a unit test that proves blocked commands still throw.
6. Document the evidence level in this file and in `docs/SAFETY.md`.
7. Keep a recovery path: the keyboard's own `Fn + Space` hold (3–5 s) restores factory
   settings if a setting write goes wrong.

---

## References

- <https://github.com/shrey715/openajazz/blob/main/PROTOCOL.md>
- <https://github.com/prasoondev/ajazz-linux/blob/main/docs/PROTOCOL.md>
- <https://github.com/prasoondev/ajazz-linux/blob/main/docs/hw-test-log.jsonl>
- <https://github.com/prasoondev/ajazz-linux/blob/main/docs/REPORT.md>

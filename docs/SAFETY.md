# Safety model

The AK820 Max Plus is a real USB device with persistent settings. A malformed vendor packet
can change key behaviour or, in the worst case, make the keyboard need a recovery cycle. This
document explains how the app avoids that.

## Design invariants

1. **Device identity is checked twice.**
   - WebHID filters require VID `0x1A2C` and PID `0xA036` or `0x8FFF`.
   - `AjazzKeyboard.assertSupportedDevice()` re-checks the VID/PID and requires the vendor
     collection `0xFF02/0x02` before the device is opened.
2. **The command set is an allowlist.**
   - `SAFE_COMMANDS` contains only `0x07`, `0x09`, `0x0B`, `0x0C`, `0x0D`, `0x0E`, `0x10`.
   - Only `0xF0–0xFB` are allowed as frame/custom chunk bytes.
   - `send()`, `write()` and `buildPacket()` all reject anything else before I/O.
3. **Arguments are validated.**
   - Lighting mode must be one of the 19 documented modes.
   - Brightness and speed are 1–5; direction is 0/1; palette index is 0–7.
   - LED slots are 0–107; colours must be `#RRGGBB`; every byte is 0–255.
   - Payloads longer than 59 bytes are rejected, not truncated.
4. **Destructive operations are absent.**
   - There is no firmware path.
   - There is no factory reset (`0x08`), keymap reset (`0x0F`), key remap (`0x04`) or macro
     write (`0x00–0x02`) anywhere in the build.
   - The Backup page’s “Clear local profile” only wipes `localStorage`; it does not talk to the
     keyboard.
5. **Live streaming is cancelled safely.**
   - Leaving the Music page or pressing Stop cancels the frame loop and re-applies the stored
     lighting (or the stored per-key map). The keyboard also reverts on its own when frames
     stop.
6. **Bluetooth battery is read-only.**
   - Web Bluetooth is used only for the standard Battery Service (`0x180F` / `0x2A19`).
   - Only `startNotifications()` and `readValue()` are called; no writes and no vendor/OTA
     services are accessed.
   - Bluetooth-only connections force battery-only mode and disable every write-capable UI
     section.
7. **Diagnostics stay local.**
   - Capture is opt-in, stored in the tab’s memory, capped at 1000 entries, and only downloaded
     when the user asks.
   - The packet log is capped at 800 lines.

## What the app will never do

- Flash, erase or update firmware.
- Send a factory reset or a keymap batch/reset.
- Write key assignments or macros.
- Open, read or write the keyboard’s typing interfaces.
- Write to any Bluetooth characteristic or access proprietary BLE/OTA services.
- Upload logs, audio or configuration anywhere.

## If something looks wrong

| Symptom | Action |
| :--- | :--- |
| Lighting stopped changing | Press a firmware lighting shortcut (`Fn + \` or `Fn + X`) or reconnect. |
| Keys behave unexpectedly after using another tool | Use the keyboard’s own `Fn + Space` hold (3–5 s) to restore factory settings, then re-pair. This app never sends that command. |
| Device not listed | Check the cable/receiver, close other configurators, replug, and confirm the udev rule on Linux. |
| Browser says the device is busy | Close the vendor software or any other WebHID tab, then reconnect. |
| Status shows “no reply” | The keyboard may be asleep or switched off; wake it and press Refresh status. |

## Reporting a problem

1. Open **Diagnostics**.
2. Press **Start capture**.
3. Reproduce the issue for a few seconds.
4. Press **Stop capture**, then **Download JSON**.
5. Review the file (it can contain raw HID bytes) before attaching it to an issue.

## Enabling a new command

Follow the checklist in [`PROTOCOL.md`](PROTOCOL.md#how-to-add-a-command-safely). In short:
capture vendor packets, verify the action and its inverse on hardware, add validation and
tests, and keep a recovery path. Until then, the feature stays read-only.

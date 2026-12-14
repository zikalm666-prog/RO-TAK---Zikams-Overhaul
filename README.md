cat << 'EOF' > README.md
# RO-TAK // Zikam's Tactical Overhaul

> **Full ATAK-inspired C2 UI Overhaul, Tactical Mechanics Add-On & Desktop Overlay App for [Banana's RO-TAK](https://ro-tak.vercel.app/).**

This project injects a renewew command & control interface directly on top of the official **RO-TAK** web app (`https://ro-tak.vercel.app/`) via a self-updating Userscript—or runs standalone as a transparent **Electron Desktop Overlay**—while preserving full multiplayer room compatibility with vanilla RO-TAK users.

### Live Tactical Operations & Enhanced Compass Rangefinder
Dragging the **Compass** tool displays live **Azimuth (`°`)**, **Target 8-Digit MGRS**, and **Real Distance (`m` / `km`)** directly over the line of sight, paired with real-time bottom-right **MGRS / HDG / RNG** telemetry and a dynamic zoom scale bar.

![Tactical Operations & Compass Rangefinder](screenshots/SC3.png)

---

## Quick Installation

### Option A: Browser Userscript (1-Click Web Add-On)
1. Install a Userscript manager in your browser:
   * **Chrome / Edge / Brave:** [Tampermonkey](https://chromewebstore.google.com/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo?hl=es) or [Violentmonkey](https://chromewebstore.google.com/detail/violentmonkey/jinjaccalgkegednnccohejagnlnfdag?pli=)
   * **Firefox:** [Tampermonkey](https://addons.mozilla.org/es-CL/firefox/addon/tampermonkey/) or [Violentmonkey](https://addons.mozilla.org/en-US/firefox/addon/violentmonkey/)
2. Click the direct install link below and press **Install**:
   * **[Install RO-TAK Tactical Overhaul (`zikam-rotak-overhaul.user.js`)](https://raw.githubusercontent.com/zikalm666-prog/RO-TAK---Zikams-Overhaul/main/zikam-rotak-overhaul.user.js)**
3. Open **[https://ro-tak.vercel.app/](https://ro-tak.vercel.app/)** (or refresh if already open). The userscript pairs `index.html`, `overhaul.css`, `overhaul.js`, `milsymbol.js`, `symdata.js`, `supabase.js`, and custom assets directly from the pinned release ref and caches them in IndexedDB with automatic **Offline Mode** fallback if GitHub is unreachable.

**Userscript Debug URL Parameters** (append to `https://ro-tak.vercel.app/`):
* `?rotak=off` — Disable the overhaul and run the original vanilla RO-TAK.
* `?rotak=cache` — Skip GitHub sync and boot from the last good cached build.
* `?rotak=reset` — Clear cached builds and cached maps, then reload everything.

### Option B: Desktop Overlay App (Windows & macOS)
Download the latest pre-built installer from **[GitHub Releases](https://github.com/zikalm666-prog/RO-TAK---Zikams-Overhaul/releases/latest)**:
* **Windows (Installer — recommended, auto-updates):** `RO-TAK Overhaul Setup X.Y.Z.exe`
* **Windows (Portable — no install required):** `RO-TAK Overhaul.exe`
* **macOS:** `.dmg` (`arm64` for Apple Silicon / standard `.dmg` for Intel)
* **Verification:** `SHA256SUMS.txt` is attached to every release.

> **Note:** Desktop binaries are unsigned, so Windows SmartScreen or macOS Gatekeeper may show a warning on first launch (*More info → Run anyway* on Windows).

---

## Interface Showcase

### 1. Full C2 HUD & Sidebar Controls
monospace C2 header, top-right tool dock, center reticle, dynamic zoom scale bar, and live **MGRS / HDG / RNG** telemetry.
* **Dual Clock (Local + UTC Zulu):** Live local time with UTC Zulu (`HH:MM:SSZ`) underneath. Click the clock anytime to copy formatted **Military DTG** (`DDHHMMZ MON YY`) to your clipboard.
* **Stealth Audio & G-Shock Chime:** Synthesized top-of-the-hour chime and tactical ping audio via Web Audio API, with a one-click **Stealth Audio Mute** button (`#audioTog`).
* **MGRS Grid Toggle:** One-click toggle button (`#gridTog`) next to the compass and `G` hotkey to show or hide MGRS grid lines on the fly.
* **Operation Clock (`OP CLOCK`):** Room-synchronized mission stopwatch in the Timers tab with a live HUD status chip (`OP 00:00:00`) and Host-only reset protection.
* **2-Point Meter Calibration & JSON I/O:** Calibrate real-world map distances (`Calibrate meters`) and export/import both MGRS grid calibration and meter scale (`rotak-calibration.json`) directly from the `≡` menu.

![Full C2 HUD & Sidebar](screenshots/SC2.png)

### 2. Guided Tactical Reports (9-Line, SALUTE, CFF, SITREP) & Native Maps
* **Didactic Reports Drawer (`Tab`):** Built-in tactical field guide with line-by-line explanations, one-click map grid picking, and formatted clipboard export for **MEDEVAC 9-Line**, **CAS 9-Line**, **SALUTE**, **Call For Fire (CFF)**, and **SITREP**.
* **`PING TGT` Target Broadcast:** Drop a high-visibility animated target marker on the map from any report's MGRS coordinate (synced to your room via Supabase broadcast, complete with off-screen directional indicator arrows).
* **Mission Scratchpad (`NOTES`):** Auto-saved scratchpad with quick templates (`+ FREQS` PACE comms plan, `+ OBJ`, `+ BRIEF`, `+ MGRS`) and a live **Discord character counter** (`2K` / `4K Nitro` toggle).
* **Native Map Selector & Sawang Presets:** Load full-resolution maps (**SAWANG 15K** & **RONOGRAD 16K**) with download progress HUD directly from the `≡` menu, alongside upcoming Sawang Intel Presets (`[WIP]`).

| MEDEVAC 9-Line Guide | CAS 9-Line Guide | Native Maps & Presets |
| :---: | :---: | :---: |
| ![MEDEVAC 9-Line](screenshots/SC4.png) | ![CAS 9-Line](screenshots/SC5.png) | ![Menu Maps & Presets](screenshots/SC6.png) |

---

## Key Mechanics & Controls

* **Right-Click ATAK Radial Menu:** Tap `Right-Click` anywhere on the map to deploy the 7-wedge radial wheel (`SYM`, `WP`, `MEAS`, `PING`, `DRAW`, `ERASE`, and contextual `VIEW` / `OBJ` item actions). Hold `Right-Click + Drag`, `Middle-Click + Drag`, or `Space + Drag` to pan smoothly.
* **Tactical Sub-Pings & `TIC` Alert:** Expand `PING` in the radial menu (or use the bottom ping bar) for **Observe**, **Attack**, **Defend**, **Move**, and high-priority **TIC (Troops In Contact)** alerts with distinct audio/visual pulses.
* **Route Summary & Connector ETAs:** Live **Route Summary** panel lists connector legs (`MGRS -> MGRS`, distance, and `°T` bearing). Hovering or drawing connectors displays leg distance, chained route distance, and travel **ETAs** (`FOOT`, `VEH`, `HELO`) when meter scale is calibrated.
* **Squad ORBAT Drawer (`O`):** Collapsible left-edge drawer displaying connected players with customizable **Callsign**, **Squad**, and **Role** (with Host override for all room players, including vanilla RO-TAK users).
* **One-Click MGRS Copy (`Ctrl + Click`):** Hold `Ctrl` and left-click any calibrated point on the map to copy its exact 8-digit MGRS coordinate.
* **Didactic NATO Symbol Builder:** Visible inline descriptions and examples for MIL-STD-2525D / APP-6D fields.
* **`OVERHAUL // SYSTEM` Panel (`≡` Menu):** Displays active build version, runtime mode (`USERSCRIPT` / `DESKTOP`), live cache usage, a one-click cache clear action (`Clear map / build cache`), and a quick button to reopen in vanilla RO-TAK (`Open in vanilla RO-TAK`).

See [`CONTROLS.md`](CONTROLS.md) for the complete canvas & editing reference.

| Action | Shortcut / Input |
| :--- | :--- |
| **Deploy ATAK Radial Menu** | `Right-Click` (tap) on map |
| **Temporary Pan Map** | Hold `Space` + `Drag` (or `Right / Middle Drag`) |
| **Quick Tool Hotkeys (1–9)** | `1`/`V` Move, `2`/`B` Pen, `3`/`T` Text, `4`/`N` Numbers, `5`/`W` Waypoints, `6`/`S` Symbols, `7`/`M` Compass, `8`/`P` Ping, `9`/`E` Eraser |
| **Toggle MGRS Grid / Numbers `#`** | `G` / `H` |
| **Center Map / Reset North-Up** | `F` / `0` (or click top-left **Compass**) |
| **Rotate Map ±15°** | `[` / `]` (or `Alt + Scroll`) |
| **Toggle Reports Drawer / Squad ORBAT** | `Tab` / `O` |
| **Copy Military DTG** | `Click` on Top-Left Clock (`#clock`) |
| **Copy 8-Digit MGRS** | `Ctrl + Left-Click` on map |
| **Undo / Paste Map** | `Ctrl + Z` / `Ctrl + V` |
| **Delete Selected / Close Menus** | `Delete` / `Esc` |

---

## Desktop Overlay App (`desktop/`)

The Electron overlay wraps the overhaul with an automatic GitHub Release update support (auto-install on Windows via `electron-updater`; update notifications on macOS). It boots straight into the C2 HUD inside the phone bezel.

Heavy 15K/16K maps are excluded from the installer binary, downloaded on demand, and cached locally via IPC (`userData/maps-cache`), manageable from the **`OVERHAUL // SYSTEM`** panel in the `≡` menu.

Run locally from source:
```bash
npm --prefix desktop install
npm run desktop:dev
```
(`desktop:dev` automatically runs `npm run desktop:sync` to sync runtime assets and version from root into `desktop/` before launching Electron.)

| Overlay Action | Shortcut (`Mod` = `Ctrl` on Win / `Cmd` on macOS) |
| :--- | :--- |
| **Toggle Click-Through Lock** | `Mod+Shift+A` |
| **Show / Hide Overlay** | `Mod+Shift+H` |
| **Scale Overlay** | `Mod+Shift+Up` / `Mod+Shift+Down` |
| **Adjust Opacity** | `Mod+Shift+Left` / `Mod+Shift+Right` |
| **Quit Overlay** | `Mod+Shift+Q` |
| **Reposition Window** | Drag the frame or header |

### Maintainer Scripts
* `npm run desktop:sync` — Sync root runtime assets & version into `desktop/` (excluding heavy 15K/16K maps).
* `npm run sync:check` — Check upstream [`rice-evans/RO-TAK`](https://github.com/rice-evans/RO-TAK) for code/asset drift (also runs weekly via GitHub Actions).

---

## Credits & Attribution

* **Original Project:** [Banana's RO-TAK](https://github.com/rice-evans/RO-TAK) by **rice-evans** (MIT License).
* **UI Overhaul, Tactical Mechanics & Desktop App:** **Zikam** (`@zikaalm` on Discord).
EOF
# RO-TAK // Zikam's Tactical Overhaul (Add-On)

> **Full ATAK-inspired C2 UI Overhaul & Tactical Mechanics Add-On for [Banana's RO-TAK](https://ro-tak.vercel.app/).**

This add-on injects a cleaner **Android Team Awareness Kit (ATAK)** command & control interface directly on top of the official **RO-TAK** web app (`https://ro-tak.vercel.app/`), preserving full multiplayer room compatibility with the base version while upgrading the HUD, navigation, and tactical tools.

### Live Tactical Operations & Enhanced Compass Rangefinder
Dragging the **Compass** tool displays live **Azimuth (`°`)**, **Target 8-Digit MGRS**, and **Real Distance (`m` / `km`)** directly over the line of sight, paired with real-time bottom-right telemetry.

![Tactical Operations & Compass Rangefinder](screenshots/SC3.png)

---

## Quick Installation (1-Click Add-On)

1. Install a Userscript manager in your browser:
   * **Chrome / Edge / Brave:** [Tampermonkey](https://chromewebstore.google.com/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo?hl=es) or [Violentmonkey](https://chromewebstore.google.com/detail/violentmonkey/jinjaccalgkegednnccohejagnlnfdag?pli=)
   * **Firefox:** [Tampermonkey](https://addons.mozilla.org/es-CL/firefox/addon/tampermonkey/) or [Violentmonkey](https://addons.mozilla.org/en-US/firefox/addon/violentmonkey/)
2. Click the direct install link below and press **Install**:
   * **[Install RO-TAK Tactical Overhaul (`zikam-rotak-overhaul.user.js`)](https://raw.githubusercontent.com/zikalm666-prog/RO-TAK---Zikams-Overhaul/main/zikam-rotak-overhaul.user.js)**
3. Open **[https://ro-tak.vercel.app/](https://ro-tak.vercel.app/)** (or refresh if already open). The overhaul loads automatically and stays up to date via GitHub.

---

## Interface Showcase

### 1. Custom Tactical Landing Screen
Topographic backdrop with author attribution (`@zikaalm`), custom tactical icons, and repository switcher.

![Custom Tactical Landing](screenshots/SC1.png)

### 2. Full C2 HUD & Sidebar Controls
Sharp monospace C2 header, top-right tool dock, center reticle, dynamic zoom scale bar, and live **MGRS / HDG / RNG** telemetry.
* **Dual Clock (Local + UTC Zulu):** Live local time with UTC Zulu (`HH:MM:SSZ`) underneath. Click the clock anytime to copy formatted **Military DTG** (`DDHHMMZ MON YY`) directly to your clipboard.
* **Stealth Audio & G-Shock Chime:** Hourly top-of-the-hour chime synthesized via Web Audio API, with a one-click **Stealth Audio Mute** button (`#audioTog`).
* **MGRS Grid Toggle:** One click toggle button next to compass and `G` hotkey to show or hide MGRS grid lines on the fly.
* **Operation Clock (`OP CLOCK`):** Synchronized mission stopwatch in the Timers tab with live HUD status chip (`OP 00:00:00`) and Host-only reset protection.

![Full C2 HUD & Sidebar](screenshots/SC2.png)

### 3. Guided 9-Line MEDEVAC / CAS & Native Map Loader
* **Didactic 9-Line Drawer:** Built-in tactical field guide explaining every line of **MEDEVAC** and **CAS** requests with one-click map grid picking and formatted clipboard export.
* **Native Map Selector & Sawang Presets `[WIP]`:** Load full-resolution maps (**Sawang 15K** & **Ronograd 16K**) and 2-point MGRS/meter calibrations straight from the `≡` menu.

| MEDEVAC 9-Line Guide | CAS 9-Line Guide | Native Maps & Presets |
| :---: | :---: | :---: |
| ![MEDEVAC 9-Line](screenshots/SC4.png) | ![CAS 9-Line](screenshots/SC5.png) | ![Menu Maps & Presets](screenshots/SC6.png) |

---

## Key Mechanics & Controls

* **Right-Click ATAK Radial Menu:** Tap `Right-Click` anywhere on the map to deploy the contextual radial wheel (`Symbols`, `Waypoints & Tags`, `Compass`, `Ping` + 4 Tactical Sub-Pings & `TIC`, `Draw & Text`, `Eraser`, `OBJ/VIEW`). Hold `Right-Click + Drag` or hold `Space + Drag` to pan smoothly.
* **Squad ORBAT Drawer (`O`):** Collapsible left-edge drawer displaying connected players with customizable **Callsign**, **Squad**, and **Role** (with Host override for all room players, including vanilla RO-TAK users).
* **One-Click MGRS Copy (`Ctrl + Click`):** Hold `Ctrl` and left-click any calibrated point on the map to copy its exact 8-digit MGRS coordinate to your clipboard.
* **Enhanced Compass & Rangefinder:** Dragging the compass displays **Azimuth (`°`)**, **Target 8-Digit MGRS**, and **Real Distance (`m` / `km`)** in real time.
* **Didactic NATO Symbol Builder:** Visible inline descriptions and examples for MIL-STD-2525D / APP-6D fields.

| Action | Shortcut / Input |
| :--- | :--- |
| **Deploy ATAK Radial Menu** | `Right-Click` (tap) on map |
| **Temporary Pan Map** | Hold `Space` + `Drag` (or `Right / Middle Drag`) |
| **Quick Tool Hotkeys (1–9)** | `1`/`V` Move, `2`/`B` Pen, `3`/`T` Text, `4`/`N` Numbers, `5`/`W` Waypoints, `6`/`S` Symbols, `7`/`M` Compass, `8`/`P` Ping, `9`/`E` Eraser |
| **Toggle MGRS Grid / Numbers `#`** | `G` / `H` |
| **Center Map / Reset North-Up** | `F` / `0` (or click top-left **Compass**) |
| **Rotate Map ±15°** | `[` / `]` (or `Alt + Scroll`) |
| **Toggle 9-Line / Squad ORBAT** | `Tab` / `O` |
| **Copy Military DTG** | `Click` on Top-Left Clock (`#clock`) |
| **Copy 8-Digit MGRS** | `Ctrl + Left-Click` on map |
| **Undo / Paste Map** | `Ctrl + Z` / `Ctrl + V` |
| **Delete Selected / Close Menus** | `Delete` / `Esc` |

---

## Desktop Overlay App (`desktop/`)

Run locally from source:
```bash
npm --prefix desktop install
npm run desktop:dev
```
Overlay shortcuts: `Ctrl/Cmd+Shift+A` (click-through lock), `H` (hide/show), `Up/Down` (scale), `Left/Right` (opacity), `Q` (quit). Heavy 15K/16K maps are downloaded on demand and cached locally via IPC (`OVERHAUL // SYSTEM` panel in menu `≡`).

---

## Credits & Attribution

* **Original Project:** [Banana's RO-TAK](https://github.com/rice-evans/RO-TAK) by **rice-evans** (MIT License).
* **UI Overhaul & Add-On Mechanics:** **Zikam** (`@zikaalm` on Discord).
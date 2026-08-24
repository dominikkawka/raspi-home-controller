# Pi Dashboard 🍇

Kiosk dashboard for a Raspberry Pi 4 (4 GB) with a 1024×600 touchscreen.
Weather, live clock with sunrise/sunset, system stats with power-draw estimates
(solar battery-sizing groundwork), app shortcuts, automatic night dimming /
overnight screen sleep, a settings menu with manual brightness control, and
user-created custom themes.

## Features

- **Weather** — OpenWeatherMap current conditions for your location
- **Clock** — live time + day/date + sunrise & sunset times (computed locally)
- **System** — CPU temp/load, RAM, disk, network, uptime, estimated power draw,
  daily Wh accumulation
- **Apps launcher** — configurable touch-friendly shortcut tiles
- **Auto night mode** — in Auto the whole UI is a continuous "sky gradient":
  deep navy at night, warm amber that peaks at sunrise/sunset, daylight neutral
  by day (driven by the sun's altitude). Screen dims after sunset and sleeps
  overnight; tap to wake. Manual Light/Dark modes remain available, alongside
  any custom themes you've created.
- **Settings menu** — the top-bar hamburger opens a slide-in drawer with an
  Auto/Manual brightness switch and slider (the manual level is held by the
  night scheduler; overnight screen sleep still runs), a link to the theme
  editor, and room for future settings sections.
- **Custom themes** — create your own palettes on the Themes page (`/#/themes`):
  give each a unique name, pick all 8 UI colors (color picker + hex input) with
  a live mini-dashboard preview, then save it straight into the top-bar theme
  cycle (Auto → Light → Dark → your themes). Edit or delete them anytime;
  deleting the active theme falls back to Auto automatically.

## Structure

```
src/                  React + Vite + Chakra UI frontend
  App.tsx             router shell: dashboard (/) + theme manager (/themes)
  components/         one file per dashboard card (+ settingsDrawer,
                      themeManagerPage)
  hooks/              useThemeMode, useNightDimmer, useManualBrightness,
                      useCustomThemes
  lib/                API client, palette helpers, sun calculations
server/               companion API (Express, TypeScript)
shared/api-types.ts   API contract shared by both sides
```

Routing uses hash URLs (`/#/themes`), so the statically served production
build needs no server-side fallback route. Settings and custom themes persist
in the browser's `localStorage` under `dashboard.*` keys.

## Prerequisites

- Node.js ≥ 20 (developed on 22) — `node -v`
- npm (ships with Node)
- On the Pi: Raspberry Pi OS (Bookworm recommended). For display sleep you'll
  use `vcgencmd`, which is already present.

## Setup (fresh machine)

Dependencies are declared in `package.json` and pinned in `package-lock.json` —
that pair *is* this project's dependency manifest (npm's equivalent of Python's
requirements.txt), so there is nothing else to maintain:

```sh
git clone <your-repo-url> raspi-home-controller   # or copy the folder
cd raspi-home-controller
npm ci          # clean install, exactly what's locked — use this on the Pi
# npm install   # alternative: resolves fresh versions within package.json ranges
```

### Environment variables

Create a `.env` in the project root (already gitignored):

```sh
cp .env .env.local 2>/dev/null || cat > .env <<'EOF'
VITE_WEATHER_API_KEY=<your-openweathermap-api-key>
VITE_WEATHER_LOCATION=Waterford,IE
EOF
```

| Variable | Required | Purpose |
|---|---|---|
| `VITE_WEATHER_API_KEY` | yes | free key from openweathermap.org |
| `VITE_WEATHER_LOCATION` | no | `City,CountryCode` — defaults to `Waterford,IE` |

> Never commit real keys. `.env` is ignored by git as of this writing — if it
> was ever committed historically, rotate the key at openweathermap.org.

## Development

Two processes in two terminals:

```sh
npm run dev            # Vite dev server on :5173, proxies /api → :8787
npm run dev:server     # companion API with auto-reload on :8787
```

Other scripts:

```sh
npm run build              # type-check frontend + production build to dist/
npm run typecheck:server   # type-check server/
npm run lint
```

## Production on the Pi

The companion API serves the built dashboard, so one process runs everything:

```sh
npm ci && npm run build
npm run start:server    # dashboard now at http://<pi-ip>:8787
```

Point the kiosk browser at `http://localhost:8787`.

### systemd unit (auto-start the API)

`/etc/systemd/system/raspi-api.service` (adjust `WorkingDirectory` and `User`):

```ini
[Unit]
Description=Pi dashboard companion API
After=network-online.target

[Service]
WorkingDirectory=/home/pi/raspi-home-controller
ExecStart=/usr/bin/npx tsx server/index.ts
Restart=on-failure
User=pi

[Install]
WantedBy=multi-user.target
```

```sh
sudo systemctl daemon-reload
sudo systemctl enable --now raspi-api
journalctl -u raspi-api -f        # watch it; boot log prints display capabilities
```

### Kiosk browser auto-start

Raspberry Pi OS Bookworm boots into labwc (Wayland). Create
`~/.config/labwc-autostart` containing:

```sh
chromium-browser --kiosk --noerrdialogs --disable-infobars \
  --check-for-update-interval=31536000 http://localhost:8787 &
```

On X11-based systems (Bullseye and earlier) use
`~/.config/lxsession/LXDE-pi/autostart` instead:

```sh
@chromium-browser --kiosk --noerrdialogs --disable-infobars http://localhost:8787
```

Also disable screen blanking in `raspi-config` (Display Options) so the OS
doesn't fight the dashboard's own sleep schedule.

## Display control notes

Capabilities are probed once at boot and logged; the frontend adapts
automatically.

- **Brightness** — tried in order: `/sys/class/backlight/*` (official RPi
  panel), then `ddcutil` (HDMI monitors supporting DDC/CI). Budget HDMI panels
  like many Elecrow models lack DDC/CI — in that case night dimming falls back
  to a CSS overlay automatically. Install via `sudo apt install ddcutil`; the
  service user needs access to `/dev/i2c-*` (usually the `i2c` group). A manual
  level set in the settings drawer overrides the day/night schedule until Auto
  is switched back on (on panels without hardware control the slider is inert;
  the UI says so).
- **Overnight screen sleep** — uses `vcgencmd display_power`, works on any HDMI
  display. Default window 23:30–07:00; tune the constants at the top of
  `src/hooks/useNightDimmer.ts`. Tap the screen to wake; sleep runs regardless
  of whether brightness is on Auto or Manual.

## Power monitoring (solar groundwork)

Current wattage is an estimate (~2.2 W idle + load model; Pi board only — the
display and peripherals aren't included). Daily Wh accumulates per calendar day
in the browser. For real numbers, wire an INA219/INA260 breakout onto the Pi's
5 V input rail via I²C and implement `server/power/ina219.ts` — the UI switches
to sensor readings without any other changes. Size your battery bank from the
accumulated daily Wh × autonomy days, plus ~30 % headroom.

## Troubleshooting

| Symptom | Fix |
|---|---|
| Stats card says "Companion API offline" | start `npm run start:server` (or check `systemctl status raspi-api`) |
| Weather stuck on fallback values | missing/invalid `VITE_WEATHER_API_KEY`, or no internet |
| Theme button "does nothing" | it's cycling Auto → Light → Dark → your saved custom themes; the label shows the current mode |
| Brightness slider does nothing | panel lacks hardware control (sysfs/ddcutil) — the drawer notes this; night dimming uses the CSS overlay instead |
| Custom theme looks wrong after saving | check text colors against your background in the editor's live preview; contrast issues show up there first |
| Screen doesn't sleep | `vcgencmd display_power` probe failed — check `journalctl -u raspi-api` boot log |

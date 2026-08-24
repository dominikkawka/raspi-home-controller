# AGENTS.md

Guidance for AI coding agents working in this repository. Read this before
making changes; keep it up to date when conventions change.

## Project Overview

**Pi Dashboard 🍇** — a kiosk dashboard for a Raspberry Pi 4 with a 1024×600
touchscreen. Shows weather, a live clock with sunrise/sunset, system stats
with power-draw estimates, app shortcuts, and automatic night dimming /
overnight screen sleep. The UI targets that fixed low-res touch panel, so
keep hit-targets large and layouts compact.

## Tech Stack

| Layer     | Technology                                              |
|-----------|---------------------------------------------------------|
| Frontend  | React 19 + TypeScript, Vite 8, **Chakra UI v3**         |
| Icons     | `react-icons` (Fa/Si sets)                              |
| Backend   | Express 5 (TypeScript), run via `tsx`                   |
| Shared    | `shared/api-types.ts` — API contract used by both sides |
| Sun math  | `suncalc` (drives auto palette & night dimming)         |

Chakra UI is **v3**: components are namespaced (`Drawer.Root`, `Slider.Root`,
`Switch.Root`, …) and event handlers receive details objects
(`onCheckedChange={(d) => d.checked}`, `onValueChange={(d) => d.value}`).
Do not use Chakra v2 patterns (`useDisclosure` still exists; v2-style props
like `isChecked` do not). Verify component APIs against
`node_modules/@chakra-ui/react/dist/types/components/` when unsure.

## Commands

```sh
npm run dev              # Vite dev server :5173 (proxies /api → :8787)
npm run dev:server       # companion API on :8787 with auto-reload
npm run build            # tsc -b && vite build → dist/
npm run start:server     # production: one process serves API + dist/ on :8787
npm run lint             # eslint .
npm run typecheck:server # server-only tsconfig check
```

Development needs both processes running (`dev` + `dev:server`). The frontend
degrades gracefully without the API (hooks catch fetch errors).

## Architecture

```
index.html              Vite entry → src/main.tsx
src/
  main.tsx              React root + ChakraProvider (default theme)
  App.tsx               Router shell (HashRouter): owns ALL shared state
                        (theme mode, brightness, night dimmer, custom themes),
                        renders dashboard (/) + theme manager (/themes) and
                        the night-dim overlay
  components/           One file per dashboard card (+ settingsDrawer,
                        themeManagerPage)
  hooks/                useThemeMode, useNightDimmer, useManualBrightness,
                        useCustomThemes
  lib/
    api.ts              Typed fetch client — the ONLY place calling /api/*
    palette.ts          DashboardPalette type + sun-driven sky gradient
    sun.ts              Lat/long constants (Waterford, IE)
server/
  index.ts              Express app: /api/* + static dist/ in production
  display.ts            Hardware brightness/sleep backends (sysfs/ddcutil/vcgencmd)
  stats.ts              System stats collection
shared/api-types.ts     Request/response types shared by client & server
```

Routing uses **HashRouter** (react-router-dom v7): `/` = dashboard,
`/themes` = custom-theme editor. Hash URLs work with the statically served
`dist/` without any Express SPA-fallback config — don't switch to
BrowserRouter unless you also add a catch-all route on the server.

## Conventions

### Styling — palette prop drilling

Cards receive a `DashboardPalette` object as a `palette` prop and use raw
color values (`palette.cardBg`, `palette.textPrimary`, …). Do NOT introduce
Chakra theme tokens or CSS files for theming. In Auto mode the whole palette
interpolates between NIGHT/GOLDEN/DAY keyframes by sun altitude and refreshes
every minute — new UI must look right across all three keyframes.

Card pattern: `Flex` column, `borderRadius="xl"`, `boxShadow="md"`,
icon+title header row.

### State & persistence

- Settings/preferences persist to `localStorage` under keys prefixed
  `dashboard.` (e.g. `dashboard.theme-mode`, `dashboard.brightness`,
  `dashboard.custom-themes`).
- Follow the hook shape of `src/hooks/useThemeMode.ts`: read-once initializer
  function, `useEffect` write-back, tolerant parsing with defaults.
- A settings value owned by more than one consumer lives in **one** hook
  instance at the top (`App.tsx` → `DashboardShell`) and is passed down by
  props — never call the same settings hook twice in different components
  (two state copies drift apart even though they share a storage key).
- New settings UI goes into `src/components/settingsDrawer.tsx` as a new
  section inside the drawer (opened from the top-bar hamburger button).

### Theming modes & custom themes

`ThemeMode = 'auto' | 'light' | 'dark' | \`custom:${id}\``. The cycler walks
auto → light → dark → every saved custom theme. Custom themes are raw
8-slot palettes (`PaletteColors`); `isDark` is always derived via
`paletteFromColors()` — never stored. If the selected custom theme is
deleted, `useThemeMode` resolves to auto and self-heals localStorage (no
setState-in-effect fallbacks — derive during render instead; the react-hooks
eslint rules here reject synchronous setState in effects).

The `CustomTheme` schema is deliberately forward-compatible: the localStorage
parser validates required fields but **preserves unknown extra properties**,
so future theme features (gradient stops, per-card color overrides) can be
added to the stored shape without any migration. Extend `CustomTheme` in
`useCustomThemes.ts` rather than inventing parallel storage keys.

### Brightness / night dimming interplay

`useNightDimmer(enabled, { manualBrightness })` is the **single writer** of
hardware brightness on a schedule tick (every 30 s):

- `manualBrightness: null` → day/night schedule (35 % evening, 100 % day) or
  CSS overlay fallback when the panel has no hardware control.
- numeric value → holds that fixed level; overnight screen sleep/wake still
  runs regardless.
- The manual level is kept in a ref so slider drags don't restart the
  scheduler; `settingsDrawer` pushes the API directly on drag end for instant
  feedback. Keep it this way — pushing per drag-step floods slow backends
  (`ddcutil` over i2c).

### Server / API

- All endpoints under `/api/*`; add request/response shapes to
  `shared/api-types.ts` first, then implement in `server/`, then consume via
  a typed wrapper in `src/lib/api.ts`.
- Display endpoints return 501 when hardware support is missing — clients
  must treat failures as non-fatal (kiosk keeps working).

### Documentation

- Any user-facing change (new feature, setting, page, or behavior change)
  must be reflected in `README.md`: the Features list, the Structure map
  (new files/hooks), Display control notes or Troubleshooting rows if
  applicable. Treat README drift like broken code.
- Workflow/convention changes go here in `AGENTS.md` instead — README
  explains what the app does, AGENTS.md explains how agents work on it.
- Both files share some content (hook/file lists); when you touch one,
  check the other still matches.

### Code style

- camelCase filenames for modules/components (`settingsDrawer.tsx`).
- Existing code carries explanatory comments and JSDoc on hooks — match that,
  but don't narrate obvious code.
- No test framework is configured; don't add tests ad hoc without asking.

## Gotchas

- `src/index.css` and `src/App.css` are leftover Vite-template dead code,
  not imported anywhere.
- `.env` holds `VITE_WEATHER_API_KEY` / `VITE_WEATHER_LOCATION` and is
  gitignored — never commit real keys.
- The night-dim overlay in `App.tsx` is `zIndex={9999}` with
  `pointerEvents="none"` — keep it above everything but untouchable.
- On dev machines the display APIs always fail; features must degrade
  silently (see existing hooks' `catch(() => {})` pattern).
- Production runs ONE process (`start:server`): Express serves both `/api/*`
  and the built `dist/`. Rebuild after frontend changes before deploying.
- Chakra v3 `ColorPicker`: `Root`'s `value` wants a parsed color object
  (`parseColor('#hex')`, re-exported from `@chakra-ui/react`) — not a raw
  string; guard free-typed hex before parsing, and read results back via
  `details.value.toString('hex')`. Inside the popup, keep the Area and
  channel sliders in an `align="stretch"` stack: a default-centered stack
  collapses the Area to **zero width** and renders an empty white box with a
  stray thumb dot (gradient is generated but invisible).
- Namespaced v3 components can hide required props — e.g. `Slider.Thumb`
  needs an explicit `index={0}`. Let TypeScript catch these; don't work
  around them.

## Verification Checklist

Before finishing any change:

1. `npm run lint` — must pass clean.
2. `npm run build` — must succeed (typechecks all of `src/`; chunk-size
   warning is pre-existing noise).
3. Touched the server? Also `npm run typecheck:server`.
4. For UI changes, sanity-check visually with `npm run dev` +
   `npm run dev:server` where feasible (drawer open/close, cards render in
   Light, Dark, and Auto palettes).
5. Can't eyeball the rendering? Headless Google Chrome is installed here:
   run `google-chrome --headless=new --remote-debugging-port=9222
   --user-data-dir=/tmp/<dir> about:blank`, then drive it over CDP (Node ≥ 21
   ships a global `WebSocket`) to click through the UI, assert on DOM /
   computed styles, or capture screenshots. Caveats: Vite silently falls back
   to **:5174** when :5173 is busy — check listeners before testing, and
   never kill dev-server processes you didn't start.
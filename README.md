# FlockBlocker — Mobile App

React Native + Expo app that shows nearby ALPR/Flock cameras on a map and alerts
you (foreground) when you enter one's range. Consumes the geohash tiles produced
by `../flockblocker-data-pipeline`.

> **Requires a custom dev build, not Expo Go** — MapLibre is a native module.

## Architecture

```
App.tsx                    engine snapshot → map + alert banner + haptics
index.ts                   registers the Android headless task
src/
  config.ts                tile URL, map style, regions, alert radius, engine tuning
  data/
    types.ts               Camera record (mirrors the pipeline)
    geohash.ts             encode + neighborhood (center cell + 8 neighbors)
    tileClient.ts          fetch tiles from CDN (in-memory cache)
    cameraStore.ts         expo-sqlite: persistent camera DB + offline tile cache
  geo/
    distance.ts            haversine + bearing + angle delta
    proximity.ts           findNearby() → sorted, with bearing + facingUser (v2 FOV)
    geofencePlanner.ts     pick nearest-N cameras to register as native geofences
  services/
    proximityEngine.ts     ★ the engine: bg location, geofence sync, notify, snapshot
    tileSync.ts            CDN tiles → SQLite, TTL-gated (offline cache)
    notifications.ts       expo-notifications: permission + local alerts
    alertTracker.ts        per-camera notification cooldown (pure)
    headlessTask.ts        Android terminated-app event handler
    settings.ts            persist prefs (SQLite kv) + apply to engine
    settingsSchema.ts      Settings type, options, validation (pure)
  hooks/
    useEngine.ts           loads settings, starts engine, mirrors snapshot
    useSettings.ts         current settings + updater
  components/
    CameraMap.tsx          MapLibre map, cameras as one GPU CircleLayer
    AlertBanner.tsx        proximity banner
    SettingsSheet.tsx      radius / cooldown / pause controls (modal)
```

## Settings

Tap the ⚙️ in the header. Preferences persist in SQLite and apply live:

| Setting | Options | Effect |
|---|---|---|
| Alert radius | 100 / 150 / 250 / 500 m | re-plans geofences on next fix (`setAlertRadius`) |
| Notification cooldown | 1 / 5 / 15 / 30 min | min time before re-alerting for the same camera |
| Pause monitoring | on / off | removes geofences + stops background tracking; map still works |

`settings.ts` is the source of truth (loaded before the engine starts, so the
first geofence plan honors the user's radius/paused). It depends one-way on the
engine (engine never imports settings — no cycle). Validation lives in the pure
`settingsSchema.ts`, which snaps any out-of-range/persisted value to a valid
option.

## Background proximity engine (Phase 3)

Two complementary layers, tuned for battery:

1. **Native geofences = the wake source.** The engine registers the nearest ~200
   cameras (`geofencePlanner`) with `react-native-background-geolocation`, which
   then activates only the nearest ~20 (the OS limit) and re-activates them as
   you move. Works even when the app is **terminated** (Android headless task /
   iOS geofence relaunch). Low power because there's no continuous GPS.
2. **On-wake precise query.** A geofence crossing (or foreground location update)
   triggers `handlePosition` → query `cameraStore` for exact distance +
   `facingUser` → fire a **deduplicated** local notification (`alertTracker`
   cooldown, default 5 min/camera).

**Battery gate:** the heavy work (tile sync + geofence re-registration) only runs
after you've moved `RESYNC_DISTANCE_M` (default 1 km); a stream of GPS updates
just refreshes the map cheaply. **All matching stays on-device; your location
never leaves the phone** — the network is only used to download camera tiles.

Engine tuning lives in `src/config.ts` (`WORKING_SET_RADIUS_M`,
`GEOFENCE_PROXIMITY_RADIUS_M`, `GEOFENCE_MAX_COUNT`, `NOTIFY_COOLDOWN_MS`,
`RESYNC_DISTANCE_M`, `TILE_TTL_MS`).

> **`react-native-background-geolocation` needs a Transistorsoft license key**
> for Android *release* builds (debug/dev is free). Put it in `app.json` under
> the plugin's `license` field. iOS has no license requirement.

**Data flow:** GPS/geofence event → geohash-5 cell → sync tiles to SQLite →
plan + register geofences → `findNearby` within the alert radius → notify.

## Setup

```bash
npm install
npx expo install   # aligns native module versions to your Expo SDK
```

### 1. Serve tiles locally (dev)

The app fetches tiles over HTTP. Serve the pipeline output:

```bash
cd ../flockblocker-data-pipeline
node src/pipeline.ts --region atlanta   # if you haven't already
npx serve output --cors -l 3000
```

Then point the app at it (defaults to `http://localhost:3000`):

```bash
# mobile/.env  (optional override)
EXPO_PUBLIC_TILE_BASE_URL=http://localhost:3000
```

On a physical device, use your machine's LAN IP instead of `localhost`.

### 2. Run a dev build

**Local build** (needs Xcode / Android SDK on your machine):

```bash
npx expo run:ios      # or: npx expo run:android
```

**Cloud build via EAS** (no local native toolchain required) — see below.

Grant location + notification permissions when prompted, and choose **Always**
for location so background alerts work. To test Atlanta coverage without
traveling there, use the simulator's location tools (Xcode → Features →
Location → Custom, e.g. `33.8384, -84.3717`).

## EAS dev builds

This app can't run in Expo Go (MapLibre + background-geolocation are native), so
you need a **development build**. `eas.json` defines the profiles.

### One-time setup

```bash
npm i -g eas-cli        # or use: npx eas-cli@latest
eas login
eas init                # links the project, writes extra.eas.projectId + owner
```

### Build profiles (`eas.json`)

| Profile | Use | Output |
|---|---|---|
| `development` | on-device dev client (device debugging) | APK / device .ipa |
| `development-simulator` | iOS Simulator dev client | simulator .app |
| `preview` | internal testing (TestFlight / APK share) | release-style |
| `production` | store submission | AAB / store .ipa |

Convenience scripts: `npm run build:dev`, `build:dev:ios-sim`,
`build:dev:android`, `build:preview`.

### Typical dev loop

```bash
# 1. Build the dev client once (installs on device/simulator):
eas build --profile development-simulator --platform ios   # simulator
# or on a real device:
eas build --profile development --platform android          # APK you sideload

# 2. Then iterate over-the-air with Metro (no rebuild for JS changes):
npx expo start --dev-client
```

Rebuild the dev client only when native deps or config plugins change.

### Two things to get right

1. **Tile URL per profile.** `EXPO_PUBLIC_TILE_BASE_URL` is baked in at build
   time. `development` points at a **placeholder LAN IP** (`192.168.1.100:3000`)
   — change it to *your* machine's LAN IP (a physical device can't reach
   `localhost`), or host the tiles and use that URL. `development-simulator` uses
   `localhost`. `preview`/`production` point at the (placeholder) hosted tiles
   CDN — set your real domain.
2. **Transistorsoft license.** Set your key in `app.json` under the
   `react-native-background-geolocation` plugin `license` field before a
   **release** build (`preview`/`production`). Debug/`development` builds run
   without it.

## Config (`src/config.ts`)

| Setting | Default | Notes |
|---|---|---|
| `TILE_BASE_URL` | `http://localhost:3000` | via `EXPO_PUBLIC_TILE_BASE_URL` |
| `MAP_STYLE_URL` | OpenFreeMap Liberty | free, no API key |
| `TILE_PRECISION` | 5 | **must match the pipeline** |
| `DEFAULT_ALERT_RADIUS_M` | 150 | |
| `REGIONS` | atlanta, bay-area, chicago | mirror of pipeline regions |

## Done

- **Phase 2 — foreground map + proximity** (map, cameras, alert banner, haptics).
- **Phase 3 — background engine** (geofence-based wake-ups, terminated-app
  headless task, deduplicated notifications, battery-gated sync).
- **Offline cache** — tiles + cameras persist in SQLite with a TTL, so a visited
  area keeps working with no connectivity.
- **Settings UI** — adjustable alert radius, notification cooldown, and
  pause/resume, persisted across launches.

## Not yet (roadmap)

- **On-device validation:** measure real battery drain + false-positive rate on
  hardware; tune `distanceFilter`, `GEOFENCE_PROXIMITY_RADIUS_M`, radii.
- **v2:** promote the `facingUser` field-of-view heuristic into distinct alert
  tiers, trip history, and user-submitted / confirmed cameras.

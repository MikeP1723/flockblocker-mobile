import BackgroundGeolocation from "react-native-background-geolocation";
import type { Camera } from "../data/types.ts";
import type { NearbyCamera } from "../geo/proximity.ts";
import { findNearby } from "../geo/proximity.ts";
import { cameraAlertLevel, isActiveAlert } from "../geo/alertLevel.ts";
import { recordEncounter } from "../data/tripStore.ts";
import { camerasAround, initStore } from "../data/cameraStore.ts";
import { syncAround } from "./tileSync.ts";
import { planGeofences } from "../geo/geofencePlanner.ts";
import { createTracker, shouldNotify, prune } from "./alertTracker.ts";
import { ensureNotificationPermission, notifyCamera } from "./notifications.ts";
import { haversineMeters } from "../geo/distance.ts";
import {
  regionForPoint,
  DEFAULT_ALERT_RADIUS_M,
  WORKING_SET_RADIUS_M,
  GEOFENCE_PROXIMITY_RADIUS_M,
  GEOFENCE_MAX_COUNT,
  NOTIFY_COOLDOWN_MS,
  ENCOUNTER_COOLDOWN_MS,
  RESYNC_DISTANCE_M,
} from "../config.ts";

// The background proximity engine. One shared handler (`handlePosition`) serves
// foreground location updates, background geofence crossings, and headless
// (app-terminated) events. Geofences are the low-power wake source; on wake we
// do a precise DB query + directional check + deduplicated notification.

export interface EngineSnapshot {
  status: "idle" | "starting" | "running" | "paused" | "denied" | "error";
  error: string | null;
  fix: { lat: number; lon: number } | null;
  region: string | null;
  loaded: Camera[]; // cameras around the user (for the map)
  nearby: NearbyCamera[]; // within the alert radius, nearest first
  paused: boolean;
}

type Listener = (s: EngineSnapshot) => void;

const tracker = createTracker(NOTIFY_COOLDOWN_MS);
const encounterTracker = createTracker(ENCOUNTER_COOLDOWN_MS);
let listeners: Listener[] = [];
let snapshot: EngineSnapshot = {
  status: "idle",
  error: null,
  fix: null,
  region: null,
  loaded: [],
  nearby: [],
  paused: false,
};
let alertRadius = DEFAULT_ALERT_RADIUS_M;
let lastSync: { lat: number; lon: number } | null = null;
let subscriptionsBound = false;
let started = false;
let enginePaused = false;

// Coalesce bursts of location updates into one in-flight job at a time.
let processing = false;
let pending: { lat: number; lon: number; notify: boolean } | null = null;

export function subscribe(fn: Listener): () => void {
  listeners.push(fn);
  fn(snapshot);
  return () => {
    listeners = listeners.filter((l) => l !== fn);
  };
}

export function getSnapshot(): EngineSnapshot {
  return snapshot;
}

function emit(patch: Partial<EngineSnapshot>): void {
  snapshot = { ...snapshot, ...patch };
  for (const l of listeners) l(snapshot);
}

async function refreshGeofences(
  lat: number,
  lon: number,
  around: Camera[]
): Promise<void> {
  const specs = planGeofences(lat, lon, around, {
    maxCount: GEOFENCE_MAX_COUNT,
    radiusM: alertRadius,
    maxDistanceM: WORKING_SET_RADIUS_M,
  });
  await BackgroundGeolocation.removeGeofences();
  if (specs.length > 0) await BackgroundGeolocation.addGeofences(specs);
}

async function doHandle(lat: number, lon: number, notify: boolean): Promise<void> {
  const moved =
    !lastSync || haversineMeters(lat, lon, lastSync.lat, lastSync.lon) > RESYNC_DISTANCE_M;

  // Heavy work (network sync + geofence re-registration) only when the user has
  // actually moved a meaningful distance — this is the battery-critical gate.
  if (moved) await syncAround(lat, lon);

  const around = await camerasAround(lat, lon);

  // Skip geofence registration while paused — the map/banner still update, but
  // no background monitoring is armed.
  if (moved && !enginePaused) {
    await refreshGeofences(lat, lon, around);
    lastSync = { lat, lon };
  }

  const nearby = findNearby(lat, lon, around, alertRadius);

  if (!enginePaused && nearby.length > 0) {
    const now = Date.now();
    for (const cam of nearby) {
      const level = cameraAlertLevel(cam);
      // Log every pass (deduped) to trip history, regardless of tier or event.
      if (shouldNotify(encounterTracker, cam.id, now)) {
        recordEncounter({
          cameraId: cam.id,
          type: cam.type,
          lat: cam.lat,
          lon: cam.lon,
          level,
          distanceM: cam.distanceM,
          ts: now,
        }).catch((err) => console.warn("recordEncounter failed", err));
      }
      // Notify only for active tiers, and only on notify-eligible events
      // (geofence crossings) — not facing-away cameras.
      if (notify && isActiveAlert(level) && shouldNotify(tracker, cam.id, now)) {
        await notifyCamera(cam);
      }
    }
    prune(tracker, now);
    prune(encounterTracker, now);
  }

  emit({
    status: enginePaused ? "paused" : "running",
    fix: { lat, lon },
    region: regionForPoint(lat, lon),
    loaded: around,
    nearby,
  });
}

// Public entry point used by every event source. Coalesces concurrent calls;
// a pending notify=true is never downgraded by a later notify=false.
export async function handlePosition(
  lat: number,
  lon: number,
  notify: boolean
): Promise<void> {
  pending = { lat, lon, notify: (pending?.notify ?? false) || notify };
  if (processing) return;

  processing = true;
  try {
    while (pending) {
      const job = pending;
      pending = null;
      await doHandle(job.lat, job.lon, job.notify);
    }
  } catch (err) {
    emit({ status: "error", error: err instanceof Error ? err.message : String(err) });
  } finally {
    processing = false;
  }
}

export function setAlertRadius(meters: number): void {
  alertRadius = meters;
  lastSync = null; // force a geofence re-plan on the next fix
}

export function setCooldownMs(ms: number): void {
  tracker.cooldownMs = ms;
}

// Pause/resume background monitoring. While paused, geofences are removed and no
// notifications fire, but the foreground map/banner still work.
export async function setPaused(paused: boolean): Promise<void> {
  enginePaused = paused;
  if (started) {
    if (paused) {
      await BackgroundGeolocation.removeGeofences();
      await BackgroundGeolocation.stop();
      lastSync = null; // re-arm geofences on resume
    } else {
      await BackgroundGeolocation.start();
    }
  }
  emit({
    paused,
    status: paused ? "paused" : started ? "running" : snapshot.status,
  });
}

export async function startEngine(): Promise<void> {
  emit({ status: "starting" });
  try {
    await initStore();
    await ensureNotificationPermission();

    if (!subscriptionsBound) {
      // Location updates refresh the map/geofences but don't notify — geofence
      // crossings are the discrete "you entered a camera's range" events.
      BackgroundGeolocation.onLocation(
        (loc) => {
          void handlePosition(loc.coords.latitude, loc.coords.longitude, false);
        },
        (err) => console.warn("onLocation error", err)
      );
      BackgroundGeolocation.onGeofence((event) => {
        const c = event.location.coords;
        void handlePosition(c.latitude, c.longitude, true);
      });
      subscriptionsBound = true;
    }

    const state = await BackgroundGeolocation.ready({
      desiredAccuracy: BackgroundGeolocation.DESIRED_ACCURACY_HIGH,
      distanceFilter: 20,
      stopOnTerminate: false,
      startOnBoot: true,
      enableHeadless: true,
      geofenceProximityRadius: GEOFENCE_PROXIMITY_RADIUS_M,
      geofenceModeHighAccuracy: true,
      foregroundService: true,
      backgroundPermissionRationale: {
        title: "Allow FlockBlocker to detect cameras in the background?",
        message:
          "FlockBlocker needs background location to warn you about nearby surveillance cameras even when the app is closed. Your location never leaves your device.",
        positiveAction: "Change to Always Allow",
      },
      notification: {
        title: "FlockBlocker active",
        text: "Watching for nearby surveillance cameras",
      },
      locationAuthorizationRequest: "Always",
    });

    started = true;

    // Respect a persisted paused preference applied before start.
    if (enginePaused) {
      if (state.enabled) await BackgroundGeolocation.stop();
    } else if (!state.enabled) {
      await BackgroundGeolocation.start();
    }

    // Seed immediately so the map + geofences populate without waiting for
    // the first movement.
    const loc = await BackgroundGeolocation.getCurrentPosition({
      samples: 1,
      persist: false,
    });
    await handlePosition(loc.coords.latitude, loc.coords.longitude, false);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    emit({
      status: /permission|denied|authoriz/i.test(message) ? "denied" : "error",
      error: message,
    });
  }
}

export async function stopEngine(): Promise<void> {
  await BackgroundGeolocation.stop();
  emit({ status: "idle" });
}

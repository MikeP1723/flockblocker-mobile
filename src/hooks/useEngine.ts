import { useEffect, useState } from "react";
import {
  subscribe,
  getSnapshot,
  startEngine,
  type EngineSnapshot,
} from "../services/proximityEngine.ts";
import { initSettings } from "../services/settings.ts";

// Starts the background proximity engine and mirrors its snapshot into React
// state. The engine keeps running when this unmounts — that's the point of a
// background engine — so we don't stop it on cleanup.
export function useEngine(): EngineSnapshot {
  const [snapshot, setSnapshot] = useState<EngineSnapshot>(getSnapshot());

  useEffect(() => {
    const unsubscribe = subscribe(setSnapshot);
    // Load + apply persisted settings before starting so the first geofence
    // plan honors the user's radius / paused preference.
    void initSettings().then(() => startEngine());
    return unsubscribe;
  }, []);

  return snapshot;
}

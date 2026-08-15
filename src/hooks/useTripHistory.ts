import { useEffect, useState, useCallback } from "react";
import {
  recentEncounters,
  tripStats,
  clearHistory,
  type Encounter,
  type TripStats,
} from "../data/tripStore.ts";

interface TripHistory {
  stats: TripStats;
  encounters: Encounter[];
  clear: () => Promise<void>;
}

const EMPTY_STATS: TripStats = { today: 0, todayCaptured: 0, total: 0 };

// Loads trip history when the sheet becomes visible (cheap, on-demand).
export function useTripHistory(visible: boolean): TripHistory {
  const [stats, setStats] = useState<TripStats>(EMPTY_STATS);
  const [encounters, setEncounters] = useState<Encounter[]>([]);

  const load = useCallback(async () => {
    const [s, e] = await Promise.all([tripStats(), recentEncounters()]);
    setStats(s);
    setEncounters(e);
  }, []);

  useEffect(() => {
    if (visible) void load();
  }, [visible, load]);

  const clear = useCallback(async () => {
    await clearHistory();
    await load();
  }, [load]);

  return { stats, encounters, clear };
}

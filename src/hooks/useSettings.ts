import { useEffect, useState } from "react";
import {
  getSettings,
  subscribeSettings,
  updateSettings,
} from "../services/settings.ts";
import type { Settings } from "../services/settingsSchema.ts";

export function useSettings(): {
  settings: Settings;
  update: (patch: Partial<Settings>) => Promise<void>;
} {
  const [settings, setSettings] = useState<Settings>(getSettings());

  useEffect(() => subscribeSettings(setSettings), []);

  return { settings, update: updateSettings };
}

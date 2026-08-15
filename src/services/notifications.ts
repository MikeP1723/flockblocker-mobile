import * as Notifications from "expo-notifications";
import type { NearbyCamera } from "../geo/proximity.ts";
import { formatDistanceFt } from "../geo/units.ts";
import { cameraAlertLevel } from "../geo/alertLevel.ts";

// Show alerts even when the app is foregrounded.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true, // still required by the type (pre-SDK-52 field)
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

let permissionGranted: boolean | null = null;

export async function ensureNotificationPermission(): Promise<boolean> {
  if (permissionGranted !== null) return permissionGranted;
  const current = await Notifications.getPermissionsAsync();
  let status = current.status;
  if (status !== "granted") {
    status = (await Notifications.requestPermissionsAsync()).status;
  }
  permissionGranted = status === "granted";
  return permissionGranted;
}

export async function notifyCamera(cam: NearbyCamera): Promise<void> {
  const capturing = cameraAlertLevel(cam) === "capturing";
  const kind = cam.type === "flock_alpr" ? "Flock ALPR" : "ALPR camera";
  const dist = formatDistanceFt(cam.distanceM);
  await Notifications.scheduleNotificationAsync({
    content: {
      title: capturing ? "📸 Camera capturing you" : "⚠️ Surveillance camera nearby",
      body: capturing
        ? `${kind} ~${dist} away — you're in its field of view.`
        : `${kind} ~${dist} away.`,
      sound: true,
    },
    trigger: null, // present immediately
  });
}

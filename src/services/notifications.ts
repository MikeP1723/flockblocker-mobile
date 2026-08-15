import * as Notifications from "expo-notifications";
import type { NearbyCamera } from "../geo/proximity.ts";
import { formatDistanceFt } from "../geo/units.ts";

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
  const watching = cam.facingUser === true;
  const isFlock = cam.type === "flock_alpr";
  await Notifications.scheduleNotificationAsync({
    content: {
      title: watching ? "📸 Camera facing you" : "⚠️ Surveillance camera nearby",
      body:
        `${isFlock ? "Flock ALPR" : "ALPR camera"} ~${formatDistanceFt(cam.distanceM)} away` +
        (watching ? " — you're likely in its view." : "."),
      sound: true,
    },
    trigger: null, // present immediately
  });
}

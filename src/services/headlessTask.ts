import type {
  HeadlessEvent,
  Location,
  GeofenceEvent,
} from "react-native-background-geolocation";
import { handlePosition } from "./proximityEngine.ts";

// Android headless task: runs in a separate JS context when the app is
// terminated. Geofence crossings still notify; location events keep the working
// set fresh. Registered in index.ts via BackgroundGeolocation.registerHeadlessTask.
// `event.params` is a broad union, so narrow it per event name.
export default async function HeadlessTask(event: HeadlessEvent): Promise<void> {
  try {
    if (event.name === "geofence") {
      const c = (event.params as unknown as GeofenceEvent).location.coords;
      await handlePosition(c.latitude, c.longitude, true);
    } else if (event.name === "location") {
      const c = (event.params as unknown as Location).coords;
      await handlePosition(c.latitude, c.longitude, false);
    }
  } catch (err) {
    console.warn("HeadlessTask error", err);
  }
}

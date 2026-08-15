import { registerRootComponent } from "expo";
import BackgroundGeolocation from "react-native-background-geolocation";
import App from "./App.tsx";
import HeadlessTask from "./src/services/headlessTask.ts";

// Must be registered at the root so geofence/location events wake the app even
// when it's terminated (Android headless).
BackgroundGeolocation.registerHeadlessTask(HeadlessTask);

registerRootComponent(App);

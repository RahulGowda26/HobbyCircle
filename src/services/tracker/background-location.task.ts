// src/services/tracker/background-location.task.ts
// HobbyCircle Background Location Task Definition using Expo TaskManager
// Defines the top-level headless background location consumer for Android & iOS

import { Platform } from 'react-native';
import * as TaskManager from 'expo-task-manager';
import type * as Location from 'expo-location';

export const BACKGROUND_LOCATION_TASK_NAME = 'HOBBICIRCLE_BACKGROUND_LOCATION_TASK';

type LocationUpdateHandler = (locations: Location.LocationObject[]) => void;
let globalLocationHandler: LocationUpdateHandler | null = null;

/**
 * Register the runtime handler for background location events.
 */
export function setBackgroundLocationHandler(handler: LocationUpdateHandler | null) {
  globalLocationHandler = handler;
}

// Define the headless background task at top-level scope (native only)
if (Platform.OS !== 'web') {
  TaskManager.defineTask(BACKGROUND_LOCATION_TASK_NAME, async ({ data, error }) => {
    if (error) {
      console.warn('[BackgroundLocationTask] Task error:', error.message);
      return;
    }
    if (data) {
      const { locations } = data as { locations: Location.LocationObject[] };
      if (locations && locations.length > 0) {
        if (globalLocationHandler) {
          try {
            globalLocationHandler(locations);
          } catch (err) {
            console.warn('[BackgroundLocationTask] Error executing handler:', err);
          }
        }
      }
    }
  });
}

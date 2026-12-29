// MapLibre Configuration & Native Helpers for HobbyCircle
// Production-grade OpenStreetMap tile & vector style provider configuration
// Pure dark monochrome aesthetic with genuine native map rendering
// Safe location permission handling (avoiding Expo-specific location APIs)
// Real Directions handoff to native map apps (Google Maps / Apple Maps)

import { Platform, PermissionsAndroid, Linking } from 'react-native';

export const MAP_PROVIDERS = {
  // OpenFreeMap: High-performance, open-source vector tiles and style spec, no API key needed
  OPEN_FREE_MAP_DARK: 'https://tiles.openfreemap.org/styles/dark',
  OPEN_FREE_MAP_LIBERTY: 'https://tiles.openfreemap.org/styles/liberty',
  // CARTO Dark Matter vector/raster fallback
  CARTO_DARK_MATTER: 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json',
};

// Default tile/style URL, configurable via environment variable
export const DEFAULT_MAP_STYLE =
  process.env.EXPO_PUBLIC_MAP_STYLE_URL || MAP_PROVIDERS.OPEN_FREE_MAP_DARK;

export const MAP_ATTRIBUTION = '© OpenStreetMap contributors, © OpenFreeMap';

// Bengaluru city center default fallback
export const DEFAULT_CENTER_COORDINATES: [number, number] = [77.5946, 12.9716]; // [lng, lat]
export const DEFAULT_ZOOM_LEVEL = 13;

/**
 * Validate latitude and longitude coordinates
 */
export function isValidCoordinate(
  lat: number | null | undefined,
  lng: number | null | undefined
): boolean {
  if (lat == null || lng == null) return false;
  const numLat = Number(lat);
  const numLng = Number(lng);
  if (isNaN(numLat) || isNaN(numLng)) return false;
  return (
    numLat >= -90 &&
    numLat <= 90 &&
    numLng >= -180 &&
    numLng <= 180 &&
    !(numLat === 0 && numLng === 0)
  );
}

/**
 * Request foreground location permission using React Native native API
 * (Avoids Expo-specific location APIs)
 */
export async function requestForegroundLocationPermission(): Promise<boolean> {
  if (Platform.OS === 'android') {
    try {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        {
          title: 'Location Permission',
          message:
            'FORAY uses your foreground location to display nearby meetups, turfs, and clubs on the map.',
          buttonNeutral: 'Ask Me Later',
          buttonNegative: 'Cancel',
          buttonPositive: 'Allow',
        }
      );
      return granted === PermissionsAndroid.RESULTS.GRANTED;
    } catch {
      return false;
    }
  }
  // On iOS, MapLibre Native SDK triggers the system permission dialog automatically
  return true;
}

/**
 * Open external native navigation app (Google Maps on Android, Apple Maps on iOS)
 */
export function openExternalDirections(options: {
  latitude: number;
  longitude: number;
  title?: string;
  address?: string;
}): void {
  const { latitude, longitude, title, address } = options;
  const destination = encodeURIComponent(title || address || `${latitude},${longitude}`);

  if (Platform.OS === 'ios') {
    const appleUrl = `maps:0,0?q=${destination}&ll=${latitude},${longitude}`;
    Linking.canOpenURL(appleUrl)
      .then((supported) => {
        if (supported) {
          Linking.openURL(appleUrl);
        } else {
          Linking.openURL(`https://maps.apple.com/?q=${destination}&ll=${latitude},${longitude}`);
        }
      })
      .catch(() => {
        Linking.openURL(`https://maps.apple.com/?q=${destination}&ll=${latitude},${longitude}`);
      });
  } else {
    const geoUrl = `geo:${latitude},${longitude}?q=${latitude},${longitude}(${destination})`;
    const googleWebUrl = `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`;
    Linking.canOpenURL(geoUrl)
      .then((supported) => {
        if (supported) {
          Linking.openURL(geoUrl);
        } else {
          Linking.openURL(googleWebUrl);
        }
      })
      .catch(() => {
        Linking.openURL(googleWebUrl);
      });
  }
}

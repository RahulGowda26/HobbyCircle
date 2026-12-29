// src/web/shims/maplibre.web.tsx
// Lightweight React Native Web shim for @maplibre/maplibre-react-native.
// Keeps all map-powered screens rendering gracefully in web browsers without native MapLibre crashes.

import React, { forwardRef, useImperativeHandle } from 'react';
import { View, Text, StyleSheet, type ViewProps } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export type FilterSpecification = any;

export interface ViewStateChangeEvent {
  center?: [number, number];
  zoom?: number;
  bounds?: any;
  nativeEvent?: any;
}

export interface CameraRef {
  setStop: (config: any) => void;
  flyTo: (config: any) => void;
  easeTo: (config: any) => void;
  jumpTo: (config: any) => void;
  fitBounds: (bounds: any, options?: any) => void;
  zoomTo: (zoom: number, options?: any) => void;
  moveTo: (coords: [number, number], duration?: number) => void;
}

export interface MapRef {
  getCenter: () => Promise<[number, number]>;
  getZoom: () => Promise<number>;
  getBounds: () => Promise<[[number, number], [number, number]]>;
  queryRenderedFeatures: (pointOrBounds?: any, options?: any) => Promise<any>;
}

export const Map = forwardRef<MapRef, ViewProps & Record<string, any>>(function WebMap(
  { style, children },
  ref
) {
  useImperativeHandle(ref, () => ({
    getCenter: async () => [77.5946, 12.9716],
    getZoom: async () => 12,
    getBounds: async () => [
      [77.4, 12.8],
      [77.8, 13.15],
    ],
    queryRenderedFeatures: async () => ({ type: 'FeatureCollection', features: [] }),
  }));

  const markerCount = React.Children.toArray(children).filter(Boolean).length;

  return (
    <View style={[styles.mapBox, style]}>
      <Ionicons name="map-outline" size={28} color="#83A9FF" />
      <Text style={styles.title}>Interactive map preview</Text>
      <Text style={styles.subtitle}>
        Full vector maps are available in the iOS &amp; Android apps.
        {markerCount > 0 ? ` (${markerCount} map layer${markerCount === 1 ? '' : 's'} attached)` : ''}
      </Text>
    </View>
  );
});

export const Camera = forwardRef<CameraRef, Record<string, any>>(function WebCamera(_props, ref) {
  useImperativeHandle(ref, () => ({
    setStop: () => {},
    flyTo: () => {},
    easeTo: () => {},
    jumpTo: () => {},
    fitBounds: () => {},
    zoomTo: () => {},
    moveTo: () => {},
  }));
  return null;
});

export function Marker(_props: Record<string, any>) {
  return null;
}

export function UserLocation(_props: Record<string, any>) {
  return null;
}

export function GeoJSONSource(_props: Record<string, any>) {
  return null;
}

export function Layer(_props: Record<string, any>) {
  return null;
}

const styles = StyleSheet.create({
  mapBox: {
    flex: 1,
    minHeight: 180,
    backgroundColor: '#0E1118',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    gap: 6,
  },
  title: {
    color: '#F3F4F6',
    fontSize: 15,
    fontWeight: '600',
  },
  subtitle: {
    color: '#94A3B8',
    fontSize: 12.5,
    textAlign: 'center',
    maxWidth: 320,
    lineHeight: 18,
  },
});


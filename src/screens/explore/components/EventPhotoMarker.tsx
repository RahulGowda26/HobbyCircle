// EventPhotoMarker — Circular photo thumbnail for map markers
// Shows actual activity cover photo; falls back to category icon on failure.
// Pure monochrome composition: white border, dark fallback.

import React, { useState, useEffect } from 'react';
import {
  View,
  Image,
  StyleSheet,
  TouchableOpacity,
  Text,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily } from '../../../theme';

const NORMAL_SIZE = 52;
const SELECTED_SIZE = 68;

interface EventPhotoMarkerProps {
  photoUrl?: string | null;
  stackPhotos?: (string | undefined)[];
  categoryName?: string | null;
  isSelected?: boolean;
  count?: number; // cluster or stack count
  kind?: 'activity' | 'cluster' | 'venue' | 'community' | 'person' | 'place';
  onPress?: () => void;
  accessibilityLabel?: string;
}

function getCategoryIcon(categoryName?: string | null): keyof typeof Ionicons.glyphMap {
  const name = (categoryName || '').toLowerCase();
  if (name.includes('sport') || name.includes('football') || name.includes('badminton')) return 'football-outline';
  if (name.includes('music')) return 'musical-notes-outline';
  if (name.includes('photo')) return 'camera-outline';
  if (name.includes('art') || name.includes('paint')) return 'color-palette-outline';
  if (name.includes('yoga') || name.includes('fitness') || name.includes('gym')) return 'barbell-outline';
  if (name.includes('hik') || name.includes('outdoor') || name.includes('trek')) return 'trail-sign-outline';
  if (name.includes('cycl') || name.includes('bike')) return 'bicycle-outline';
  if (name.includes('run')) return 'walk-outline';
  if (name.includes('chess') || name.includes('board') || name.includes('game')) return 'game-controller-outline';
  if (name.includes('cook')) return 'restaurant-outline';
  if (name.includes('danc')) return 'musical-note-outline';
  if (name.includes('community') || name.includes('people')) return 'people-outline';
  return 'location-outline';
}

export const EventPhotoMarker = React.memo(function EventPhotoMarker({
  photoUrl,
  stackPhotos,
  categoryName,
  isSelected = false,
  count,
  kind = 'activity',
  onPress,
  accessibilityLabel,
}: EventPhotoMarkerProps) {
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    setImageError(false);
  }, [photoUrl]);
  const size = isSelected ? SELECTED_SIZE : NORMAL_SIZE;
  const borderWidth = isSelected ? 2.5 : 1.5;

  // Same-location stacked photo marker (multiple activities at one venue)
  if (kind === 'venue' && count != null && count > 1) {
    const layers = (stackPhotos && stackPhotos.length > 0 ? stackPhotos : [photoUrl]).slice(0, 3);
    const layerSize = isSelected ? 54 : 46;
    const totalWidth = layerSize + (layers.length - 1) * 10;

    return (
      <TouchableOpacity
        onPress={onPress}
        activeOpacity={0.85}
        style={styles.touchable}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel || `${count} activities at this location`}
      >
        <View style={[styles.stackContainer, { width: totalWidth, height: layerSize + 6 }]}>
          {layers.map((uri, idx) => {
            const offset = (layers.length - 1 - idx) * 10;
            const zIndex = idx + 1;
            const isFront = idx === layers.length - 1;
            return (
              <View
                key={`stack-${idx}-${uri || 'fallback'}`}
                style={[
                  styles.stackCircle,
                  {
                    width: layerSize,
                    height: layerSize,
                    borderRadius: layerSize / 2,
                    left: offset,
                    top: isFront ? 0 : idx === 0 ? 4 : 2,
                    zIndex,
                    borderWidth: isSelected && isFront ? 2.5 : 1.75,
                  },
                ]}
              >
                {uri ? (
                  <Image source={{ uri }} style={styles.photo} resizeMode="cover" />
                ) : (
                  <View style={styles.fallback}>
                    <Ionicons
                      name={getCategoryIcon(categoryName)}
                      size={isSelected ? 20 : 17}
                      color="#FFFFFF"
                    />
                  </View>
                )}
              </View>
            );
          })}
          <View style={styles.stackCountBadge}>
            <Text style={styles.stackCountText}>{count > 9 ? '9+' : count}</Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  }

  // Cluster marker (geographic cluster of multiple venues)
  if (kind === 'cluster' && count != null) {
    return (
      <TouchableOpacity
        onPress={onPress}
        activeOpacity={0.8}
        style={styles.touchable}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel || `${count} activities`}
      >
        <View style={[styles.clusterCircle, isSelected && styles.clusterCircleSelected]}>
          <Text style={styles.clusterCount}>{count > 99 ? '99+' : count}</Text>
        </View>
        <View style={styles.pointer} />
      </TouchableOpacity>
    );
  }

  const hasValidPhoto = !!photoUrl && !imageError;

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      style={styles.touchable}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || categoryName || 'Activity'}
    >
      {/* Selection halo */}
      {isSelected && (
        <View
          style={[
            styles.selectionHalo,
            { width: size + 16, height: size + 16, borderRadius: (size + 16) / 2 },
          ]}
        />
      )}

      {/* Photo circle */}
      <View
        style={[
          styles.photoCircle,
          { width: size, height: size, borderRadius: size / 2, borderWidth },
          isSelected && styles.photoCircleSelected,
        ]}
      >
        {hasValidPhoto ? (
          <Image
            source={{ uri: photoUrl! }}
            style={[styles.photo, { borderRadius: size / 2 }]}
            resizeMode="cover"
            onError={() => setImageError(true)}
          />
        ) : (
          <View style={[styles.fallback, { borderRadius: size / 2 }]}>
            <Ionicons
              name={getCategoryIcon(categoryName)}
              size={size * 0.38}
              color="#FFFFFF"
            />
          </View>
        )}
      </View>

      {/* Pointer tip */}
      <View style={styles.pointer} />
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  touchable: {
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  selectionHalo: {
    position: 'absolute',
    top: -8,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
  photoCircle: {
    backgroundColor: '#1A1E26',
    borderColor: '#FFFFFF',
    overflow: 'hidden',
  },
  photoCircleSelected: {
    borderColor: '#FFFFFF',
    shadowColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 6,
  },
  photo: {
    width: '100%',
    height: '100%',
  },
  fallback: {
    width: '100%',
    height: '100%',
    backgroundColor: '#1A1E26',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pointer: {
    width: 0,
    height: 0,
    borderLeftWidth: 5,
    borderRightWidth: 5,
    borderTopWidth: 7,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: '#FFFFFF',
    marginTop: -1,
  },
  clusterCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#141C28',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  clusterCircleSelected: {
    backgroundColor: '#1E2838',
    borderColor: '#FFFFFF',
    borderWidth: 2.5,
  },
  clusterCount: {
    color: '#FFFFFF',
    fontFamily: FontFamily.bold,
    fontSize: 14,
    letterSpacing: -0.3,
  },
  stackContainer: {
    position: 'relative',
    justifyContent: 'center',
  },
  stackCircle: {
    position: 'absolute',
    backgroundColor: '#101722',
    borderColor: '#FFFFFF',
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.55,
    shadowRadius: 5,
    elevation: 6,
  },
  stackCountBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    zIndex: 10,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#050505',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stackCountText: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    color: '#000000',
  },
});

export const UserLocationDot = React.memo(function UserLocationDot() {
  return (
    <View style={userDotStyles.wrap} pointerEvents="none">
      <View style={userDotStyles.halo} />
      <View style={userDotStyles.core} />
    </View>
  );
});

const userDotStyles = StyleSheet.create({
  wrap: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  halo: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  core: {
    width: 11,
    height: 11,
    borderRadius: 5.5,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#050505',
  },
});

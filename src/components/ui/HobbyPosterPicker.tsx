// HobbyCircle — Reusable Hobby Poster Picker Component
// Lets users select from 3 default hobby posters or upload a custom image.
// Used across Create Community and Create Activity flows.

import React, { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { AppAlert } from './AppDialog';
import { getHobbyPosters, isDefaultPosterUrl } from '../../constants/hobbyPosters';

interface HobbyPosterPickerProps {
  hobbyName?: string | null;
  selectedImageUrl?: string | null;
  selectedPosterUrl?: string | null;
  onSelectImage?: (imageUrl: string | null, isCustomUpload: boolean) => void;
  onSelectPoster?: (imageUrl: string | null, isCustomUpload: boolean) => void;
  label?: string;
  title?: string;
  subtitle?: string;
}

export const HobbyPosterPicker = React.memo(function HobbyPosterPicker({
  hobbyName,
  selectedImageUrl,
  selectedPosterUrl,
  onSelectImage,
  onSelectPoster,
  label,
  title,
  subtitle,
}: HobbyPosterPickerProps) {
  const posters = useMemo(() => getHobbyPosters(hobbyName), [hobbyName]);

  const activeUrl = selectedPosterUrl !== undefined ? selectedPosterUrl : selectedImageUrl;
  const handleSelect = onSelectPoster || onSelectImage || (() => {});
  const headerTitle = title || label || 'Cover Poster';
  const headerSubtitle = subtitle || 'Choose from default posters or upload your own';

  const isCustom = Boolean(activeUrl && !isDefaultPosterUrl(activeUrl));

  const handlePickCustom = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        AppAlert.alert(
          'Permission Required',
          'Please allow access to your photo library to choose a custom cover photo.'
        );
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [16, 9],
        quality: 0.85,
      });
      if (!result.canceled && result.assets.length > 0) {
        handleSelect(result.assets[0].uri, true);
      }
    } catch {
      AppAlert.alert('Error', 'Could not open photo library.');
    }
  };

  return (
    <View style={styles.container}>
      {/* Section Header */}
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.sectionLabel}>{headerTitle}</Text>
          <Text style={styles.sectionSub}>{headerSubtitle}</Text>
        </View>
        {activeUrl && (
          <TouchableOpacity
            style={styles.clearBtn}
            onPress={() => handleSelect(null, false)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={styles.clearBtnText}>Reset</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* 3 Default Posters + Custom Upload Button */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.postersScrollContent}
      >
        {/* Custom Upload Tile */}
        <TouchableOpacity
          style={[styles.customUploadCard, isCustom && styles.cardSelected]}
          onPress={handlePickCustom}
          activeOpacity={0.8}
        >
          {isCustom && activeUrl ? (
            <Image source={{ uri: activeUrl }} style={styles.posterImage} />
          ) : (
            <View style={styles.uploadPlaceholder}>
              <View style={styles.uploadIconCircle}>
                <Ionicons name="camera-outline" size={20} color="#FFFFFF" />
              </View>
              <Text style={styles.uploadTitle}>Custom</Text>
              <Text style={styles.uploadSub}>Upload</Text>
            </View>
          )}
          {isCustom && (
            <View style={styles.selectedBadge}>
              <Ionicons name="checkmark" size={12} color="#FFFFFF" />
            </View>
          )}
        </TouchableOpacity>

        {/* 3 Default Hobby Posters */}
        {posters.map((poster, index) => {
          const isSelected = activeUrl === poster.url;
          return (
            <TouchableOpacity
              key={poster.id}
              style={[styles.posterCard, isSelected && styles.cardSelected]}
              onPress={() => handleSelect(poster.url, false)}
              activeOpacity={0.85}
            >
              <Image source={{ uri: poster.url }} style={styles.posterImage} />
              <View style={styles.posterOverlay}>
                <Text style={styles.posterTag} numberOfLines={1}>
                  Option {index + 1}
                </Text>
              </View>
              {isSelected && (
                <View style={styles.selectedBadge}>
                  <Ionicons name="checkmark" size={12} color="#FFFFFF" />
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    marginVertical: 10,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  sectionLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  sectionSub: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 2,
  },
  clearBtn: {
    paddingVertical: 2,
    paddingHorizontal: 6,
  },
  clearBtnText: {
    fontSize: 12,
    color: '#38BDF8',
    fontWeight: '600',
  },
  postersScrollContent: {
    flexDirection: 'row',
    gap: 10,
    paddingVertical: 4,
  },
  posterCard: {
    width: 130,
    height: 80,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#131B2E',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.10)',
    position: 'relative',
  },
  customUploadCard: {
    width: 90,
    height: 80,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  cardSelected: {
    borderColor: '#38BDF8',
    borderStyle: 'solid',
    shadowColor: '#38BDF8',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.5,
    shadowRadius: 6,
    elevation: 3,
  },
  posterImage: {
    width: '100%',
    height: '100%',
  },
  posterOverlay: {
    position: 'absolute',
    bottom: 4,
    left: 6,
    backgroundColor: 'rgba(11, 18, 32, 0.75)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  posterTag: {
    fontSize: 10,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  uploadPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadIconCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 2,
  },
  uploadTitle: {
    fontSize: 11,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  uploadSub: {
    fontSize: 9,
    color: '#94A3B8',
  },
  selectedBadge: {
    position: 'absolute',
    top: 5,
    right: 5,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#0284C7',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
});

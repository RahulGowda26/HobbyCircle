// src/components/maps/MapAppearanceModal.tsx
// Map Appearance Selector Modal for HobbyCircle
// Bottom-sheet style modal supporting Dark Streets, Light Streets, Outdoor, and Satellite styles
// Features visual thumbnail previews, clear selection indicators, and immediate live application.

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  Platform,
  StatusBar,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  mapStyleRegistry,
  MapStyleId,
  MapStyleDefinition,
  MapStylePreviewTheme,
} from '../../services/map-style-registry.service';
import { FontFamily, FontSize } from '../../theme';

interface MapAppearanceModalProps {
  visible: boolean;
  onClose: () => void;
  /** Optional callback fired when style is selected */
  onSelectStyle?: (styleId: MapStyleId) => void;
}

const { width: SCREEN_WIDTH } = Dimensions.get('window');

/**
 * Visual miniature vector map thumbnail preview
 * Accurately represents the look, road hierarchy, terrain/water, and route casing
 */
const MapThumbnailPreview = React.memo(function MapThumbnailPreview({
  theme,
  styleId,
}: {
  theme: MapStylePreviewTheme;
  styleId: MapStyleId;
}) {
  return (
    <View style={[styles.thumbnailContainer, { backgroundColor: theme.bg }]}>
      {/* Background Water / Park Features */}
      <View
        style={[
          styles.thumbnailWater,
          {
            backgroundColor: theme.water,
            top: 2,
            right: 0,
            width: 38,
            height: 34,
            borderBottomLeftRadius: 18,
          },
        ]}
      />
      <View
        style={[
          styles.thumbnailPark,
          {
            backgroundColor: theme.park,
            bottom: 4,
            left: 2,
            width: 32,
            height: 26,
            borderTopRightRadius: 14,
          },
        ]}
      />

      {/* Grid / Roads */}
      <View style={[styles.thumbnailRoadHorizontal, { backgroundColor: theme.road, top: 22 }]} />
      <View style={[styles.thumbnailRoadHorizontal, { backgroundColor: theme.road, top: 44 }]} />
      <View style={[styles.thumbnailRoadVertical, { backgroundColor: theme.road, left: 24 }]} />
      <View style={[styles.thumbnailRoadVertical, { backgroundColor: theme.road, left: 56 }]} />

      {/* Satellite or Topo Texture Detail */}
      {styleId === 'satellite' ? (
        <View style={styles.thumbnailSatelliteOverlay}>
          <View style={[styles.satellitePatch, { top: 6, left: 4 }]} />
          <View style={[styles.satellitePatch, { bottom: 8, right: 6 }]} />
        </View>
      ) : null}

      {styleId === 'outdoor' ? (
        <View style={styles.thumbnailTopoContourWrap} pointerEvents="none">
          <View style={[styles.topoContourLine, { borderColor: 'rgba(120, 140, 110, 0.4)' }]} />
        </View>
      ) : null}

      {/* Mini Route Polyline Casing & Line */}
      <View style={styles.miniRouteWrap}>
        {/* Route Casing Shadow */}
        <View style={[styles.miniRouteSegment1, { borderColor: theme.casing, borderWidth: 3.5 }]} />
        <View style={[styles.miniRouteSegment2, { borderColor: theme.casing, borderWidth: 3.5 }]} />

        {/* Inner Route Line */}
        <View style={[styles.miniRouteSegment1, { borderColor: theme.route, borderWidth: 2 }]} />
        <View style={[styles.miniRouteSegment2, { borderColor: theme.route, borderWidth: 2 }]} />

        {/* Start Pin */}
        <View style={[styles.miniStartPin, { backgroundColor: '#10B981' }]} />

        {/* Live Current Puck */}
        <View style={[styles.miniPuckRing, { borderColor: theme.route }]}>
          <View style={[styles.miniPuckDot, { backgroundColor: theme.route }]} />
        </View>
      </View>

      {/* Provider Tag in Corner */}
      <View style={styles.providerTag}>
        <Text style={styles.providerTagText} numberOfLines={1}>
          {styleId === 'satellite'
            ? 'AERIAL'
            : styleId === 'outdoor'
            ? 'TOPO'
            : styleId === 'light_streets'
            ? 'LIGHT'
            : 'DARK'}
        </Text>
      </View>
    </View>
  );
});

export function MapAppearanceModal({
  visible,
  onClose,
  onSelectStyle,
}: MapAppearanceModalProps) {
  const insets = useSafeAreaInsets();
  const [selectedStyleId, setSelectedStyleId] = useState<MapStyleId>(
    mapStyleRegistry.getCurrentStyleId()
  );

  const stylesList = mapStyleRegistry.getAllStyles();

  // Keep selectedStyleId synced when modal opens
  useEffect(() => {
    if (visible) {
      setSelectedStyleId(mapStyleRegistry.getCurrentStyleId());
    }
  }, [visible]);

  // Handle selecting a style
  const handleSelectStyle = async (styleId: MapStyleId) => {
    setSelectedStyleId(styleId);
    await mapStyleRegistry.setPreferredStyle(styleId);
    onSelectStyle?.(styleId);
  };

  const currentDef = mapStyleRegistry.getStyleDefinition(selectedStyleId);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <TouchableOpacity
          style={styles.backdropTouch}
          activeOpacity={1}
          onPress={onClose}
        />

        <View
          style={[
            styles.sheetContainer,
            {
              paddingBottom: Math.max(insets.bottom, 16),
            },
          ]}
        >
          {/* Top Handle Bar */}
          <View style={styles.handleBarWrap}>
            <View style={styles.handleBar} />
          </View>

          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.titleRow}>
                <Ionicons name="map" size={20} color="#38BDF8" style={{ marginRight: 8 }} />
                <Text style={styles.title}>Map Appearance</Text>
              </View>
              <Text style={styles.subtitle}>
                Choose your live tracker and route map style
              </Text>
            </View>

            <TouchableOpacity
              style={styles.closeBtn}
              onPress={onClose}
              activeOpacity={0.7}
              accessibilityLabel="Close map appearance"
            >
              <Ionicons name="close" size={18} color="#94A3B8" />
            </TouchableOpacity>
          </View>

          {/* Scrollable Map Styles List */}
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {stylesList.map((item: MapStyleDefinition) => {
              const isSelected = selectedStyleId === item.id;

              return (
                <TouchableOpacity
                  key={item.id}
                  style={[
                    styles.styleCard,
                    isSelected && styles.styleCardSelected,
                  ]}
                  onPress={() => handleSelectStyle(item.id)}
                  activeOpacity={0.85}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={`${item.name} map style`}
                >
                  {/* Visual Preview Thumbnail */}
                  <MapThumbnailPreview theme={item.previewTheme} styleId={item.id} />

                  {/* Details Column */}
                  <View style={styles.infoCol}>
                    <View style={styles.nameRow}>
                      <Text
                        style={[
                          styles.styleName,
                          isSelected && styles.styleNameSelected,
                        ]}
                      >
                        {item.name}
                      </Text>
                      {item.id === 'dark_streets' && (
                        <View style={styles.defaultPill}>
                          <Text style={styles.defaultPillText}>Default</Text>
                        </View>
                      )}
                    </View>

                    <Text style={styles.styleTagline}>{item.tagline}</Text>
                    <Text style={styles.styleDescription} numberOfLines={2}>
                      {item.description}
                    </Text>

                    <View style={styles.providerRow}>
                      <Ionicons
                        name="hardware-chip-outline"
                        size={11}
                        color="#64748B"
                        style={{ marginRight: 4 }}
                      />
                      <Text style={styles.providerText}>{item.providerName}</Text>
                    </View>
                  </View>

                  {/* Radio Indicator */}
                  <View style={styles.radioCol}>
                    <View
                      style={[
                        styles.radioOuter,
                        isSelected && styles.radioOuterSelected,
                      ]}
                    >
                      {isSelected ? (
                        <View style={styles.radioInner} />
                      ) : null}
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}

            {/* Provider Attribution Note */}
            <View style={styles.attributionContainer}>
              <Ionicons name="information-circle-outline" size={14} color="#64748B" />
              <Text style={styles.attributionText}>
                Active: {currentDef.attribution}
              </Text>
            </View>
          </ScrollView>

          {/* Bottom Action Row */}
          <View style={styles.bottomActionRow}>
            <TouchableOpacity
              style={styles.doneBtn}
              onPress={onClose}
              activeOpacity={0.8}
              accessibilityLabel="Apply and close"
            >
              <Text style={styles.doneBtnText}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'flex-end',
  },
  backdropTouch: {
    flex: 1,
  },
  sheetContainer: {
    backgroundColor: '#0F172A', // Deep navy HobbyCircle surface
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: '#1E293B',
    maxHeight: '85%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 16,
  },
  handleBarWrap: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  handleBar: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#334155',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#1E293B',
  },
  headerLeft: {
    flex: 1,
    paddingRight: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: '#F8FAFC',
    letterSpacing: -0.3,
  },
  subtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#94A3B8',
    marginTop: 3,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#1E293B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    maxHeight: 460,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
    gap: 12,
  },
  styleCard: {
    flexDirection: 'row',
    backgroundColor: '#131D31',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#1E293B',
    padding: 12,
    alignItems: 'center',
  },
  styleCardSelected: {
    borderColor: '#38BDF8',
    backgroundColor: '#16223B',
    shadowColor: '#38BDF8',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
  },
  thumbnailContainer: {
    width: 76,
    height: 76,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
    marginRight: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  thumbnailWater: {
    position: 'absolute',
    opacity: 0.8,
  },
  thumbnailPark: {
    position: 'absolute',
    opacity: 0.7,
  },
  thumbnailRoadHorizontal: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 3,
    opacity: 0.9,
  },
  thumbnailRoadVertical: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 3,
    opacity: 0.9,
  },
  thumbnailSatelliteOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  satellitePatch: {
    position: 'absolute',
    width: 18,
    height: 18,
    borderRadius: 4,
    backgroundColor: 'rgba(56, 189, 248, 0.15)',
  },
  thumbnailTopoContourWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topoContourLine: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  miniRouteWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  miniRouteSegment1: {
    position: 'absolute',
    top: 24,
    left: 14,
    width: 30,
    height: 24,
    borderBottomLeftRadius: 14,
    borderTopWidth: 0,
    borderRightWidth: 0,
  },
  miniRouteSegment2: {
    position: 'absolute',
    top: 36,
    left: 36,
    width: 26,
    height: 22,
    borderTopRightRadius: 12,
    borderBottomWidth: 0,
    borderLeftWidth: 0,
  },
  miniStartPin: {
    position: 'absolute',
    top: 20,
    left: 11,
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  miniPuckRing: {
    position: 'absolute',
    top: 48,
    left: 56,
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1.5,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniPuckDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  providerTag: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 3,
  },
  providerTagText: {
    fontSize: 7.5,
    fontFamily: FontFamily.bold,
    color: '#CBD5E1',
    letterSpacing: 0.5,
  },
  infoCol: {
    flex: 1,
    paddingRight: 8,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  styleName: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: '#F1F5F9',
  },
  styleNameSelected: {
    color: '#38BDF8',
  },
  defaultPill: {
    marginLeft: 6,
    backgroundColor: 'rgba(56, 189, 248, 0.15)',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.3)',
  },
  defaultPillText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 9.5,
    color: '#38BDF8',
  },
  styleTagline: {
    fontFamily: FontFamily.medium,
    fontSize: 11.5,
    color: '#38BDF8',
    marginBottom: 3,
  },
  styleDescription: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#94A3B8',
    lineHeight: 16,
    marginBottom: 5,
  },
  providerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  providerText: {
    fontFamily: FontFamily.regular,
    fontSize: 10.5,
    color: '#64748B',
  },
  radioCol: {
    paddingLeft: 4,
  },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#475569',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterSelected: {
    borderColor: '#38BDF8',
    backgroundColor: 'rgba(56, 189, 248, 0.15)',
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#38BDF8',
  },
  attributionContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.8)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    marginTop: 4,
    gap: 6,
  },
  attributionText: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 10,
    color: '#64748B',
    lineHeight: 14,
  },
  bottomActionRow: {
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#1E293B',
  },
  doneBtn: {
    backgroundColor: '#0284C7',
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: '#FFFFFF',
  },
});

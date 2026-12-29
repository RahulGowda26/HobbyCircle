// src/screens/explore/components/LocationSelectionModal.tsx
// FORAY — Location Search, Interactive Map Area Selector & Saved Locations Management
// Supports:
// 1. City / Neighbourhood / Area search
// 2. Full-screen interactive MapLibre area picker with movable center pin (never exposes live user coords)
// 3. Saved Locations management (Add, Rename, Remove, Select, Default) synced via SavedLocationService

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Alert,
  StatusBar,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Map, Camera } from '@maplibre/maplibre-react-native';
import { FontFamily } from '../../../theme';
import { GlassSurface, useGlassTokens } from '../../../components/ui';
import {
  MAP_PROVIDERS,
  DEFAULT_CENTER_COORDINATES,
  isValidCoordinate,
} from '../../../services/maplibre.config';
import {
  SavedLocationService,
  type SavedDiscoveryLocation,
} from '../../../services/saved-location.service';
import { POPULAR_CITIES } from '../../home/components/LocationModal';

export interface SelectedAreaResult {
  city: string;
  areaName: string;
  latitude: number;
  longitude: number;
  radiusKm: number;
}

export interface LocationSelectionModalProps {
  visible: boolean;
  currentUserId?: string;
  currentLocation: SelectedAreaResult;
  onClose: () => void;
  onConfirmLocation: (loc: SelectedAreaResult) => void;
}

const NEIGHBOURHOODS: { areaName: string; city: string; latitude: number; longitude: number }[] = [
  { areaName: 'Indiranagar', city: 'Bengaluru', latitude: 12.9784, longitude: 77.6408 },
  { areaName: 'Koramangala', city: 'Bengaluru', latitude: 12.9352, longitude: 77.6245 },
  { areaName: 'HSR Layout', city: 'Bengaluru', latitude: 12.9121, longitude: 77.6446 },
  { areaName: 'Jayanagar', city: 'Bengaluru', latitude: 12.9308, longitude: 77.5838 },
  { areaName: 'Malleshwaram', city: 'Bengaluru', latitude: 13.0068, longitude: 77.5692 },
  { areaName: 'Yelahanka', city: 'Bengaluru', latitude: 13.1007, longitude: 77.5963 },
  { areaName: 'Whitefield', city: 'Bengaluru', latitude: 12.9698, longitude: 77.7500 },
  { areaName: 'Bandra West', city: 'Mumbai', latitude: 19.0596, longitude: 72.8295 },
  { areaName: 'Powai', city: 'Mumbai', latitude: 19.1176, longitude: 72.9060 },
  { areaName: 'Hauz Khas', city: 'Delhi NCR', latitude: 28.5494, longitude: 77.2001 },
  { areaName: 'Jubilee Hills', city: 'Hyderabad', latitude: 17.4326, longitude: 78.4071 },
  { areaName: 'Koregaon Park', city: 'Pune', latitude: 18.5362, longitude: 73.8940 },
];

type ModeTab = 'search' | 'map' | 'saved';

export const LocationSelectionModal = React.memo(function LocationSelectionModal({
  visible,
  currentUserId,
  currentLocation,
  onClose,
  onConfirmLocation,
}: LocationSelectionModalProps) {
  const glass = useGlassTokens();
  const userIdKey = currentUserId || 'anon';
  const cameraRef = useRef<any>(null);

  const [mode, setMode] = useState<ModeTab>('search');
  const [query, setQuery] = useState('');
  const [savedLocations, setSavedLocations] = useState<SavedDiscoveryLocation[]>([]);
  const [mapPinCoords, setMapPinCoords] = useState<[number, number]>([
    isValidCoordinate(currentLocation.latitude, currentLocation.longitude)
      ? currentLocation.longitude
      : DEFAULT_CENTER_COORDINATES[0],
    isValidCoordinate(currentLocation.latitude, currentLocation.longitude)
      ? currentLocation.latitude
      : DEFAULT_CENTER_COORDINATES[1],
  ]);
  const [saveLabelInput, setSaveLabelInput] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [isAddingCurrent, setIsAddingCurrent] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setMode('search');
    setQuery('');
    setIsAddingCurrent(false);
    setRenamingId(null);
    if (isValidCoordinate(currentLocation.latitude, currentLocation.longitude)) {
      setMapPinCoords([currentLocation.longitude, currentLocation.latitude]);
    }
    SavedLocationService.getSavedLocations(userIdKey).then(setSavedLocations);
  }, [visible, currentLocation, userIdKey]);

  const filteredAreas = useMemo(() => {
    const q = query.trim().toLowerCase();
    const combined = [
      ...NEIGHBOURHOODS.map((n) => ({
        label: n.areaName,
        sub: n.city,
        city: n.city,
        areaName: n.areaName,
        latitude: n.latitude,
        longitude: n.longitude,
      })),
      ...POPULAR_CITIES.map((c) => ({
        label: c.city,
        sub: c.state,
        city: c.city,
        areaName: c.city,
        latitude: c.latitude,
        longitude: c.longitude,
      })),
    ];
    if (!q) return combined;
    return combined.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.sub.toLowerCase().includes(q)
    );
  }, [query]);

  const handleSelectArea = useCallback(
    async (area: { city: string; areaName: string; latitude: number; longitude: number }) => {
      const next: SelectedAreaResult = {
        city: area.city,
        areaName: area.areaName,
        latitude: area.latitude,
        longitude: area.longitude,
        radiusKm: currentLocation.radiusKm || 25,
      };
      if (currentUserId) {
        await SavedLocationService.syncActiveLocationToAccount(currentUserId, next);
      }
      onConfirmLocation(next);
      onClose();
    },
    [currentLocation.radiusKm, currentUserId, onConfirmLocation, onClose]
  );

  const handleConfirmMapArea = useCallback(async () => {
    const [lng, lat] = mapPinCoords;
    // Match nearest known area label for general display without exposing raw GPS
    let bestLabel = currentLocation.city || 'Selected Area';
    let bestCity = currentLocation.city || 'Bengaluru';
    let minDist = Infinity;

    for (const item of [...NEIGHBOURHOODS, ...POPULAR_CITIES.map((c) => ({ areaName: c.city, city: c.city, latitude: c.latitude, longitude: c.longitude }))]) {
      const d = Math.hypot(item.latitude - lat, item.longitude - lng);
      if (d < minDist) {
        minDist = d;
        bestLabel = item.areaName;
        bestCity = item.city;
      }
    }

    const next: SelectedAreaResult = {
      city: bestCity,
      areaName: minDist < 0.08 ? bestLabel : `${bestCity} Area`,
      latitude: Number(lat.toFixed(3)), // Approximate centre only (~100m granularity)
      longitude: Number(lng.toFixed(3)),
      radiusKm: currentLocation.radiusKm || 25,
    };

    if (currentUserId) {
      await SavedLocationService.syncActiveLocationToAccount(currentUserId, next);
    }
    onConfirmLocation(next);
    onClose();
  }, [mapPinCoords, currentLocation, currentUserId, onConfirmLocation, onClose]);

  const handleSaveCurrentArea = useCallback(async () => {
    const label = saveLabelInput.trim();
    if (!label) {
      Alert.alert('Name required', 'Enter a label such as Home, Work, College, or Weekend Spot.');
      return;
    }
    const updated = await SavedLocationService.addSavedLocation(userIdKey, {
      label,
      areaName: currentLocation.areaName,
      city: currentLocation.city,
      latitude: currentLocation.latitude,
      longitude: currentLocation.longitude,
      radiusKm: currentLocation.radiusKm || 25,
      isDefault: savedLocations.length === 0,
    });
    setSavedLocations(updated);
    setSaveLabelInput('');
    setIsAddingCurrent(false);
  }, [saveLabelInput, userIdKey, currentLocation, savedLocations.length]);

  const handleConfirmRename = useCallback(
    async (id: string) => {
      const updated = await SavedLocationService.renameSavedLocation(userIdKey, id, renameText);
      setSavedLocations(updated);
      setRenamingId(null);
      setRenameText('');
    },
    [userIdKey, renameText]
  );

  const handleRemoveSaved = useCallback(
    async (id: string) => {
      const updated = await SavedLocationService.removeSavedLocation(userIdKey, id);
      setSavedLocations(updated);
    },
    [userIdKey]
  );

  const handleSetDefault = useCallback(
    async (loc: SavedDiscoveryLocation) => {
      const updated = await SavedLocationService.setDefaultLocation(userIdKey, loc.id);
      setSavedLocations(updated);
      onConfirmLocation({
        city: loc.city,
        areaName: loc.areaName,
        latitude: loc.latitude,
        longitude: loc.longitude,
        radiusKm: loc.radiusKm,
      });
    },
    [userIdKey, onConfirmLocation]
  );

  const mapStyle = glass.isDark
    ? MAP_PROVIDERS.OPEN_FREE_MAP_DARK
    : MAP_PROVIDERS.OPEN_FREE_MAP_LIBERTY;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <SafeAreaView style={[styles.container, { backgroundColor: glass.canvasBg }]} edges={['top', 'bottom']}>
        <StatusBar barStyle={glass.statusBarStyle} />

        {/* Header */}
        <View style={[styles.header, { borderBottomColor: glass.divider }]}>
          <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Ionicons name="close" size={24} color={glass.textPrimary} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: glass.textPrimary }]}>Discovery Area</Text>
          <View style={{ width: 24 }} />
        </View>

        {/* Mode Switcher */}
        <View style={[styles.modeTabs, { borderBottomColor: glass.divider }]}>
          {[
            { key: 'search' as ModeTab, label: 'Search' },
            { key: 'map' as ModeTab, label: 'Map Pin' },
            { key: 'saved' as ModeTab, label: `Saved (${savedLocations.length})` },
          ].map((t) => {
            const active = mode === t.key;
            return (
              <TouchableOpacity
                key={t.key}
                onPress={() => setMode(t.key)}
                style={[styles.modePill, active && { backgroundColor: glass.controlActiveBg }]}
              >
                <Text
                  style={[
                    styles.modeText,
                    { color: active ? glass.controlActiveText : glass.controlInactiveText },
                  ]}
                >
                  {t.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* ── MODE 1: SEARCH ── */}
        {mode === 'search' && (
          <View style={styles.flex1}>
            <View style={styles.searchWrap}>
              <GlassSurface level="control" borderRadius={14} contentStyle={styles.searchBoxInner}>
                <Ionicons name="search-outline" size={18} color={glass.textMuted} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search city, neighbourhood, or area..."
                  placeholderTextColor={glass.textMuted}
                  style={[styles.searchInput, { color: glass.textPrimary }]}
                />
                {query.length > 0 && (
                  <TouchableOpacity onPress={() => setQuery('')}>
                    <Ionicons name="close-circle" size={18} color={glass.textMuted} />
                  </TouchableOpacity>
                )}
              </GlassSurface>
            </View>

            <ScrollView style={styles.flex1} contentContainerStyle={styles.listContent}>
              {filteredAreas.map((item) => (
                <GlassSurface
                  key={`${item.label}_${item.sub}`}
                  level="primary"
                  borderRadius={14}
                  onPress={() => void handleSelectArea(item)}
                  contentStyle={styles.areaRow}
                >
                  <Ionicons name="location-outline" size={18} color={glass.textSecondary} />
                  <View style={styles.flex1}>
                    <Text style={[styles.areaTitle, { color: glass.textPrimary }]}>{item.label}</Text>
                    <Text style={[styles.areaSub, { color: glass.textMuted }]}>{item.sub}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={glass.textMuted} />
                </GlassSurface>
              ))}
            </ScrollView>
          </View>
        )}

        {/* ── MODE 2: INTERACTIVE MAP SELECTION ── */}
        {mode === 'map' && (
          <View style={styles.flex1}>
            <Map
              style={styles.flex1}
              mapStyle={mapStyle}
              onRegionDidChange={(e: any) => {
                const center = e?.nativeEvent?.center;
                if (Array.isArray(center) && center.length === 2) {
                  setMapPinCoords([center[0], center[1]]);
                }
              }}
            >
              <Camera
                ref={cameraRef}
                initialViewState={{
                  center: mapPinCoords,
                  zoom: 12,
                }}
              />
            </Map>

            {/* Fixed Center Pin */}
            <View pointerEvents="none" style={styles.centerPinOverlay}>
              <View style={[styles.pinBubble, { backgroundColor: glass.controlActiveBg }]}>
                <Ionicons name="location" size={20} color={glass.controlActiveText} />
              </View>
              <View style={[styles.pinDot, { backgroundColor: glass.controlActiveBg }]} />
            </View>

            <View style={[styles.mapFooter, { backgroundColor: glass.canvasBg, borderTopColor: glass.divider }]}>
              <Text style={[styles.mapPrivacyNote, { color: glass.textSecondary }]}>
                Move the map to choose an approximate discovery area. Exact coordinates are never shared.
              </Text>
              <TouchableOpacity
                onPress={() => void handleConfirmMapArea()}
                style={[styles.confirmBtn, { backgroundColor: glass.controlActiveBg }]}
              >
                <Text style={[styles.confirmBtnText, { color: glass.controlActiveText }]}>
                  Confirm Area
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* ── MODE 3: SAVED LOCATIONS ── */}
        {mode === 'saved' && (
          <ScrollView style={styles.flex1} contentContainerStyle={styles.listContent}>
            {!isAddingCurrent ? (
              <TouchableOpacity
                onPress={() => setIsAddingCurrent(true)}
                style={[styles.addSavedBtn, { borderColor: glass.pillBorder, backgroundColor: glass.pillTint }]}
              >
                <Ionicons name="add" size={18} color={glass.textPrimary} />
                <Text style={[styles.addSavedText, { color: glass.textPrimary }]}>
                  Save current area ({currentLocation.areaName})
                </Text>
              </TouchableOpacity>
            ) : (
              <GlassSurface level="secondary" borderRadius={14} contentStyle={styles.addForm}>
                <Text style={[styles.areaTitle, { color: glass.textPrimary }]}>
                  Label this area
                </Text>
                <View style={styles.presetLabels}>
                  {['Home', 'Work', 'College', 'Weekend Spot'].map((preset) => (
                    <TouchableOpacity
                      key={preset}
                      onPress={() => setSaveLabelInput(preset)}
                      style={[
                        styles.presetChip,
                        {
                          backgroundColor:
                            saveLabelInput === preset ? glass.controlActiveBg : glass.pillTint,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          fontFamily: FontFamily.semiBold,
                          fontSize: 12,
                          color:
                            saveLabelInput === preset ? glass.controlActiveText : glass.textPrimary,
                        }}
                      >
                        {preset}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <TextInput
                  value={saveLabelInput}
                  onChangeText={setSaveLabelInput}
                  placeholder="Custom label..."
                  placeholderTextColor={glass.textMuted}
                  style={[styles.labelInput, { color: glass.textPrimary, borderColor: glass.divider }]}
                />
                <View style={styles.addFormActions}>
                  <TouchableOpacity onPress={() => setIsAddingCurrent(false)}>
                    <Text style={{ fontFamily: FontFamily.medium, color: glass.textSecondary }}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => void handleSaveCurrentArea()}
                    style={[styles.saveSmallBtn, { backgroundColor: glass.controlActiveBg }]}
                  >
                    <Text style={{ fontFamily: FontFamily.bold, fontSize: 13, color: glass.controlActiveText }}>
                      Save
                    </Text>
                  </TouchableOpacity>
                </View>
              </GlassSurface>
            )}

            {savedLocations.length === 0 ? (
              <GlassSurface level="secondary" borderRadius={16} contentStyle={styles.emptySaved}>
                <Ionicons name="bookmark-outline" size={24} color={glass.textSecondary} />
                <Text style={[styles.areaTitle, { color: glass.textPrimary }]}>
                  No saved areas yet
                </Text>
                <Text style={[styles.areaSub, { color: glass.textSecondary, textAlign: 'center' }]}>
                  Save Home, Work, or Weekend spots to switch discovery areas quickly.
                </Text>
              </GlassSurface>
            ) : (
              savedLocations.map((loc) => (
                <GlassSurface
                  key={loc.id}
                  level="primary"
                  borderRadius={14}
                  onPress={() =>
                    void handleSelectArea({
                      city: loc.city,
                      areaName: loc.areaName,
                      latitude: loc.latitude,
                      longitude: loc.longitude,
                    })
                  }
                  contentStyle={styles.savedRow}
                >
                  <View style={styles.flex1}>
                    {renamingId === loc.id ? (
                      <View style={styles.renameRow}>
                        <TextInput
                          value={renameText}
                          onChangeText={setRenameText}
                          style={[styles.labelInput, { flex: 1, color: glass.textPrimary, borderColor: glass.divider }]}
                          autoFocus
                        />
                        <TouchableOpacity onPress={() => void handleConfirmRename(loc.id)}>
                          <Text style={{ fontFamily: FontFamily.bold, color: glass.textPrimary }}>Save</Text>
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <>
                        <View style={styles.savedTitleRow}>
                          <Text style={[styles.areaTitle, { color: glass.textPrimary }]}>{loc.label}</Text>
                          {loc.isDefault && (
                            <View style={[styles.defaultPill, { backgroundColor: glass.controlActiveBg }]}>
                              <Text style={[styles.defaultPillText, { color: glass.controlActiveText }]}>
                                Default
                              </Text>
                            </View>
                          )}
                        </View>
                        <Text style={[styles.areaSub, { color: glass.textSecondary }]}>
                          {loc.areaName} · {loc.city}
                        </Text>
                      </>
                    )}
                  </View>

                  <View style={styles.savedActions}>
                    {!loc.isDefault && (
                      <TouchableOpacity
                        onPress={() => void handleSetDefault(loc)}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <Ionicons name="star-outline" size={18} color={glass.textSecondary} />
                      </TouchableOpacity>
                    )}
                    <TouchableOpacity
                      onPress={() => {
                        setRenamingId(loc.id);
                        setRenameText(loc.label);
                      }}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Ionicons name="pencil-outline" size={18} color={glass.textSecondary} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => void handleRemoveSaved(loc.id)}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Ionicons name="trash-outline" size={18} color={glass.textMuted} />
                    </TouchableOpacity>
                  </View>
                </GlassSurface>
              ))
            )}
          </ScrollView>
        )}
      </SafeAreaView>
    </Modal>
  );
});

const styles = StyleSheet.create({
  container: { flex: 1 },
  flex1: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: { fontFamily: FontFamily.bold, fontSize: 17 },
  modeTabs: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  modePill: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999 },
  modeText: { fontFamily: FontFamily.semiBold, fontSize: 13 },
  searchWrap: { padding: 16, paddingBottom: 8 },
  searchBoxInner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    height: 44,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 14.5,
    paddingVertical: Platform.OS === 'ios' ? 8 : 4,
  },
  listContent: { padding: 16, gap: 10 },
  areaRow: { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 12 },
  areaTitle: { fontFamily: FontFamily.bold, fontSize: 15 },
  areaSub: { fontFamily: FontFamily.regular, fontSize: 13, marginTop: 2 },
  centerPinOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 80,
  },
  pinBubble: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinDot: { width: 6, height: 6, borderRadius: 3, marginTop: 4 },
  mapFooter: { padding: 16, gap: 12, borderTopWidth: StyleSheet.hairlineWidth },
  mapPrivacyNote: { fontFamily: FontFamily.regular, fontSize: 12.5, lineHeight: 17 },
  confirmBtn: { height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  confirmBtnText: { fontFamily: FontFamily.bold, fontSize: 15 },
  addSavedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  addSavedText: { fontFamily: FontFamily.semiBold, fontSize: 14 },
  addForm: { padding: 14, gap: 12 },
  presetLabels: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  presetChip: { paddingHorizontal: 11, paddingVertical: 6, borderRadius: 999 },
  labelInput: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontFamily: FontFamily.medium,
    fontSize: 14,
  },
  addFormActions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 16 },
  saveSmallBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10 },
  emptySaved: { padding: 24, alignItems: 'center', gap: 8, marginTop: 10 },
  savedRow: { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 12 },
  savedTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  defaultPill: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999 },
  defaultPillText: { fontFamily: FontFamily.bold, fontSize: 10 },
  savedActions: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  renameRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});

export default LocationSelectionModal;

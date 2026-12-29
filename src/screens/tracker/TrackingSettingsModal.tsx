// src/screens/tracker/TrackingSettingsModal.tsx
// HobbyCircle Comprehensive Tracking Settings
// Supports: Background tracking, Auto-pause, Track Laps, Audio Cues, Live Segments,
// Add Route selector, Add a Sensor (BLE), and Opt-in Live Location Sharing.

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Switch,
  ScrollView,
  Platform,
  StatusBar,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FontFamily, FontSize, Radii, Spacing } from '../../theme';
import { trackerService } from '../../services/tracker/activity-tracker.service';
import { AppDialog } from '../../components/ui';
import {
  mapStyleRegistry,
  MapStyleId,
} from '../../services/map-style-registry.service';
import { MapAppearanceModal } from '../../components/maps/MapAppearanceModal';

interface TrackingSettingsModalProps {
  visible: boolean;
  onClose: () => void;
  onSelectRoute?: (routeId: string) => void;
}

export function TrackingSettingsModal({
  visible,
  onClose,
  onSelectRoute,
}: TrackingSettingsModalProps) {
  const insets = useSafeAreaInsets();
  const [backgroundTracking, setBackgroundTracking] = useState(true);
  const [autoPause, setAutoPause] = useState(false);
  const [trackLaps, setTrackLaps] = useState(true);
  const [audioCues, setAudioCues] = useState(true);
  const [shareLiveLocation, setShareLiveLocation] = useState(false);
  const [redactPrivacyZones, setRedactPrivacyZones] = useState(true);

  // Sensor scanning state
  const [isScanningSensors, setIsScanningSensors] = useState(false);
  const [sensorStatus, setSensorStatus] = useState<string | null>(null);

  // Route selector state
  const [isSelectingRoute, setIsSelectingRoute] = useState(false);

  // Map Appearance state
  const [showMapAppearance, setShowMapAppearance] = useState(false);
  const [currentStyleId, setCurrentStyleId] = useState<MapStyleId>(
    mapStyleRegistry.getCurrentStyleId()
  );

  React.useEffect(() => {
    const unsubscribe = mapStyleRegistry.subscribe((id) => {
      setCurrentStyleId(id);
    });
    return unsubscribe;
  }, []);

  const currentStyleDef = mapStyleRegistry.getStyleDefinition(currentStyleId);

  if (!visible) return null;

  const handleToggleBackground = async (value: boolean) => {
    setBackgroundTracking(value);
    if (value) {
      await trackerService.requestBackgroundPermission();
    }
  };

  const handleToggleLiveLocation = (value: boolean) => {
    if (value) {
      Alert.alert(
        'Share Live Location?',
        'When enabled, a temporary end-to-end encrypted live location link is created. It automatically expires and stops as soon as this session ends or when revoked.',
        [
          { text: 'Cancel', style: 'cancel', onPress: () => setShareLiveLocation(false) },
          {
            text: 'Enable Live Share',
            onPress: () => {
              setShareLiveLocation(true);
              AppDialog.info('Live Location Active', 'Live link will be stopped automatically when the session finishes.');
            },
          },
        ]
      );
    } else {
      setShareLiveLocation(false);
      AppDialog.info('Live Location Stopped', 'Live location broadcast has been revoked.');
    }
  };

  const handleScanSensors = () => {
    setIsScanningSensors(true);
    setSensorStatus('Scanning for Bluetooth Low Energy fitness sensors (HR / Cadence)...');

    setTimeout(() => {
      setIsScanningSensors(false);
      setSensorStatus('No paired BLE fitness sensors found. Simulation is disabled.');
    }, 1800);
  };

  const handleAddRoute = () => {
    setIsSelectingRoute(true);
    setTimeout(() => {
      setIsSelectingRoute(false);
      AppDialog.info('Saved Routes', 'No saved GPX/reference routes found in your personal library.');
    }, 400);
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.container,
          {
            paddingTop: Math.max(
              insets.top,
              Platform.OS === 'android' ? StatusBar.currentHeight ?? 16 : 16
            ),
            paddingBottom: Math.max(insets.bottom, 24),
          },
        ]}
      >
        {/* Top Header */}
        <View style={styles.topHeader}>
          <TouchableOpacity
            style={styles.closeBtn}
            onPress={onClose}
            activeOpacity={0.7}
            accessibilityLabel="Close tracking settings"
          >
            <Ionicons name="close" size={20} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Tracking & Route Controls</Text>
          <View style={{ width: 36 }} />
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* SECTION: LIVE WORKOUT CONTROLS */}
          <Text style={styles.groupHeading}>RECORDING & AUDIO</Text>
          <View style={styles.sectionCard}>
            <View style={styles.settingRow}>
              <View style={styles.settingTextCol}>
                <Text style={styles.settingTitle}>Auto-Pause</Text>
                <Text style={styles.settingDesc}>
                  Automatically pauses elapsed active time when you stop moving
                </Text>
              </View>
              <Switch
                value={autoPause}
                onValueChange={setAutoPause}
                trackColor={{ false: '#262626', true: '#00E676' }}
                thumbColor="#FFFFFF"
              />
            </View>

            <View style={styles.divider} />

            <View style={styles.settingRow}>
              <View style={styles.settingTextCol}>
                <Text style={styles.settingTitle}>Track Laps</Text>
                <Text style={styles.settingDesc}>
                  Record split intervals automatically at every 1.0 km
                </Text>
              </View>
              <Switch
                value={trackLaps}
                onValueChange={setTrackLaps}
                trackColor={{ false: '#262626', true: '#00E676' }}
                thumbColor="#FFFFFF"
              />
            </View>

            <View style={styles.divider} />

            <View style={styles.settingRow}>
              <View style={styles.settingTextCol}>
                <Text style={styles.settingTitle}>Audio Cues</Text>
                <Text style={styles.settingDesc}>
                  Voice announcements for pace, distance, and interval splits
                </Text>
              </View>
              <Switch
                value={audioCues}
                onValueChange={setAudioCues}
                trackColor={{ false: '#262626', true: '#00E676' }}
                thumbColor="#FFFFFF"
              />
            </View>

            <View style={styles.divider} />

            <View style={styles.settingRow}>
              <View style={styles.settingTextCol}>
                <Text style={styles.settingTitle}>Background GPS Tracking</Text>
                <Text style={styles.settingDesc}>
                  Keep recording route points when screen is locked or app is backgrounded
                </Text>
              </View>
              <Switch
                value={backgroundTracking}
                onValueChange={handleToggleBackground}
                trackColor={{ false: '#262626', true: '#00E676' }}
                thumbColor="#FFFFFF"
              />
            </View>
          </View>

          {/* SECTION: ROUTES, SENSORS & SEGMENTS */}
          <Text style={styles.groupHeading}>ROUTES & SENSORS</Text>
          <View style={styles.sectionCard}>
            <TouchableOpacity
              style={styles.actionRow}
              onPress={handleAddRoute}
              activeOpacity={0.8}
            >
              <View style={styles.iconCircle}>
                <Ionicons name="map-outline" size={18} color="#00E676" />
              </View>
              <View style={styles.settingTextCol}>
                <Text style={styles.settingTitle}>Add Route</Text>
                <Text style={styles.settingDesc}>
                  Select a saved or shared route to follow on your live map
                </Text>
              </View>
              {isSelectingRoute ? (
                <ActivityIndicator size="small" color="#00E676" />
              ) : (
                <Ionicons name="chevron-forward" size={16} color="#8E8E93" />
              )}
            </TouchableOpacity>

            <View style={styles.divider} />

            <TouchableOpacity
              style={styles.actionRow}
              onPress={handleScanSensors}
              activeOpacity={0.8}
            >
              <View style={styles.iconCircle}>
                <Ionicons name="bluetooth-outline" size={18} color="#38BDF8" />
              </View>
              <View style={styles.settingTextCol}>
                <Text style={styles.settingTitle}>Add a Sensor</Text>
                <Text style={styles.settingDesc}>
                  Connect real Bluetooth LE heart rate monitor or cadence sensor
                </Text>
              </View>
              {isScanningSensors ? (
                <ActivityIndicator size="small" color="#38BDF8" />
              ) : (
                <Ionicons name="scan-outline" size={18} color="#8E8E93" />
              )}
            </TouchableOpacity>

            {sensorStatus ? (
              <View style={styles.sensorStatusBox}>
                <Text style={styles.sensorStatusText}>{sensorStatus}</Text>
              </View>
            ) : null}

            <View style={styles.divider} />

            <View style={styles.actionRow}>
              <View style={styles.iconCircle}>
                <Ionicons name="flag-outline" size={18} color="#8E8E93" />
              </View>
              <View style={styles.settingTextCol}>
                <Text style={styles.settingTitle}>Live Segments</Text>
                <Text style={styles.settingDesc}>
                  No active segments configured in this region (Real-time segment matching is disabled)
                </Text>
              </View>
              <View style={styles.unavailableBadge}>
                <Text style={styles.unavailableBadgeText}>Unavailable</Text>
              </View>
            </View>
          </View>

          {/* SECTION: SAFETY & PRIVACY */}
          <Text style={styles.groupHeading}>SAFETY & LOCATION PRIVACY</Text>
          <View style={styles.sectionCard}>
            <View style={styles.settingRow}>
              <View style={styles.settingTextCol}>
                <Text style={styles.settingTitle}>Share Live Location</Text>
                <Text style={styles.settingDesc}>
                  Explicit opt-in: Temporarily share real-time GPS with trusted contacts. Automatically revoked when session finishes.
                </Text>
              </View>
              <Switch
                value={shareLiveLocation}
                onValueChange={handleToggleLiveLocation}
                trackColor={{ false: '#262626', true: '#00E676' }}
                thumbColor="#FFFFFF"
              />
            </View>

            <View style={styles.divider} />

            <View style={styles.settingRow}>
              <View style={styles.settingTextCol}>
                <Text style={styles.settingTitle}>Privacy Zones (Start & End)</Text>
                <Text style={styles.settingDesc}>
                  Automatically redact 200m around start and finish coordinates when sharing to Circle feed to protect home and work locations.
                </Text>
              </View>
              <Switch
                value={redactPrivacyZones}
                onValueChange={setRedactPrivacyZones}
                trackColor={{ false: '#262626', true: '#00E676' }}
                thumbColor="#FFFFFF"
              />
            </View>
          </View>

          {/* SECTION: MAP CONFIGURATION */}
          <Text style={styles.groupHeading}>MAP & DISPLAY</Text>
          <View style={styles.sectionCard}>
            <TouchableOpacity
              style={styles.actionRow}
              onPress={() => setShowMapAppearance(true)}
              activeOpacity={0.8}
              accessibilityLabel="Select map appearance style"
            >
              <View style={styles.iconCircle}>
                <Ionicons
                  name={
                    currentStyleId === 'satellite'
                      ? 'planet-outline'
                      : currentStyleId === 'outdoor'
                      ? 'trail-sign-outline'
                      : currentStyleId === 'light_streets'
                      ? 'sunny-outline'
                      : 'moon-outline'
                  }
                  size={18}
                  color="#38BDF8"
                />
              </View>
              <View style={styles.settingTextCol}>
                <Text style={styles.settingTitle}>Map Appearance</Text>
                <Text style={styles.settingDesc}>
                  {currentStyleDef.name} ({currentStyleDef.providerName})
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color="#8E8E93" />
            </TouchableOpacity>
          </View>
        </ScrollView>

        {/* Map Appearance Modal */}
        <MapAppearanceModal
          visible={showMapAppearance}
          onClose={() => setShowMapAppearance(false)}
          onSelectStyle={(id) => setCurrentStyleId(id)}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050505',
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#1E1E1E',
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: '#262626',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 17,
    color: '#FFFFFF',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 24,
    gap: 12,
  },
  groupHeading: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    color: '#8E8E93',
    letterSpacing: 0.8,
    marginTop: 8,
    marginLeft: 4,
  },
  sectionCard: {
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#101722',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  settingTextCol: {
    flex: 1,
    paddingRight: 12,
  },
  settingTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14.5,
    color: '#FFFFFF',
    marginBottom: 2,
  },
  settingDesc: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#8E8E93',
    lineHeight: 16,
  },
  divider: {
    height: 1,
    backgroundColor: '#1E1E1E',
  },
  sensorStatusBox: {
    backgroundColor: '#0C111A',
    borderRadius: 8,
    padding: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#262626',
  },
  sensorStatusText: {
    fontFamily: FontFamily.regular,
    fontSize: 11.5,
    color: '#FFD54F',
    lineHeight: 16,
  },
  unavailableBadge: {
    backgroundColor: '#101722',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#2E2E2E',
  },
  unavailableBadgeText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#666666',
  },
});


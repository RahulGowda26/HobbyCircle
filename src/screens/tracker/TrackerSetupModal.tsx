// src/screens/tracker/TrackerSetupModal.tsx
// Screen 1 & 2 in Reference: Track Setup, Activity Type Selection & Permission Explanation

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
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FontFamily, FontSize, Radii, Spacing } from '../../theme';
import type { TrackedActivityType } from '../../types/tracker';
import { trackerService } from '../../services/tracker/activity-tracker.service';

interface TrackerSetupModalProps {
  visible: boolean;
  onClose: () => void;
  onStartTracking: (activityType: TrackedActivityType) => void;
}

const ACTIVITY_OPTIONS: {
  type: TrackedActivityType;
  title: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { type: 'run', title: 'Run', subtitle: 'Build endurance', icon: 'walk-outline' },
  { type: 'walk', title: 'Walk', subtitle: 'Stay active', icon: 'footsteps-outline' },
  { type: 'cycle', title: 'Cycle', subtitle: 'Explore further', icon: 'bicycle-outline' },
  { type: 'hike', title: 'Hike', subtitle: 'Discover more', icon: 'trail-sign-outline' },
];

export function TrackerSetupModal({
  visible,
  onClose,
  onStartTracking,
}: TrackerSetupModalProps) {
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState<'choose_type' | 'permissions'>('choose_type');
  const [selectedType, setSelectedType] = useState<TrackedActivityType>('run');
  const [hasFgPerm, setHasFgPerm] = useState(false);
  const [hasBgPerm, setHasBgPerm] = useState(false);
  const [isRequesting, setIsRequesting] = useState(false);

  useEffect(() => {
    if (visible) {
      setStep('choose_type');
      trackerService.checkPermissions().then((perms) => {
        setHasFgPerm(perms.foreground);
        setHasBgPerm(perms.background);
      });
    }
  }, [visible]);

  const handleContinue = () => {
    if (hasFgPerm) {
      onStartTracking(selectedType);
      onClose();
    } else {
      setStep('permissions');
    }
  };

  const handleRequestForeground = async () => {
    setIsRequesting(true);
    try {
      const granted = await trackerService.requestForegroundPermission();
      setHasFgPerm(granted);
      if (granted) {
        onStartTracking(selectedType);
        onClose();
      }
    } finally {
      setIsRequesting(false);
    }
  };

  const handleRequestBackground = async () => {
    setIsRequesting(true);
    try {
      const granted = await trackerService.requestBackgroundPermission();
      setHasBgPerm(granted);
    } finally {
      setIsRequesting(false);
    }
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.container,
          {
            paddingTop: Math.max(insets.top, Platform.OS === 'android' ? StatusBar.currentHeight ?? 24 : 24),
            paddingBottom: Math.max(insets.bottom, 24),
          },
        ]}
      >
        {/* Top Header */}
        <View style={styles.topHeader}>
          {step === 'permissions' ? (
            <TouchableOpacity
              style={styles.backBtn}
              onPress={() => setStep('choose_type')}
              activeOpacity={0.7}
            >
              <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
            </TouchableOpacity>
          ) : (
            <Text style={styles.brandTitle}>Foray</Text>
          )}

          <TouchableOpacity
            style={styles.closeBtn}
            onPress={onClose}
            activeOpacity={0.7}
            accessibilityLabel="Close tracker setup"
          >
            <Ionicons name="close" size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {step === 'choose_type' ? (
          /* Step 1: Choose Activity Type */
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.headerBlock}>
              <Text style={styles.screenHeading}>Track an Activity</Text>
              <Text style={styles.subHeading}>
                Record your route, track your progress and share it with your circle.
              </Text>
            </View>

            {/* 2x2 Activity Grid */}
            <View style={styles.gridContainer}>
              {ACTIVITY_OPTIONS.map((opt) => {
                const isSelected = selectedType === opt.type;
                return (
                  <TouchableOpacity
                    key={opt.type}
                    style={[
                      styles.typeCard,
                      isSelected && styles.typeCardSelected,
                    ]}
                    onPress={() => setSelectedType(opt.type)}
                    activeOpacity={0.8}
                  >
                    <View
                      style={[
                        styles.iconCircle,
                        isSelected && styles.iconCircleSelected,
                      ]}
                    >
                      <Ionicons
                        name={opt.icon}
                        size={26}
                        color={isSelected ? '#050505' : '#FFFFFF'}
                      />
                    </View>
                    <Text
                      style={[
                        styles.typeTitle,
                        isSelected && styles.typeTitleSelected,
                      ]}
                    >
                      {opt.title}
                    </Text>
                    <Text style={styles.typeSubtitle}>{opt.subtitle}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Explanatory Bullet Points */}
            <View style={styles.infoList}>
              <View style={styles.infoItem}>
                <View style={styles.infoIconWrap}>
                  <Ionicons name="navigate-outline" size={18} color="#FFFFFF" />
                </View>
                <View style={styles.infoTextCol}>
                  <Text style={styles.infoTitle}>Uses your location</Text>
                  <Text style={styles.infoDesc}>
                    To record your route and calculate distance, pace or speed.
                  </Text>
                </View>
              </View>

              <View style={styles.infoItem}>
                <View style={styles.infoIconWrap}>
                  <Ionicons name="time-outline" size={18} color="#FFFFFF" />
                </View>
                <View style={styles.infoTextCol}>
                  <Text style={styles.infoTitle}>Works in background</Text>
                  <Text style={styles.infoDesc}>
                    Keep tracking even when the screen is off (with permission).
                  </Text>
                </View>
              </View>

              <View style={styles.infoItem}>
                <View style={styles.infoIconWrap}>
                  <Ionicons name="lock-closed-outline" size={18} color="#FFFFFF" />
                </View>
                <View style={styles.infoTextCol}>
                  <Text style={styles.infoTitle}>Your data, your choice</Text>
                  <Text style={styles.infoDesc}>
                    Sessions are private by default. Share only when you want to.
                  </Text>
                </View>
              </View>
            </View>

            {/* Primary Action Button */}
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={handleContinue}
              activeOpacity={0.85}
            >
              <Text style={styles.primaryBtnText}>Continue</Text>
              <Ionicons name="arrow-forward" size={18} color="#050505" style={{ marginLeft: 6 }} />
            </TouchableOpacity>
          </ScrollView>
        ) : (
          /* Step 2: Permission Request */
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.permHeroWrap}>
              <View style={styles.permIconCircle}>
                <Ionicons name="location" size={42} color="#00E676" />
              </View>
              <Text style={styles.screenHeading}>Allow Location Access</Text>
              <Text style={styles.subHeading}>
                We need your location to track your route, distance, pace and more.
              </Text>
            </View>

            {/* Permission explanation items */}
            <View style={styles.infoList}>
              <View style={styles.infoItem}>
                <View style={[styles.infoIconWrap, { backgroundColor: '#1C1C1E' }]}>
                  <Ionicons name="radio-outline" size={18} color="#00E676" />
                </View>
                <View style={styles.infoTextCol}>
                  <Text style={styles.infoTitle}>Accurate tracking</Text>
                  <Text style={styles.infoDesc}>
                    Record your route using genuine GPS coordinates.
                  </Text>
                </View>
              </View>

              <View style={styles.infoItem}>
                <View style={[styles.infoIconWrap, { backgroundColor: '#1C1C1E' }]}>
                  <Ionicons name="moon-outline" size={18} color="#00E676" />
                </View>
                <View style={styles.infoTextCol}>
                  <Text style={styles.infoTitle}>Background tracking</Text>
                  <Text style={styles.infoDesc}>
                    Keep recording when the screen is locked or app is in background.
                  </Text>
                </View>
              </View>

              <View style={styles.infoItem}>
                <View style={[styles.infoIconWrap, { backgroundColor: '#1C1C1E' }]}>
                  <Ionicons name="shield-checkmark-outline" size={18} color="#00E676" />
                </View>
                <View style={styles.infoTextCol}>
                  <Text style={styles.infoTitle}>You're in control</Text>
                  <Text style={styles.infoDesc}>
                    Sessions are strictly private by default. You can change permissions anytime.
                  </Text>
                </View>
              </View>
            </View>

            {/* Permission Action Buttons */}
            <View style={styles.permActionsCol}>
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={handleRequestForeground}
                activeOpacity={0.85}
                disabled={isRequesting}
              >
                <Text style={styles.primaryBtnText}>
                  {hasFgPerm ? 'Start Recording' : 'Allow While Using App'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.secondaryBtn}
                onPress={handleRequestBackground}
                activeOpacity={0.8}
                disabled={isRequesting}
              >
                <Text style={styles.secondaryBtnText}>
                  {hasBgPerm ? 'Background Access Granted ✓' : 'Allow Background Tracking'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.linkBtn}
                onPress={onClose}
                activeOpacity={0.7}
              >
                <Text style={styles.linkBtnText}>Not Now</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        )}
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
    paddingVertical: 12,
  },
  brandTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 20,
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  backBtn: {
    padding: 6,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#262626',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 32,
  },
  headerBlock: {
    marginTop: 8,
    marginBottom: 24,
  },
  screenHeading: {
    fontFamily: FontFamily.bold,
    fontSize: 26,
    color: '#FFFFFF',
    letterSpacing: -0.4,
    marginBottom: 8,
  },
  subHeading: {
    fontFamily: FontFamily.regular,
    fontSize: 14.5,
    color: '#8E8E93',
    lineHeight: 21,
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 28,
  },
  typeCard: {
    width: '48%',
    backgroundColor: '#12141C',
    borderWidth: 1.5,
    borderColor: '#101722',
    borderRadius: 18,
    padding: 16,
    alignItems: 'flex-start',
  },
  typeCardSelected: {
    backgroundColor: '#1C1C1E',
    borderColor: '#FFFFFF',
  },
  iconCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#1E2330',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  iconCircleSelected: {
    backgroundColor: '#FFFFFF',
  },
  typeTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 17,
    color: '#FFFFFF',
    marginBottom: 3,
  },
  typeTitleSelected: {
    color: '#FFFFFF',
  },
  typeSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#8E8E93',
  },
  infoList: {
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: '#101722',
    borderRadius: 18,
    padding: 16,
    gap: 16,
    marginBottom: 32,
  },
  infoItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
  },
  infoIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#101722',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  infoTextCol: {
    flex: 1,
  },
  infoTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14.5,
    color: '#FFFFFF',
    marginBottom: 2,
  },
  infoDesc: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    color: '#8E8E93',
    lineHeight: 18,
  },
  primaryBtn: {
    height: 52,
    backgroundColor: '#FFFFFF',
    borderRadius: 26,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  primaryBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    color: '#050505',
  },
  permHeroWrap: {
    alignItems: 'center',
    marginTop: 16,
    marginBottom: 28,
    textAlign: 'center',
  },
  permIconCircle: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: 'rgba(0, 230, 118, 0.12)',
    borderWidth: 1.5,
    borderColor: 'rgba(0, 230, 118, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  permActionsCol: {
    gap: 12,
    alignItems: 'center',
  },
  secondaryBtn: {
    height: 50,
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#2E2E2E',
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  secondaryBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 15,
    color: '#FFFFFF',
  },
  linkBtn: {
    paddingVertical: 8,
  },
  linkBtnText: {
    fontFamily: FontFamily.medium,
    fontSize: 14,
    color: '#8E8E93',
  },
});

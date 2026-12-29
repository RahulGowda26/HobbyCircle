// HomeTrackActivitySection — Section 1 of redesigned FORAY Home Screen
// Quick Tracking: single prominent entry point ("Start Tracking") or active session resume.
// Reuses hobbySessionService cleanly with zero individual sport shortcut buttons on Home.

import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily } from '../../../theme';
import { hobbySessionService } from '../../../services/tracker/hobby-session.service';
import type { LiveSessionState } from '../../../types/hobby-session';
import { GlassSurface, useGlassTokens } from '../../../components/ui';

export interface HomeTrackActivitySectionProps {
  onPressStartTracking: () => void;
  onPressContinueTracking: () => void;
  onPressSeeAll: () => void;
  onPressViewPastTracks?: () => void;
}

function formatElapsed(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) return `${hrs}:${pad(mins)}:${pad(secs)}`;
  return `${pad(mins)}:${pad(secs)}`;
}

export const HomeTrackActivitySection = React.memo(function HomeTrackActivitySection({
  onPressStartTracking,
  onPressContinueTracking,
  onPressSeeAll,
  onPressViewPastTracks,
}: HomeTrackActivitySectionProps) {
  const glass = useGlassTokens();
  const [liveState, setLiveState] = useState<LiveSessionState>(() =>
    hobbySessionService.getState()
  );

  useEffect(() => {
    const unsub = hobbySessionService.subscribe((next) => {
      setLiveState(next);
    });
    return () => unsub();
  }, []);

  const isSessionActive =
    liveState.status === 'recording' || liveState.status === 'paused';

  return (
    <View style={styles.section}>
      <View style={styles.headerRow}>
        <Text style={[styles.heading, { color: glass.textPrimary }]}>Track Activity</Text>
        <TouchableOpacity
          onPress={onPressSeeAll}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel="See all tracking history"
        >
          <Text style={[styles.seeAll, { color: glass.textSecondary }]}>See all →</Text>
        </TouchableOpacity>
      </View>

      {isSessionActive ? (
        <GlassSurface level="primary" borderRadius={16} contentStyle={styles.containerInner}>
          <View style={styles.activeTopRow}>
            <View
              style={[
                styles.liveBadge,
                { backgroundColor: glass.pillTint, borderColor: glass.pillBorder },
              ]}
            >
              <View style={[styles.liveDot, { backgroundColor: glass.textPrimary }]} />
              <Text style={[styles.liveBadgeText, { color: glass.textPrimary }]}>
                {liveState.status === 'paused' ? 'Paused' : 'In Progress'}
              </Text>
            </View>
            <Text style={[styles.timerText, { color: glass.textPrimary }]}>
              {formatElapsed(liveState.durationSeconds)}
            </Text>
          </View>

          <Text style={[styles.activeTitle, { color: glass.textPrimary }]}>
            {liveState.template?.hobbyName || 'Active Session'}
          </Text>
          <Text style={[styles.activeSub, { color: glass.textSecondary }]}>
            {liveState.distanceMeters > 0
              ? `${(liveState.distanceMeters / 1000).toFixed(2)} km recorded`
              : 'Tracking active — tap to resume live view'}
          </Text>

          <TouchableOpacity
            style={[styles.ctaPrimary, { backgroundColor: glass.controlActiveBg }]}
            onPress={onPressContinueTracking}
            activeOpacity={0.88}
            accessibilityRole="button"
            accessibilityLabel="Continue tracking active session"
          >
            <Ionicons name="play" size={15} color={glass.controlActiveText} />
            <Text style={[styles.ctaPrimaryText, { color: glass.controlActiveText }]}>
              Continue Tracking
            </Text>
          </TouchableOpacity>
        </GlassSurface>
      ) : (
        <GlassSurface level="primary" borderRadius={16} contentStyle={styles.containerInner}>
          <Text style={[styles.title, { color: glass.textPrimary }]}>
            Log a live or manual session
          </Text>
          <Text style={[styles.subtitle, { color: glass.textSecondary }]}>
            Choose your activity, track routes or time, and review it in your activity history.
          </Text>
          <TouchableOpacity
            style={[styles.ctaPrimary, { backgroundColor: glass.controlActiveBg }]}
            onPress={onPressStartTracking}
            activeOpacity={0.88}
            accessibilityRole="button"
            accessibilityLabel="Start tracking an activity"
          >
            <Ionicons
              name="radio-button-on-outline"
              size={16}
              color={glass.controlActiveText}
            />
            <Text style={[styles.ctaPrimaryText, { color: glass.controlActiveText }]}>
              Start Tracking
            </Text>
          </TouchableOpacity>

          {/* Secondary Action: View Past Tracks */}
          <TouchableOpacity
            style={[
              styles.ctaSecondary,
              {
                backgroundColor: glass.pillTint,
                borderColor: glass.pillBorder,
              },
            ]}
            onPress={onPressViewPastTracks || onPressSeeAll}
            activeOpacity={0.82}
            accessibilityRole="button"
            accessibilityLabel="View past tracks"
          >
            <Ionicons
              name="time-outline"
              size={15}
              color={glass.textPrimary}
            />
            <Text style={[styles.ctaSecondaryText, { color: glass.textPrimary }]}>
              View Past Tracks
            </Text>
          </TouchableOpacity>
        </GlassSurface>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  section: {
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 6,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  heading: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  seeAll: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#A1A8B3',
  },
  containerInner: {
    padding: 16,
  },
  title: {
    fontFamily: FontFamily.semiBold,
    fontSize: 16,
    marginBottom: 4,
  },
  subtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 14,
  },
  activeTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FFFFFF',
  },
  liveBadgeText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    color: '#FFFFFF',
  },
  timerText: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: '#FFFFFF',
  },
  activeTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 17,
    color: '#FFFFFF',
    marginBottom: 2,
  },
  activeSub: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#A1A8B3',
    marginBottom: 14,
  },
  ctaPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingVertical: 13,
  },
  ctaPrimaryText: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
    color: '#050505',
  },
  ctaSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 11,
    marginTop: 10,
  },
  ctaSecondaryText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13.5,
  },
});

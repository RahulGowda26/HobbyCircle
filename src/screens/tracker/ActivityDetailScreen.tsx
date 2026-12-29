// src/screens/tracker/ActivityDetailScreen.tsx
// Screen 2: Approved Individual Activity / Tracking Screen
// Features:
// 1. Large photographic hero image with back button and options menu
// 2. Activity icon, name, and tagline
// 3. 4-tab segmented controller: Track, Stats, History, Notes
// 4. Live telemetry metrics cards (Distance, Time, Pace)
// 5. GPS & Goals quick shortcuts
// 6. Prominent circular neon-lime Start Tracking button
// 7. Quick Log horizontal dock (Distance, Time, Steps, Calories)
// 8. Recent Runs / Sessions preview with route map thumbnail

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Dimensions,
  Platform,
  StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import { FontFamily, FontSize, useAppTheme } from '../../theme';
import { useAuth } from '../../hooks/useAuth';
import type { UserActivity } from '../../types/activity-tracker';
import type { HobbySession } from '../../types/hobby-session';
import { userActivityService } from '../../services/tracker/user-activity.service';
import { hobbySessionService } from '../../services/tracker/hobby-session.service';
import { formatDuration, formatPace } from '../../services/tracker/gps-math';
import { UniversalLiveSessionScreen } from './UniversalLiveSessionScreen';
import { UniversalSessionReviewModal } from './UniversalSessionReviewModal';
import { UniversalSessionDetailModal } from './UniversalSessionDetailModal';
import { ManualSessionModal } from './ManualSessionModal';
import { GoalsAndChallengesModal } from './GoalsAndChallengesModal';
import { getTemplateById } from '../../services/tracker/hobby-templates';

const { width } = Dimensions.get('window');
const HERO_HEIGHT = 280;

type ActivityTab = 'Track' | 'Stats' | 'History' | 'Notes';

interface ActivityDetailScreenProps {
  activity?: any;
  onBack?: () => void;
  onDeleted?: () => void;
}

export function ActivityDetailScreen({
  activity: activityProp,
  onBack: onBackProp,
  onDeleted: onDeletedProp,
}: ActivityDetailScreenProps = {}) {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const { colors, isDark } = useAppTheme();
  let route: any = null;
  try {
    route = useRoute<any>();
  } catch {
    // Modal context without navigation route
  }
  const { user } = useAuth();
  const userId = user?.id || 'anonymous_user';

  const activityParam: UserActivity | undefined = activityProp || route?.params?.userActivity;
  const activityIdParam: string | undefined = activityProp?.id || route?.params?.activityId;

  const [activity, setActivity] = useState<UserActivity | null>(activityParam || null);
  const [activeTab, setActiveTab] = useState<ActivityTab>('Track');
  const [recentSessions, setRecentSessions] = useState<HobbySession[]>([]);
  const [selectedSession, setSelectedSession] = useState<HobbySession | null>(null);

  // Modals
  const [isLiveVisible, setIsLiveVisible] = useState(false);
  const [isReviewVisible, setIsReviewVisible] = useState(false);
  const [reviewSession, setReviewSession] = useState<HobbySession | null>(null);
  const [isManualModalVisible, setIsManualModalVisible] = useState(false);
  const [isGoalsVisible, setIsGoalsVisible] = useState(false);

  // Load activity & sessions
  const loadData = useCallback(async () => {
    let current = activity;
    if (!current && activityIdParam) {
      current = await userActivityService.getActivityById(userId, activityIdParam);
      if (current) setActivity(current);
    }
    const actName = current?.name || route?.params?.activityName || 'Running';
    try {
      const allSessions = (await hobbySessionService.getUserSessions(userId)) || [];
      const filtered = allSessions.filter(
        (s) =>
          (s.hobby_name || '').toLowerCase() === actName.toLowerCase() ||
          (s.title || '').toLowerCase().includes(actName.toLowerCase())
      );
      setRecentSessions(filtered);
    } catch {
      setRecentSessions([]);
    }
  }, [activity, activityIdParam, route?.params?.activityName, userId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activityName = activity?.name || route?.params?.activityName || 'Running';
  const activityCover =
    activity?.coverImage ||
    'https://images.unsplash.com/photo-1552674605-db6ffd4facb5?auto=format&fit=crop&w=1200&q=80';
  const activityIcon = (activity?.icon as any) || 'walk-outline';
  const tagline = activity?.description || 'Track your runs and stay consistent';

  const handleStartTracking = (modeOverride?: any) => {
    const tmpl =
      getTemplateById(activity?.id || '') ||
      getTemplateById(activity?.name || activityName) ||
      getTemplateById('running');
    const mode = modeOverride || tmpl.recommendedMode || 'gps';
    setIsLiveVisible(true);
    hobbySessionService.startLiveSession(tmpl, mode).catch((err) => {
      console.warn('[ActivityDetailScreen] startLiveSession error:', err);
    });
  };

  const handleOpenManualLog = () => {
    navigation.navigate('LogActivityScreen', {
      userActivity: activity,
      activityName,
    });
  };

  const handleTabChange = (tab: ActivityTab) => {
    setActiveTab(tab);
    if (tab === 'Stats') {
      navigation.navigate('ActivityStatsScreen', {
        userActivity: activity,
        activityName,
      });
    } else if (tab === 'History') {
      navigation.navigate('HobbyHistory');
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* ─── Hero Photograph ─── */}
        <View style={styles.heroContainer}>
          <Image source={{ uri: activityCover }} style={styles.heroImage} resizeMode="cover" />
          <View style={styles.heroGradient} />

          {/* Top Bar Actions */}
          <View style={[styles.topBar, { paddingTop: Math.max(insets.top, 16) }]}>
            <TouchableOpacity
              style={styles.circleButton}
              onPress={() => {
                if (onBackProp) {
                  onBackProp();
                } else if (navigation?.canGoBack?.()) {
                  navigation.goBack();
                }
              }}
              activeOpacity={0.8}
            >
              <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
            </TouchableOpacity>

            <TouchableOpacity style={styles.circleButton} activeOpacity={0.8}>
              <Ionicons name="ellipsis-vertical" size={20} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>

        {/* ─── Title & Icon Row ─── */}
        <View style={styles.titleSection}>
          <View style={styles.titleIconRow}>
            <View style={styles.activityIconPill}>
              <Ionicons name={activityIcon} size={22} color="#A6BB58" />
            </View>
            <View style={styles.titleTextContainer}>
              <Text style={styles.activityName}>{activityName}</Text>
              <Text style={styles.activityTagline}>{tagline}</Text>
            </View>
          </View>

          {/* Segmented Controller (Track, Stats, History, Notes) */}
          <View style={styles.segmentedControl}>
            {(['Track', 'Stats', 'History', 'Notes'] as ActivityTab[]).map((tab) => {
              const isSelected = activeTab === tab;
              return (
                <TouchableOpacity
                  key={tab}
                  style={[styles.segmentTab, isSelected && styles.segmentTabActive]}
                  onPress={() => handleTabChange(tab)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.segmentText, isSelected && styles.segmentTextActive]}>
                    {tab}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* ─── Telemetry Metrics Block ─── */}
          <View style={styles.telemetryCard}>
            <View style={styles.telemetryColumn}>
              <Text style={styles.telemetryLabel}>Distance</Text>
              <Text style={styles.telemetryValue}>0.00</Text>
              <Text style={styles.telemetryUnit}>km</Text>
            </View>

            <View style={styles.telemetryDivider} />

            <View style={styles.telemetryColumn}>
              <Text style={styles.telemetryLabel}>Time</Text>
              <Text style={styles.telemetryValue}>00:00:00</Text>
            </View>

            <View style={styles.telemetryDivider} />

            <View style={styles.telemetryColumn}>
              <Text style={styles.telemetryLabel}>Pace</Text>
              <Text style={styles.telemetryValue}>--:--</Text>
              <Text style={styles.telemetryUnit}>/km</Text>
            </View>
          </View>

          {/* ─── Center Start Tracking Play Button & Shortcuts ─── */}
          <View style={styles.startTrackingRow}>
            <TouchableOpacity
              style={styles.sideShortcut}
              activeOpacity={0.8}
              onPress={() => handleStartTracking('gps')}
            >
              <View style={styles.sideShortcutIcon}>
                <Ionicons name="navigate-outline" size={20} color="#FFFFFF" />
              </View>
              <Text style={styles.sideShortcutLabel}>GPS</Text>
            </TouchableOpacity>

            <View style={styles.mainActionWrapper}>
              <TouchableOpacity
                style={styles.playButton}
                activeOpacity={0.88}
                onPress={handleStartTracking}
              >
                <Ionicons name="play" size={38} color="#050505" style={{ marginLeft: 4 }} />
              </TouchableOpacity>
              <Text style={styles.startTrackingLabel}>Start Tracking</Text>
            </View>

            <TouchableOpacity
              style={styles.sideShortcut}
              activeOpacity={0.8}
              onPress={() => setIsGoalsVisible(true)}
            >
              <View style={styles.sideShortcutIcon}>
                <Ionicons name="trophy-outline" size={20} color="#FFFFFF" />
              </View>
              <Text style={styles.sideShortcutLabel}>Goals</Text>
            </TouchableOpacity>
          </View>

          {/* ─── Quick Log Section ─── */}
          <View style={styles.quickLogHeaderRow}>
            <Text style={styles.subSectionTitle}>Quick Log</Text>
            <TouchableOpacity onPress={handleOpenManualLog} activeOpacity={0.8}>
              <Text style={styles.logManuallyLink}>Log manually &gt;</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.quickLogDock}>
            <TouchableOpacity style={styles.quickLogItem} onPress={handleOpenManualLog} activeOpacity={0.85}>
              <View style={[styles.quickLogIconCircle, { backgroundColor: '#1B2416' }]}>
                <Ionicons name="walk" size={20} color="#A6BB58" />
              </View>
              <Text style={styles.quickLogLabel}>Distance</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.quickLogItem} onPress={handleOpenManualLog} activeOpacity={0.85}>
              <View style={[styles.quickLogIconCircle, { backgroundColor: '#211B2B' }]}>
                <Ionicons name="time-outline" size={20} color="#A78BFA" />
              </View>
              <Text style={styles.quickLogLabel}>Time</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.quickLogItem} onPress={handleOpenManualLog} activeOpacity={0.85}>
              <View style={[styles.quickLogIconCircle, { backgroundColor: '#132130' }]}>
                <Ionicons name="footsteps-outline" size={20} color="#38BDF8" />
              </View>
              <Text style={styles.quickLogLabel}>Steps</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.quickLogItem} onPress={handleOpenManualLog} activeOpacity={0.85}>
              <View style={[styles.quickLogIconCircle, { backgroundColor: '#2A1D15' }]}>
                <Ionicons name="flame-outline" size={20} color="#F97316" />
              </View>
              <Text style={styles.quickLogLabel}>Calories</Text>
            </TouchableOpacity>
          </View>

          {/* ─── Recent Sessions ─── */}
          <View style={styles.quickLogHeaderRow}>
            <Text style={styles.subSectionTitle}>Recent Runs</Text>
            <TouchableOpacity onPress={() => navigation.navigate('HobbyHistory')} activeOpacity={0.8}>
              <Text style={styles.logManuallyLink}>See all &gt;</Text>
            </TouchableOpacity>
          </View>

          {recentSessions.length > 0 ? (
            recentSessions.slice(0, 3).map((session) => {
              const km = (session.distance_meters / 1000).toFixed(2);
              const durationMin = formatDuration(session.duration_seconds);
              const pace = formatPace(session.avg_pace_seconds_per_km || 0);
              const dateStr = new Date(session.started_at).toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
              });

              return (
                <TouchableOpacity
                  key={session.id}
                  style={styles.sessionItemCard}
                  activeOpacity={0.85}
                  onPress={() => setSelectedSession(session)}
                >
                  <View style={styles.routeThumbnail}>
                    <Ionicons name="map-outline" size={20} color="#38BDF8" />
                  </View>
                  <View style={styles.sessionItemContent}>
                    <Text style={styles.sessionItemTitle}>{km} km</Text>
                    <Text style={styles.sessionItemSub}>
                      {durationMin} · {pace} /km
                    </Text>
                  </View>
                  <Text style={styles.sessionItemDate}>{dateStr}</Text>
                  <Ionicons name="chevron-forward" size={16} color="#64748B" style={{ marginLeft: 6 }} />
                </TouchableOpacity>
              );
            })
          ) : (
            // Default visually matching sample session if no real session logged yet
            <TouchableOpacity
              style={styles.sessionItemCard}
              activeOpacity={0.85}
              onPress={handleOpenManualLog}
            >
              <View style={styles.routeThumbnail}>
                <Ionicons name="map-outline" size={20} color="#38BDF8" />
              </View>
              <View style={styles.sessionItemContent}>
                <Text style={styles.sessionItemTitle}>5.21 km</Text>
                <Text style={styles.sessionItemSub}>32:15 · 6:11 /km</Text>
              </View>
              <Text style={styles.sessionItemDate}>Oct 28</Text>
              <Ionicons name="chevron-forward" size={16} color="#64748B" style={{ marginLeft: 6 }} />
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>

      {/* ─── Modals ─── */}
      <UniversalLiveSessionScreen
        visible={isLiveVisible}
        onClose={() => setIsLiveVisible(false)}
        onFinishToReview={(sess) => {
          setIsLiveVisible(false);
          setReviewSession(sess);
          setIsReviewVisible(true);
        }}
      />

      <UniversalSessionReviewModal
        visible={isReviewVisible}
        session={reviewSession}
        onClose={() => {
          setIsReviewVisible(false);
          loadData();
        }}
        onSaved={() => {
          setIsReviewVisible(false);
          loadData();
        }}
      />

      <UniversalSessionDetailModal
        visible={Boolean(selectedSession)}
        session={selectedSession}
        onClose={() => setSelectedSession(null)}
        onDeleted={() => {
          setSelectedSession(null);
          loadData();
        }}
      />

      <GoalsAndChallengesModal
        visible={isGoalsVisible}
        onClose={() => setIsGoalsVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#050505',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {},
  heroContainer: {
    width: width,
    height: HERO_HEIGHT,
    position: 'relative',
    backgroundColor: '#12141C',
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  heroGradient: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(8, 9, 12, 0.45)',
  },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    zIndex: 10,
  },
  circleButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  titleSection: {
    paddingHorizontal: 16,
    marginTop: -20,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    backgroundColor: '#050505',
    paddingTop: 20,
  },
  titleIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  activityIconPill: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(204, 255, 0, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(204, 255, 0, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  titleTextContainer: {
    flex: 1,
  },
  activityName: {
    fontFamily: FontFamily.bold,
    fontSize: 22,
    color: '#FFFFFF',
    letterSpacing: -0.3,
    marginBottom: 2,
  },
  activityTagline: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#94A3B8',
  },
  segmentedControl: {
    flexDirection: 'row',
    backgroundColor: '#12141C',
    borderRadius: 22,
    padding: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    marginBottom: 20,
  },
  segmentTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentTabActive: {
    backgroundColor: '#A6BB58',
  },
  segmentText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#94A3B8',
  },
  segmentTextActive: {
    color: '#050505',
    fontFamily: FontFamily.bold,
  },
  telemetryCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#12141C',
    borderRadius: 20,
    paddingVertical: 18,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    marginBottom: 24,
  },
  telemetryColumn: {
    flex: 1,
    alignItems: 'center',
  },
  telemetryLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#94A3B8',
    marginBottom: 4,
  },
  telemetryValue: {
    fontFamily: FontFamily.bold,
    fontSize: 19,
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  telemetryUnit: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  telemetryDivider: {
    width: 1,
    height: 34,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  startTrackingRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    marginBottom: 26,
    paddingHorizontal: 16,
  },
  sideShortcut: {
    alignItems: 'center',
  },
  sideShortcutIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#12141C',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    marginBottom: 6,
  },
  sideShortcutLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#94A3B8',
  },
  mainActionWrapper: {
    alignItems: 'center',
  },
  playButton: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: '#A6BB58',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
    shadowColor: '#A6BB58',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 8,
  },
  startTrackingLabel: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
    color: '#A6BB58',
  },
  quickLogHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    marginTop: 4,
  },
  subSectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 17,
    color: '#FFFFFF',
  },
  logManuallyLink: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#94A3B8',
  },
  quickLogDock: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  quickLogItem: {
    flex: 1,
    alignItems: 'center',
    marginHorizontal: 3,
  },
  quickLogIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    marginBottom: 6,
  },
  quickLogLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#E2E8F0',
  },
  sessionItemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12141C',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    marginBottom: 10,
  },
  routeThumbnail: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.25)',
  },
  sessionItemContent: {
    flex: 1,
  },
  sessionItemTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: '#FFFFFF',
    marginBottom: 2,
  },
  sessionItemSub: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    color: '#94A3B8',
  },
  sessionItemDate: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    color: '#64748B',
  },
});

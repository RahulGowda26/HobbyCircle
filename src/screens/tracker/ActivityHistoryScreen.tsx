// src/screens/tracker/ActivityHistoryScreen.tsx
// Screen 7 in Reference: Activity History with Category Filters (All, Run, Walk, Cycle, Hike) and Weekly Totals

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  RefreshControl,
  Platform,
  StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FontFamily, FontSize, Radii, Spacing } from '../../theme';
import type { TrackedActivity, TrackedActivityType } from '../../types/tracker';
import { trackerService } from '../../services/tracker/activity-tracker.service';
import { formatDuration, formatPace } from '../../services/tracker/gps-math';
import { TrackRouteMapView } from '../../components/maps/TrackRouteMapView';
import { RouteReplayModal } from './RouteReplayModal';
import { useAuth } from '../../hooks/useAuth';

interface ActivityHistoryScreenProps {
  onBack?: () => void;
  onOpenActivityDetail?: (activity: TrackedActivity) => void;
  onStartNewActivity?: () => void;
  onOpenSettings?: () => void;
}

const FILTER_TABS: { id: string; label: string; type?: TrackedActivityType }[] = [
  { id: 'all', label: 'All' },
  { id: 'run', label: 'Run', type: 'run' },
  { id: 'walk', label: 'Walk', type: 'walk' },
  { id: 'cycle', label: 'Cycle', type: 'cycle' },
  { id: 'hike', label: 'Hike', type: 'hike' },
];

export function ActivityHistoryScreen({
  onBack,
  onOpenActivityDetail,
  onStartNewActivity,
  onOpenSettings,
}: ActivityHistoryScreenProps) {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const { user } = useAuth();

  const [selectedFilter, setSelectedFilter] = useState<string>('all');
  const [activities, setActivities] = useState<TrackedActivity[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [replaySession, setReplaySession] = useState<TrackedActivity | null>(null);

  const loadActivities = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await trackerService.getUserActivities(user?.id || 'anonymous_user');
      setActivities(data || []);
    } finally {
      setIsLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadActivities();
  }, [loadActivities]);

  // Filtered activities
  const filteredList = useMemo(() => {
    if (selectedFilter === 'all') return activities;
    return activities.filter((a) => a.activity_type === selectedFilter);
  }, [activities, selectedFilter]);

  // Weekly Stats Calculation
  const weeklyStats = useMemo(() => {
    const oneWeekAgoMs = Date.now() - 7 * 24 * 3600 * 1000;
    const thisWeekItems = activities.filter(
      (a) => new Date(a.started_at).getTime() >= oneWeekAgoMs
    );

    const totalDistanceMeters = thisWeekItems.reduce((acc, a) => acc + (a.distance_meters || 0), 0);
    const totalDurationSec = thisWeekItems.reduce((acc, a) => acc + (a.duration_seconds || 0), 0);

    const hrs = Math.floor(totalDurationSec / 3600);
    const mins = Math.floor((totalDurationSec % 3600) / 60);
    const timeStr = hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;

    return {
      count: thisWeekItems.length,
      distanceKm: (totalDistanceMeters / 1000).toFixed(1),
      timeStr,
    };
  }, [activities]);

  const getActivityIcon = (type: TrackedActivityType): keyof typeof Ionicons.glyphMap => {
    switch (type) {
      case 'walk':
        return 'footsteps';
      case 'cycle':
        return 'bicycle';
      case 'hike':
        return 'trail-sign';
      default:
        return 'walk';
    }
  };

  return (
    <View
      style={[
        styles.container,
        {
          paddingTop: Math.max(
            insets.top,
            Platform.OS === 'android' ? StatusBar.currentHeight ?? 16 : 16
          ),
        },
      ]}
    >
      {/* Top Header */}
      <View style={styles.topHeader}>
        <View style={styles.headerLeft}>
          {onBack || navigation.canGoBack() ? (
            <TouchableOpacity
              style={styles.circleBtn}
              onPress={onBack || (() => navigation.goBack())}
              activeOpacity={0.7}
              accessibilityLabel="Back"
            >
              <Ionicons name="arrow-back" size={20} color="#FFFFFF" />
            </TouchableOpacity>
          ) : null}
          <Text style={styles.headerTitle}>Activity History</Text>
        </View>

        <View style={styles.headerRight}>
          <TouchableOpacity
            style={styles.circleBtn}
            onPress={onOpenSettings}
            activeOpacity={0.7}
            accessibilityLabel="Tracking settings"
          >
            <Ionicons name="settings-outline" size={18} color="#FFFFFF" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.recordNewBtn}
            onPress={onStartNewActivity}
            activeOpacity={0.85}
            accessibilityLabel="Record new activity"
          >
            <Ionicons name="add" size={18} color="#050505" />
            <Text style={styles.recordNewText}>Track</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Category Filter Pills (All, Run, Walk, Cycle, Hike) */}
      <View style={styles.filterPillsRow}>
        {FILTER_TABS.map((tab) => {
          const isSelected = selectedFilter === tab.id;
          return (
            <TouchableOpacity
              key={tab.id}
              style={[styles.pillBtn, isSelected && styles.pillBtnSelected]}
              onPress={() => setSelectedFilter(tab.id)}
              activeOpacity={0.8}
            >
              <Text style={[styles.pillBtnText, isSelected && styles.pillBtnTextSelected]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Weekly Stats Summary Bar */}
      <View style={styles.weeklySummaryCard}>
        <Text style={styles.weeklyTitle}>This Week</Text>
        <Text style={styles.weeklyMetrics}>
          {weeklyStats.count} {weeklyStats.count === 1 ? 'activity' : 'activities'} ·{' '}
          {weeklyStats.distanceKm} km · {weeklyStats.timeStr}
        </Text>
      </View>

      {/* Activity List */}
      <FlatList
        data={filteredList}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: Math.max(insets.bottom, 24) + 16 },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={loadActivities}
            tintColor="#FFFFFF"
          />
        }
        ListEmptyComponent={
          !isLoading ? (
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconWrap}>
                <Ionicons name="fitness-outline" size={40} color="#232836" />
              </View>
              <Text style={styles.emptyTitle}>No activities recorded</Text>
              <Text style={styles.emptySubtitle}>
                Hit the button below to start your first GPS tracked workout!
              </Text>
              <TouchableOpacity
                style={styles.emptyActionBtn}
                onPress={onStartNewActivity}
                activeOpacity={0.85}
              >
                <Ionicons name="play" size={16} color="#050505" style={{ marginRight: 6 }} />
                <Text style={styles.emptyActionText}>Start Tracking</Text>
              </TouchableOpacity>
            </View>
          ) : null
        }
        renderItem={({ item }) => {
          const distKm = (item.distance_meters / 1000).toFixed(2);
          const dur = formatDuration(item.duration_seconds);
          const pace =
            item.activity_type === 'cycle'
              ? `${(item.avg_speed_kmh || 0).toFixed(1)} km/h`
              : `${formatPace(item.avg_pace_seconds_per_km || 0)}/km`;

          const dateStr = new Date(item.started_at).toLocaleDateString('en-US', {
            weekday: 'short',
            day: 'numeric',
            month: 'short',
          });

          const hasPoints =
            item.route_summary?.points && item.route_summary.points.length >= 2;

          return (
            <TouchableOpacity
              style={styles.activityCard}
              onPress={() => {
                if (onOpenActivityDetail) {
                  onOpenActivityDetail(item);
                } else {
                  navigation.navigate('TrackedActivityDetail', { activity: item, activityId: item.id });
                }
              }}
              activeOpacity={0.8}
            >
              {/* Route Thumbnail on Left */}
              <View style={styles.thumbWrap}>
                {hasPoints ? (
                  <>
                    <TrackRouteMapView
                      coordinates={item.route_summary!.points}
                      currentPoint={null}
                      isLive={false}
                      interactive={false}
                      style={StyleSheet.absoluteFill}
                      showControls={false}
                      attributionBottom={-20}
                    />
                    <TouchableOpacity
                      style={styles.replayMiniBadge}
                      onPress={(e) => {
                        e.stopPropagation();
                        setReplaySession(item);
                      }}
                      activeOpacity={0.8}
                      accessibilityLabel="Play route replay"
                    >
                      <Ionicons name="play" size={10} color="#050505" />
                    </TouchableOpacity>
                  </>
                ) : (
                  <View style={styles.fallbackThumb}>
                    <Ionicons
                      name={getActivityIcon(item.activity_type)}
                      size={24}
                      color="#00E676"
                    />
                  </View>
                )}
              </View>

              {/* Middle Details */}
              <View style={styles.cardInfoCol}>
                <View style={styles.cardHeaderRow}>
                  <Text style={styles.cardTitle} numberOfLines={1}>
                    {item.title}
                  </Text>
                  {item.visibility === 'private' ? (
                    <Ionicons name="lock-closed" size={12} color="#8E8E93" />
                  ) : null}
                </View>

                <Text style={styles.cardMetrics}>
                  {distKm} km · {dur} · {pace}
                </Text>

                <Text style={styles.cardDateLoc}>
                  {dateStr} · {item.location_name || 'Bengaluru'}
                </Text>
              </View>

              {/* Right Arrow */}
              <Ionicons name="chevron-forward" size={18} color="#666666" />
            </TouchableOpacity>
          );
        }}
      />

      {/* Automatic Route Replay Modal */}
      <RouteReplayModal
        visible={!!replaySession}
        session={replaySession}
        onClose={() => setReplaySession(null)}
      />
    </View>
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
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 22,
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  circleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#262626',
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordNewBtn: {
    height: 38,
    paddingHorizontal: 14,
    borderRadius: 19,
    backgroundColor: '#00E676',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  recordNewText: {
    fontFamily: FontFamily.bold,
    fontSize: 13.5,
    color: '#050505',
  },
  filterPillsRow: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 8,
    gap: 8,
  },
  pillBtn: {
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#101722',
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 16,
  },
  pillBtnSelected: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  pillBtnText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#8E8E93',
  },
  pillBtnTextSelected: {
    fontFamily: FontFamily.bold,
    color: '#050505',
  },
  weeklySummaryCard: {
    marginHorizontal: 20,
    marginTop: 8,
    marginBottom: 14,
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#101722',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  weeklyTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: '#FFFFFF',
    marginBottom: 2,
  },
  weeklyMetrics: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    color: '#8E8E93',
  },
  listContent: {
    paddingHorizontal: 20,
    gap: 12,
  },
  activityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#101722',
    borderRadius: 16,
    padding: 12,
    gap: 14,
  },
  thumbWrap: {
    width: 68,
    height: 68,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#050505',
    borderWidth: 1,
    borderColor: '#1E2330',
  },
  replayMiniBadge: {
    position: 'absolute',
    bottom: 3,
    right: 3,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#00E676',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.35,
    shadowRadius: 2,
    elevation: 3,
  },
  fallbackThumb: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardInfoCol: {
    flex: 1,
    justifyContent: 'center',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 3,
  },
  cardTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15.5,
    color: '#FFFFFF',
  },
  cardMetrics: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#00E676',
    marginBottom: 2,
  },
  cardDateLoc: {
    fontFamily: FontFamily.regular,
    fontSize: 11.5,
    color: '#8E8E93',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 24,
  },
  emptyIconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#12141C',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: '#FFFFFF',
    marginBottom: 6,
  },
  emptySubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 13.5,
    color: '#8E8E93',
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 24,
  },
  emptyActionBtn: {
    height: 44,
    paddingHorizontal: 20,
    backgroundColor: '#00E676',
    borderRadius: 22,
    flexDirection: 'row',
    alignItems: 'center',
  },
  emptyActionText: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
    color: '#050505',
  },
});

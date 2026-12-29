// src/screens/activities/EventsDiscoveryModal.tsx
// FORAY — Events Discovery (Connected Home Features)
// Matches Reference Design (media_1793890331485_6c20dcc2.jpg, Screen 5):
// - Header: Back arrow (<), Title "Events", More options (•••)
// - Filters: [All] [Nearby] [My Events]
// - Event Cards:
//   - Card 1: Tag pill (Trekking), background photo, "Nandi Hills Trek", "Sun, Nov 9 • 24 going", chevron circle
//   - Card 2: Tag pill (Sports), background photo, "Inter-College Football", "Sat, Nov 8 • 16 going", chevron circle
//   - Card 3: Tag pill (Workshop), background photo, "DSA Study Circle", chevron circle
// - Real backend integration with ActivityService!

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Image,
  Dimensions,
  Platform,
  StatusBar,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useAppTheme, FontFamily } from '../../theme';
import { useAuth } from '../../hooks/useAuth';
import { ActivityService } from '../../services/activity.service';
import { SyncService } from '../../services/sync.service';
import type { ActivityWithDetails } from '../../types/database';
import { getHobbyImageUrl } from '../../constants/images';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export interface EventsDiscoveryModalProps {
  visible: boolean;
  onClose: () => void;
  onSelectEvent?: (activity: ActivityWithDetails) => void;
}

type FilterType = 'all' | 'nearby' | 'my_events';

interface EventCardItem {
  id: string;
  tag: string;
  tagBgLight: string;
  tagColorLight: string;
  title: string;
  dateAttendee: string;
  coverImage: string;
  activity: ActivityWithDetails;
}

export function EventsDiscoveryModal({
  visible,
  onClose,
  onSelectEvent,
}: EventsDiscoveryModalProps) {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useAppTheme();
  const { user } = useAuth();
  const userId = user?.id || 'guest';

  const [activeFilter, setActiveFilter] = useState<FilterType>('all');
  const [dbEvents, setDbEvents] = useState<ActivityWithDetails[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Load activities from database
  const loadEvents = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await ActivityService.getActivities(userId);
      setDbEvents(data || []);
    } catch {
      setDbEvents([]);
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (visible) {
      loadEvents();
    }
  }, [visible, loadEvents]);

  // Synchronize on activity or event changes
  useEffect(() => {
    if (!visible) return;
    const unsub = SyncService.subscribe('activities_changed', () => {
      loadEvents();
    });
    return () => unsub();
  }, [visible, loadEvents]);

  // Genuine general events only (exclude standard activities)
  const genuineEvents = useMemo(() => {
    return dbEvents.filter((act) => Boolean(act.event_type && act.event_type !== 'standard'));
  }, [dbEvents]);

  // Apply active filter: all, nearby, or my_events
  const filteredEvents = useMemo(() => {
    switch (activeFilter) {
      case 'my_events':
        return genuineEvents.filter((act) => {
          if (act.creator_id === userId) return true;
          if (act.is_user_joined) return true;
          return act.participants?.some(
            (p) =>
              p.user_id === userId &&
              (p.status === 'accepted' || p.status === 'joined')
          );
        });
      case 'nearby':
        return [...genuineEvents].sort((a, b) => {
          const distA = a.distance_km ?? 999999;
          const distB = b.distance_km ?? 999999;
          return distA - distB;
        });
      case 'all':
      default:
        return genuineEvents;
    }
  }, [genuineEvents, activeFilter, userId]);

  // Map filtered events to card items
  const eventsList: EventCardItem[] = useMemo(() => {
    return filteredEvents.map((act) => {
      const acceptedCount =
        act.accepted_participants?.length ??
        act.participants?.filter((p) => p.status === 'accepted' || p.status === 'joined').length ??
        1;
      const countLabel = `${acceptedCount} going`;
      const dateStr = new Date(act.scheduled_at).toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      });

      return {
        id: act.id,
        tag: act.event_type ? act.event_type.replace(/_/g, ' ').toUpperCase() : (act.hobby?.name || 'EVENT'),
        tagBgLight: '#FEF3C7',
        tagColorLight: '#F59E0B',
        title: act.title,
        dateAttendee: `${dateStr} • ${countLabel}`,
        coverImage: act.photo_url || getHobbyImageUrl(act.hobby?.name, act.title),
        activity: act,
      };
    });
  }, [filteredEvents]);

  const handlePressEvent = (item: EventCardItem) => {
    if (onSelectEvent) {
      onClose();
      onSelectEvent(item.activity);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <View style={[styles.container, { backgroundColor: colors.bg }]}>
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

        {/* 1. Header: Back Arrow (<), Title "Events", More options (•••) */}
        <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
          <TouchableOpacity
            style={[
              styles.navCircleBtn,
              {
                backgroundColor: isDark ? 'rgba(21, 23, 25, 0.75)' : colors.surface,
                borderColor: colors.border,
              },
            ]}
            onPress={onClose}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            activeOpacity={0.8}
          >
            <Ionicons name="chevron-back" size={22} color={colors.textPrimary} />
          </TouchableOpacity>

          <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Events</Text>

          <TouchableOpacity
            style={[
              styles.navCircleBtn,
              {
                backgroundColor: isDark ? 'rgba(21, 23, 25, 0.75)' : colors.surface,
                borderColor: colors.border,
              },
            ]}
            onPress={() =>
              Alert.alert('Events Filter', 'Sort by upcoming dates or popular events.')
            }
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            activeOpacity={0.8}
          >
            <Ionicons name="ellipsis-horizontal" size={20} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>

        {/* 2. Filters: [All] [Nearby] [My Events] */}
        <View style={styles.filterBar}>
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'nearby', label: 'Nearby' },
              { id: 'my_events', label: 'My Events' },
            ] as const
          ).map((f) => {
            const isActive = activeFilter === f.id;
            return (
              <TouchableOpacity
                key={f.id}
                style={[
                  styles.filterPill,
                  isActive && [
                    styles.activeFilterPill,
                    {
                      backgroundColor: isDark ? colors.accent : colors.mint,
                    },
                  ],
                ]}
                onPress={() => setActiveFilter(f.id)}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.filterPillText,
                    {
                      color: isActive ? '#080909' : colors.textSecondary,
                      fontFamily: isActive ? FontFamily.bold : FontFamily.medium,
                    },
                  ]}
                >
                  {f.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* 3. Event Cards List */}
        {isLoading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={isDark ? colors.accent : colors.mint} />
          </View>
        ) : eventsList.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={[styles.emptyIconCircle, { backgroundColor: isDark ? colors.surface : '#F1F5F9' }]}>
              <Ionicons name="calendar-outline" size={36} color={colors.textSecondary} />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
              {activeFilter === 'my_events'
                ? 'No Joined or Hosted Events'
                : activeFilter === 'nearby'
                ? 'No Nearby Events Found'
                : 'No Upcoming Events'}
            </Text>
            <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
              {activeFilter === 'my_events'
                ? 'Events you create or join will appear here.'
                : activeFilter === 'nearby'
                ? 'Check back soon or switch to All to see other upcoming events.'
                : 'Check back soon for new hackathons, workshops, and gatherings.'}
            </Text>
          </View>
        ) : (
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
            {eventsList.map((item) => (
              <TouchableOpacity
                key={item.id}
                style={[
                  styles.eventCard,
                  {
                    borderColor: colors.border,
                  },
                ]}
                activeOpacity={0.85}
                onPress={() => handlePressEvent(item)}
              >
                <Image source={{ uri: item.coverImage }} style={styles.cardImage} />

                {/* Gradient Overlay */}
                <LinearGradient
                  colors={['rgba(0, 0, 0, 0.2)', 'rgba(0, 0, 0, 0.75)']}
                  style={styles.cardGradient}
                />

                {/* Top Tag Pill */}
                <View
                  style={[
                    styles.tagPill,
                    {
                      backgroundColor: isDark ? colors.surface : item.tagBgLight,
                      borderColor: isDark ? colors.border : 'transparent',
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.tagPillText,
                      {
                        color: isDark ? colors.accent : item.tagColorLight,
                      },
                    ]}
                  >
                    {item.tag}
                  </Text>
                </View>

                {/* Bottom Content: Title, Date, Chevron */}
                <View style={styles.cardBottomRow}>
                  <View style={styles.cardTextCol}>
                    <Text style={styles.cardTitle}>{item.title}</Text>
                    <Text style={styles.cardSubtitle}>{item.dateAttendee}</Text>
                  </View>

                  <View style={styles.chevronCircle}>
                    <Ionicons name="chevron-forward" size={16} color="#FFFFFF" />
                  </View>
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  navCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontFamily: FontFamily.bold,
  },
  filterBar: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 12,
  },
  filterPill: {
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 20,
  },
  activeFilterPill: {},
  filterPillText: {
    fontSize: 13,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 40,
    gap: 14,
  },
  eventCard: {
    height: 180,
    borderRadius: 22,
    overflow: 'hidden',
    borderWidth: 1,
    position: 'relative',
    justifyContent: 'space-between',
    padding: 16,
  },
  cardImage: {
    ...StyleSheet.absoluteFill,
  },
  cardGradient: {
    ...StyleSheet.absoluteFill,
  },
  tagPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
  },
  tagPillText: {
    fontSize: 11,
    fontFamily: FontFamily.bold,
  },
  cardBottomRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  cardTextCol: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 17,
    fontFamily: FontFamily.bold,
    color: '#FFFFFF',
    marginBottom: 4,
  },
  cardSubtitle: {
    fontSize: 12,
    fontFamily: FontFamily.medium,
    color: '#E2E8F0',
  },
  chevronCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: FontFamily.bold,
    textAlign: 'center',
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    fontFamily: FontFamily.medium,
    textAlign: 'center',
    lineHeight: 20,
  },
});

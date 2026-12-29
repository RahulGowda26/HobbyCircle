// src/screens/tracker/TrackerHomeScreen.tsx
// Screen 1: Approved Tracker Home Screen
// Features:
// 1. Header with Hobby Tracker branding, calendar icon, and user profile avatar
// 2. Search activities or create your own search bar
// 3. Category pills filter: All, Sports, Fitness, Creative, Tech, Music
// 4. "Your Activities" horizontal card carousel with See all >
// 5. "+ Create Your Own Activity" full-width banner
// 6. "Quick Start" 4-button dock: Log Activity, Start Timer, GPS Track, Add Note
// 7. "Weekly Progress" 7-day circular consistency rings
// 8. Integration with bottom navigation and child screens

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  RefreshControl,
  Platform,
  StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { FontFamily, FontSize, useAppTheme } from '../../theme';
import { useAuth } from '../../hooks/useAuth';
import type { UserActivity, WeeklyDayProgress, ActivityCategoryType } from '../../types/activity-tracker';
import { userActivityService } from '../../services/tracker/user-activity.service';
import { TrackerActivityCard } from './components/TrackerActivityCard';
import { WeeklyConsistencyRings } from './components/WeeklyConsistencyRings';
import { HobbyTrackingHubModal } from './HobbyTrackingHubModal';
import { UniversalLiveSessionScreen } from './UniversalLiveSessionScreen';
import { UniversalSessionReviewModal } from './UniversalSessionReviewModal';
import { ManualSessionModal } from './ManualSessionModal';
import { getTemplateById } from '../../services/tracker/hobby-templates';
import { hobbySessionService } from '../../services/tracker/hobby-session.service';
import type { HobbyTemplate, HobbySession, TrackingMode } from '../../types/hobby-session';

const CATEGORY_TABS: { id: 'all' | ActivityCategoryType; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'sports', label: 'Sports' },
  { id: 'fitness', label: 'Fitness' },
  { id: 'creative', label: 'Creative' },
  { id: 'tech', label: 'Tech' },
  { id: 'music', label: 'Music' },
];

export function TrackerHomeScreen() {
  const { colors, isDark } = useAppTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const { user } = useAuth();
  const userId = user?.id || 'anonymous_user';

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | ActivityCategoryType>('all');
  const [activities, setActivities] = useState<UserActivity[]>([]);
  const [weeklyProgress, setWeeklyProgress] = useState<WeeklyDayProgress[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Modals
  const [isTrackingHubVisible, setIsTrackingHubVisible] = useState(false);
  const [isLiveSessionVisible, setIsLiveSessionVisible] = useState(false);
  const [isManualModalVisible, setIsManualModalVisible] = useState(false);
  const [manualTemplate, setManualTemplate] = useState<HobbyTemplate | null>(null);
  const [reviewSession, setReviewSession] = useState<HobbySession | null>(null);
  const [isReviewVisible, setIsReviewVisible] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [acts, progress] = await Promise.all([
        userActivityService.getUserActivities(userId),
        userActivityService.getWeeklyProgress(userId),
      ]);
      setActivities(acts);
      setWeeklyProgress(progress);
    } catch (e) {
      console.warn('Error loading tracker home data:', e);
    }
  }, [userId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await loadData();
    setIsRefreshing(false);
  }, [loadData]);

  // Filter activities
  const filteredActivities = useMemo(() => {
    return activities.filter((act) => {
      const matchesCategory = selectedCategory === 'all' || act.category === selectedCategory;
      const matchesSearch =
        !searchQuery.trim() ||
        act.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        act.category.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCategory && matchesSearch;
    });
  }, [activities, selectedCategory, searchQuery]);

  // Navigation handlers
  const handleOpenActivity = (activity: UserActivity) => {
    navigation.navigate('TrackedActivityDetailScreen', {
      activityId: activity.id,
      activityName: activity.name,
      userActivity: activity,
    });
  };

  const handleOpenLibrary = () => {
    navigation.navigate('ActivityDiscoveryScreen');
  };

  const handleCreateCustom = () => {
    navigation.navigate('CreateCustomActivityScreen');
  };

  const handleQuickLog = () => {
    const defaultTemplate = getTemplateById('running');
    setManualTemplate(defaultTemplate);
    setIsManualModalVisible(true);
  };

  const handleStartTimer = () => {
    setIsTrackingHubVisible(true);
  };

  const handleGPSTrack = () => {
    const tmpl = getTemplateById('running');
    setIsLiveSessionVisible(true);
    hobbySessionService.startLiveSession(tmpl, 'gps').catch((err) => {
      console.warn('[TrackerHomeScreen] startLiveSession error:', err);
    });
  };

  const handleAddNote = () => {
    handleQuickLog();
  };

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top, 16) }]}>
      <StatusBar barStyle="light-content" backgroundColor="#050505" />

      {/* ─── Top Header ─── */}
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <View style={styles.logoPill}>
            <Ionicons name="leaf" size={18} color="#63B99A" />
          </View>
          <View style={styles.brandTextContainer}>
            <Text style={styles.brandTitle}>Hobby Tracker</Text>
            <Text style={styles.brandSubtitle}>Track. Improve. Enjoy More.</Text>
          </View>
        </View>

        <View style={styles.headerRightActions}>
          <TouchableOpacity style={styles.calendarButton} activeOpacity={0.8}>
            <Ionicons name="calendar-outline" size={20} color="#FFFFFF" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.avatarButton}
            activeOpacity={0.8}
            onPress={() => navigation.navigate('ProfileTab')}
          >
            <Image
              source={{
                uri:
                  user?.user_metadata?.avatar_url ||
                  'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80',
              }}
              style={styles.avatarImage}
            />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 80 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} tintColor="#63B99A" />}
      >
        {/* ─── Search Bar ─── */}
        <View style={styles.searchBarWrapper}>
          <Ionicons name="search-outline" size={19} color="#64748B" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search activities, or create your own..."
            placeholderTextColor="#64748B"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')} style={styles.clearSearchBtn}>
              <Ionicons name="close-circle" size={17} color="#64748B" />
            </TouchableOpacity>
          )}
        </View>

        {/* ─── Category Filter Pills ─── */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryPillsScroll}
        >
          {CATEGORY_TABS.map((cat) => {
            const isSelected = selectedCategory === cat.id;
            return (
              <TouchableOpacity
                key={cat.id}
                style={[styles.categoryPill, isSelected && styles.categoryPillSelected]}
                onPress={() => setSelectedCategory(cat.id)}
                activeOpacity={0.85}
              >
                <Text style={[styles.categoryPillText, isSelected && styles.categoryPillTextSelected]}>
                  {cat.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* ─── Your Activities Section ─── */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Your Activities</Text>
          <TouchableOpacity onPress={handleOpenLibrary} activeOpacity={0.8}>
            <Text style={styles.seeAllText}>See all &gt;</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.activitiesHorizontalScroll}
        >
          {filteredActivities.length > 0 ? (
            filteredActivities.map((act) => (
              <TrackerActivityCard
                key={act.id}
                activity={act}
                onPress={() => handleOpenActivity(act)}
              />
            ))
          ) : (
            <View style={styles.emptyActivitiesContainer}>
              <Text style={styles.emptyActivitiesText}>No activities added yet in this category.</Text>
            </View>
          )}
        </ScrollView>

        {/* ─── Create Your Own Activity Action Card ─── */}
        <TouchableOpacity
          style={styles.createBanner}
          activeOpacity={0.88}
          onPress={handleCreateCustom}
        >
          <View style={styles.createIconCircle}>
            <Ionicons name="add" size={24} color="#050505" />
          </View>
          <View style={styles.createTextContainer}>
            <Text style={styles.createBannerTitle}>Create Your Own Activity</Text>
            <Text style={styles.createBannerSubtitle}>Track anything you love</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color="#64748B" />
        </TouchableOpacity>

        {/* ─── Quick Start Section ─── */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Quick Start</Text>
          <Text style={styles.quickStartHelper}>Log in seconds &gt;</Text>
        </View>

        <View style={styles.quickStartDock}>
          <TouchableOpacity style={styles.quickStartItem} onPress={handleQuickLog} activeOpacity={0.85}>
            <View style={[styles.quickStartIconWrapper, { backgroundColor: 'rgba(99, 185, 154, 0.15)' }]}>
              <Ionicons name="flash" size={20} color="#63B99A" />
            </View>
            <Text style={styles.quickStartLabel}>Log Activity</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.quickStartItem} onPress={handleStartTimer} activeOpacity={0.85}>
            <View style={[styles.quickStartIconWrapper, { backgroundColor: '#201A2B' }]}>
              <Ionicons name="timer-outline" size={20} color="#A78BFA" />
            </View>
            <Text style={styles.quickStartLabel}>Start Timer</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.quickStartItem} onPress={handleGPSTrack} activeOpacity={0.85}>
            <View style={[styles.quickStartIconWrapper, { backgroundColor: '#132330' }]}>
              <Ionicons name="navigate-outline" size={20} color="#38BDF8" />
            </View>
            <Text style={styles.quickStartLabel}>GPS Track</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.quickStartItem} onPress={handleAddNote} activeOpacity={0.85}>
            <View style={[styles.quickStartIconWrapper, { backgroundColor: '#292015' }]}>
              <Ionicons name="document-text-outline" size={20} color="#F59E0B" />
            </View>
            <Text style={styles.quickStartLabel}>Add Note</Text>
          </TouchableOpacity>
        </View>

        {/* ─── Weekly Progress Section ─── */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Weekly Progress</Text>
          <TouchableOpacity style={styles.weekPickerRow} activeOpacity={0.8}>
            <Text style={styles.weekPickerText}>This Week</Text>
            <Ionicons name="chevron-down" size={14} color="#94A3B8" />
          </TouchableOpacity>
        </View>

        <WeeklyConsistencyRings days={weeklyProgress} />
      </ScrollView>

      {/* ─── Supporting Modal Integrations ─── */}
      <HobbyTrackingHubModal
        visible={isTrackingHubVisible}
        onClose={() => setIsTrackingHubVisible(false)}
        onStartLiveSession={async (template: HobbyTemplate, mode?: TrackingMode) => {
          setIsTrackingHubVisible(false);
          setIsLiveSessionVisible(true);
          try {
            await hobbySessionService.startLiveSession(template, mode || template.recommendedMode);
          } catch (err) {
            console.warn('[TrackerHomeScreen] Start live session error:', err);
          }
        }}
        onQuickLogSession={(tmpl) => {
          setIsTrackingHubVisible(false);
          setManualTemplate(tmpl);
          setIsManualModalVisible(true);
        }}
        onOpenHistory={() => {
          setIsTrackingHubVisible(false);
          navigation.navigate('HobbyHistory');
        }}
      />

      <UniversalLiveSessionScreen
        visible={isLiveSessionVisible}
        onClose={() => setIsLiveSessionVisible(false)}
        onFinishToReview={(session) => {
          setIsLiveSessionVisible(false);
          setReviewSession(session);
          setIsReviewVisible(true);
        }}
      />

      {manualTemplate && (
        <ManualSessionModal
          visible={isManualModalVisible}
          template={manualTemplate}
          onClose={() => setIsManualModalVisible(false)}
          onSessionLogged={() => {
            setIsManualModalVisible(false);
            loadData();
          }}
        />
      )}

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
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#050505',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logoPill: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(166, 187, 88, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(166, 187, 88, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  brandTextContainer: {},
  brandTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 19,
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  brandSubtitle: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#94A3B8',
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  calendarButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#101722',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  avatarButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#63B99A',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  searchBarWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12141C',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 14,
    height: 48,
    marginBottom: 14,
  },
  searchIcon: {
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    color: '#FFFFFF',
    fontFamily: FontFamily.medium,
    fontSize: 14,
  },
  clearSearchBtn: {
    padding: 4,
  },
  categoryPillsScroll: {
    paddingBottom: 16,
  },
  categoryPill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#12141C',
    marginRight: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  categoryPillSelected: {
    backgroundColor: '#63B99A',
    borderColor: '#63B99A',
  },
  categoryPillText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#94A3B8',
  },
  categoryPillTextSelected: {
    color: '#FFFFFF',
    fontFamily: FontFamily.bold,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 12,
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  seeAllText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#94A3B8',
  },
  activitiesHorizontalScroll: {
    paddingBottom: 16,
  },
  emptyActivitiesContainer: {
    paddingVertical: 24,
    paddingHorizontal: 16,
    backgroundColor: '#12141C',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  emptyActivitiesText: {
    color: '#64748B',
    fontFamily: FontFamily.medium,
    fontSize: 13,
  },
  createBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12141C',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 14,
    marginBottom: 20,
  },
  createIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#63B99A',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  createTextContainer: {
    flex: 1,
  },
  createBannerTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15.5,
    color: '#FFFFFF',
    marginBottom: 2,
  },
  createBannerSubtitle: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    color: '#94A3B8',
  },
  quickStartHelper: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#94A3B8',
  },
  quickStartDock: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  quickStartItem: {
    flex: 1,
    alignItems: 'center',
    marginHorizontal: 4,
  },
  quickStartIconWrapper: {
    width: 54,
    height: 54,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  quickStartLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 11.5,
    color: '#E2E8F0',
    textAlign: 'center',
  },
  weekPickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12141C',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  weekPickerText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#94A3B8',
    marginRight: 4,
  },
});

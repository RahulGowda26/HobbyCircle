// src/screens/home/components/HomeMyActivitiesSection.tsx
// FORAY — My Activities: Editorial Lifestyle Redesign (Attending | Saved | Past)
// Features:
// - Warm ivory segmented selector on deep charcoal
// - Horizontal scrollable photographic activity cards when populated
// - Compact inline editorial empty state (zero large grey boxes)
// - Pure black background, warm ivory (#F5F0E8), champagne gold (#C9A96E), muted grey (#8E8A84)

import React, { useMemo, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  TextInput,
  Alert,
  ScrollView,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily } from '../../../theme';
import type { ActivityWithDetails } from '../../../types/database';
import { SavedService, type SavedItem } from '../../../services/saved.service';
import { getHobbyImageUrl } from '../../../constants/images';
import { formatActivitySchedule } from '../../explore/components/DiscoveryActivityCard';
import { isActivityUpcoming } from '../../../utils/activityDate';
import { useGlassTokens } from '../../../components/ui';
import { MyActivitiesListSkeleton } from './HomeSkeleton';

export type MyActivitiesTab = 'attending' | 'saved' | 'past';

const IVORY = '#F5F0E8';
const CHAMPAGNE = '#C9A96E';
const MUTED = '#8E8A84';
const CHARCOAL = '#111214';
const HAIRLINE = 'rgba(245, 240, 232, 0.09)';

export interface HomeMyActivitiesSectionProps {
  currentUserId?: string;
  attendingActivities: ActivityWithDetails[];
  savedItems: SavedItem[];
  pastActivities: ActivityWithDetails[];
  isLoading?: boolean;
  onPressActivity: (activity: ActivityWithDetails) => void;
  onPressSavedItem: (item: SavedItem) => void;
  onExploreActivities: () => void;
  onCreateActivity?: () => void;
  onPressSeeAll?: () => void;
}

export const HomeMyActivitiesSection = React.memo(
  function HomeMyActivitiesSection({
    currentUserId,
    attendingActivities = [],
    savedItems = [],
    pastActivities = [],
    isLoading = false,
    onPressActivity,
    onPressSavedItem,
    onExploreActivities,
    onPressSeeAll,
  }: HomeMyActivitiesSectionProps) {
    const glass = useGlassTokens();
    const { width: viewportWidth } = useWindowDimensions();
    const isDesktopWeb = Platform.OS === 'web' && viewportWidth >= 900;
    const [activeTab, setActiveTab] = useState<MyActivitiesTab>('attending');
    const [savedSearch, setSavedSearch] = useState('');
    const [isBulkSelecting, setIsBulkSelecting] = useState(false);
    const [selectedSavedIds, setSelectedSavedIds] = useState<Set<string>>(new Set());

    const titleColor = glass.isDark ? IVORY : glass.textPrimary;
    const mutedColor = glass.isDark ? MUTED : glass.textMuted;
    const accentColor = glass.isDark ? CHAMPAGNE : glass.textPrimary;
    const surfaceBg = glass.isDark ? CHARCOAL : glass.surfaceBg.primary;
    const dividerColor = glass.isDark ? HAIRLINE : glass.divider;

    // Date-aware, deduplicated partition of user activities
    const { filteredAttending, filteredPast } = useMemo(() => {
      const nowMs = Date.now();
      const seenIds = new Set<string>();

      const attending: ActivityWithDetails[] = [];
      const past: ActivityWithDetails[] = [];

      for (const act of attendingActivities) {
        if (!act || !act.id || seenIds.has(act.id)) continue;
        seenIds.add(act.id);
        if (isActivityUpcoming(act, nowMs)) {
          attending.push(act);
        } else {
          past.push(act);
        }
      }

      for (const act of pastActivities) {
        if (!act || !act.id || seenIds.has(act.id)) continue;
        seenIds.add(act.id);
        if (isActivityUpcoming(act, nowMs)) {
          attending.push(act);
        } else {
          past.push(act);
        }
      }

      attending.sort((a, b) => {
        const aTime = a.scheduled_at ? new Date(a.scheduled_at).getTime() : 0;
        const bTime = b.scheduled_at ? new Date(b.scheduled_at).getTime() : 0;
        return aTime - bTime;
      });

      past.sort((a, b) => {
        const aTime = a.scheduled_at ? new Date(a.scheduled_at).getTime() : 0;
        const bTime = b.scheduled_at ? new Date(b.scheduled_at).getTime() : 0;
        return bTime - aTime;
      });

      return { filteredAttending: attending, filteredPast: past };
    }, [attendingActivities, pastActivities]);

    const savedActivities = useMemo(() => {
      const base = savedItems.filter((i) => i.type === 'activity');
      const q = savedSearch.trim().toLowerCase();
      const filtered = q
        ? base.filter((item) => {
            const haystack = `${item.title || ''} ${item.subtitle || ''} ${item.locationText || ''}`.toLowerCase();
            return haystack.includes(q);
          })
        : base;

      return [...filtered].sort((a, b) => {
        const aDate = a.dateText ? new Date(a.dateText).getTime() : NaN;
        const bDate = b.dateText ? new Date(b.dateText).getTime() : NaN;
        const aValid = !Number.isNaN(aDate);
        const bValid = !Number.isNaN(bDate);
        if (aValid && bValid) return aDate - bDate;
        if (aValid) return -1;
        if (bValid) return 1;
        return new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime();
      });
    }, [savedItems, savedSearch]);

    const handleToggleBulkSelectId = useCallback((targetId: string) => {
      setSelectedSavedIds((prev) => {
        const next = new Set(prev);
        if (next.has(targetId)) next.delete(targetId);
        else next.add(targetId);
        return next;
      });
    }, []);

    const handleBulkUnsave = useCallback(() => {
      if (!currentUserId || selectedSavedIds.size === 0) return;
      const count = selectedSavedIds.size;
      Alert.alert(
        'Remove Saved Activities',
        `Remove ${count} selected ${count === 1 ? 'activity' : 'activities'} from Saved?`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Remove',
            style: 'destructive',
            onPress: async () => {
              for (const id of Array.from(selectedSavedIds)) {
                await SavedService.unsaveItem(currentUserId, id);
              }
              setSelectedSavedIds(new Set());
              setIsBulkSelecting(false);
            },
          },
        ]
      );
    }, [currentUserId, selectedSavedIds]);

    const getActivityStatus = (act: ActivityWithDetails, isPast: boolean) => {
      if (isPast) return { label: 'Completed', isHighlighted: false };
      const isHost = Boolean(currentUserId && act.creator_id === currentUserId);
      return isHost
        ? { label: 'Hosting', isHighlighted: true }
        : { label: 'Attending', isHighlighted: true };
    };

    const renderPhotoActivityCard = (act: ActivityWithDetails, isPast: boolean) => {
      const rawPhoto = act.photo_url;
      const photoUrl =
        rawPhoto && typeof rawPhoto === 'string' && !rawPhoto.startsWith('activity://')
          ? rawPhoto
          : getHobbyImageUrl(act.hobby?.name, act.title);
      const scheduleText = formatActivitySchedule(act.scheduled_at);
      const participantsCount = act.participants?.length || 1;
      const maxSpots = act.max_participants;
      const status = getActivityStatus(act, isPast);

      return (
        <TouchableOpacity
          key={act.id}
          style={[styles.photoCard, isPast && styles.photoCardPast]}
          onPress={() => onPressActivity(act)}
          activeOpacity={0.86}
          accessibilityRole="button"
          accessibilityLabel={act.title}
        >
          <View style={[styles.photoFrame, { backgroundColor: surfaceBg, borderColor: dividerColor }]}>
            <Image
              source={{ uri: photoUrl }}
              style={styles.photoImage}
              resizeMode="cover"
            />
          </View>

          <View style={styles.photoMetaWrap}>
            <View style={styles.kickerRow}>
              <Text
                style={[
                  styles.statusTag,
                  { color: status.isHighlighted ? accentColor : mutedColor },
                ]}
                numberOfLines={1}
              >
                {status.label.toUpperCase()}
              </Text>
              {act.hobby?.name ? (
                <Text style={[styles.dotSep, { color: mutedColor }]}>·</Text>
              ) : null}
              {act.hobby?.name ? (
                <Text style={[styles.hobbyMeta, { color: mutedColor }]} numberOfLines={1}>
                  {act.hobby.name}
                </Text>
              ) : null}
            </View>

            <Text style={[styles.cardTitle, { color: titleColor }]} numberOfLines={1}>
              {act.title}
            </Text>

            <Text style={[styles.cardDate, { color: accentColor }]} numberOfLines={1}>
              {scheduleText}
            </Text>

            <View style={styles.cardBottomRow}>
              <Text style={[styles.cardLocation, { color: mutedColor }]} numberOfLines={1}>
                {act.location_name || 'Location confirmed'}
              </Text>
              <View style={styles.participantsInline}>
                <Ionicons name="people-outline" size={12} color={mutedColor} />
                <Text style={[styles.participantsNum, { color: mutedColor }]}>
                  {maxSpots ? `${participantsCount}/${maxSpots}` : participantsCount}
                </Text>
              </View>
            </View>
          </View>
        </TouchableOpacity>
      );
    };

    const renderSavedPhotoCard = (item: SavedItem) => {
      const photoUrl = item.imageUrl || getHobbyImageUrl(item.subtitle || 'Activity', item.title);
      const isSelected = selectedSavedIds.has(item.targetId);

      return (
        <TouchableOpacity
          key={item.id}
          style={styles.photoCard}
          onPress={() =>
            isBulkSelecting ? handleToggleBulkSelectId(item.targetId) : onPressSavedItem(item)
          }
          onLongPress={() => {
            setIsBulkSelecting(true);
            handleToggleBulkSelectId(item.targetId);
          }}
          activeOpacity={0.86}
          accessibilityRole="button"
          accessibilityLabel={item.title}
        >
          <View
            style={[
              styles.photoFrame,
              {
                backgroundColor: surfaceBg,
                borderColor: isSelected ? accentColor : dividerColor,
              },
            ]}
          >
            <Image
              source={{ uri: photoUrl }}
              style={styles.photoImage}
              resizeMode="cover"
            />
            {isBulkSelecting ? (
              <View style={styles.selectCheckBadge}>
                <Ionicons
                  name={isSelected ? 'checkmark-circle' : 'ellipse-outline'}
                  size={20}
                  color={isSelected ? accentColor : IVORY}
                />
              </View>
            ) : null}
          </View>

          <View style={styles.photoMetaWrap}>
            <Text style={[styles.statusTag, { color: accentColor }]} numberOfLines={1}>
              SAVED{item.subtitle ? ` · ${item.subtitle.toUpperCase()}` : ''}
            </Text>
            <Text style={[styles.cardTitle, { color: titleColor }]} numberOfLines={1}>
              {item.title}
            </Text>
            <Text style={[styles.cardLocation, { color: mutedColor }]} numberOfLines={1}>
              {[item.dateText, item.locationText].filter(Boolean).join(' · ') || 'Saved activity'}
            </Text>
          </View>
        </TouchableOpacity>
      );
    };

    const renderCompactEmptyState = (
      _title: string,
      _subtitle: string
    ) =>
      isDesktopWeb ? (
        <View style={styles.desktopEmptyCard}>
          <View style={styles.desktopEmptyLeft}>
            <View style={styles.desktopEmptyIcon}>
              <Ionicons name="calendar-outline" size={22} color={IVORY} />
            </View>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={[styles.desktopEmptyTitle, { color: titleColor }]}>
                No plans yet? Let's change that.
              </Text>
              <Text style={[styles.desktopEmptySubtitle, { color: mutedColor }]}>
                Discover activities happening around you and find something worth looking forward to.
              </Text>
            </View>
          </View>
          <TouchableOpacity
            style={styles.desktopEmptyBtn}
            onPress={onExploreActivities}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Discover Activities"
          >
            <Text style={styles.desktopEmptyBtnText}>Discover Activities →</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.spaciousEmptyWrap}>
          <View style={styles.spaciousIconBadge}>
            <Ionicons name="calendar-outline" size={28} color="#E5E7EB" />
          </View>
          <Text style={[styles.spaciousEmptyTitle, { color: titleColor }]}>
            No plans yet? Let's change that.
          </Text>
          <Text style={[styles.spaciousEmptySubtitle, { color: mutedColor }]}>
            Discover activities happening around you and find something worth looking forward to.
          </Text>
          <TouchableOpacity
            style={styles.spaciousPrimaryBtn}
            onPress={onExploreActivities}
            activeOpacity={0.82}
            accessibilityRole="button"
            accessibilityLabel="Discover Activities"
          >
            <Text style={styles.spaciousPrimaryBtnText}>Discover Activities →</Text>
          </TouchableOpacity>
        </View>
      );

    const tabs: { key: MyActivitiesTab; label: string; count: number }[] = [
      { key: 'attending', label: 'Attending', count: filteredAttending.length },
      { key: 'saved', label: 'Saved', count: savedActivities.length },
      { key: 'past', label: 'Past', count: filteredPast.length },
    ];

    return (
      <View style={styles.container}>
        {/* Header */}
        <View style={[styles.headerRow, isDesktopWeb && styles.headerRowDesktop]}>
          <View style={isDesktopWeb ? styles.desktopHeaderLeft : undefined}>
            <Text style={[styles.sectionTitle, { color: titleColor }]}>My Activities</Text>
            {isDesktopWeb && (
              <View
                style={[
                  styles.segmentedBar,
                  styles.segmentedBarDesktop,
                  { backgroundColor: surfaceBg, borderColor: dividerColor },
                ]}
              >
                {tabs.map((tab) => {
                  const isActive = activeTab === tab.key;
                  return (
                    <TouchableOpacity
                      key={tab.key}
                      style={[styles.segmentPill, isActive && styles.segmentPillActive]}
                      onPress={() => setActiveTab(tab.key)}
                      activeOpacity={0.82}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: isActive }}
                    >
                      <Text
                        style={[
                          styles.segmentLabel,
                          { color: isActive ? '#000000' : mutedColor },
                          isActive && styles.segmentLabelActive,
                        ]}
                      >
                        {tab.label}
                      </Text>
                      {tab.count > 0 && (
                        <Text
                          style={[
                            styles.segmentCount,
                            { color: isActive ? '#26231E' : mutedColor },
                          ]}
                        >
                          {tab.count}
                        </Text>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </View>
          {onPressSeeAll && (
            <TouchableOpacity
              onPress={onPressSeeAll}
              activeOpacity={0.75}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel="See all activities"
            >
              <Text style={[styles.seeAllText, { color: accentColor }]}>See all →</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Editorial Segmented Selector: Attending | Saved | Past (Mobile / Native) */}
        {!isDesktopWeb && (
          <View style={[styles.segmentedBar, { backgroundColor: surfaceBg, borderColor: dividerColor }]}>
            {tabs.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <TouchableOpacity
                  key={tab.key}
                  style={[styles.segmentPill, isActive && styles.segmentPillActive]}
                  onPress={() => setActiveTab(tab.key)}
                  activeOpacity={0.82}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: isActive }}
                >
                  <Text
                    style={[
                      styles.segmentLabel,
                      { color: isActive ? '#000000' : mutedColor },
                      isActive && styles.segmentLabelActive,
                    ]}
                  >
                    {tab.label}
                  </Text>
                  {tab.count > 0 && (
                    <Text
                      style={[
                        styles.segmentCount,
                        { color: isActive ? '#26231E' : mutedColor },
                      ]}
                    >
                      {tab.count}
                    </Text>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* Attending */}
        {activeTab === 'attending' && (
          isLoading && filteredAttending.length === 0 ? (
            <MyActivitiesListSkeleton />
          ) : filteredAttending.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.horizontalCarousel}
            >
              {filteredAttending.slice(0, 8).map((act) => renderPhotoActivityCard(act, false))}
            </ScrollView>
          ) : (
            renderCompactEmptyState(
              'No upcoming activities',
              'Discover activities happening around you.'
            )
          )
        )}

        {/* Saved */}
        {activeTab === 'saved' && (
          savedItems.some((i) => i.type === 'activity') ? (
            <View>
              <View style={styles.savedToolbar}>
                <View style={[styles.savedSearchBox, { backgroundColor: surfaceBg, borderColor: dividerColor }]}>
                  <Ionicons name="search-outline" size={14} color={mutedColor} />
                  <TextInput
                    value={savedSearch}
                    onChangeText={setSavedSearch}
                    placeholder="Search saved..."
                    placeholderTextColor={mutedColor}
                    style={[styles.savedSearchInput, { color: titleColor }]}
                  />
                  {savedSearch.length > 0 && (
                    <TouchableOpacity onPress={() => setSavedSearch('')}>
                      <Ionicons name="close-circle" size={14} color={mutedColor} />
                    </TouchableOpacity>
                  )}
                </View>

                <TouchableOpacity
                  style={[styles.selectModeBtn, { backgroundColor: surfaceBg, borderColor: dividerColor }]}
                  onPress={() => {
                    if (isBulkSelecting) {
                      setIsBulkSelecting(false);
                      setSelectedSavedIds(new Set());
                    } else {
                      setIsBulkSelecting(true);
                    }
                  }}
                >
                  <Text style={[styles.selectModeText, { color: titleColor }]}>
                    {isBulkSelecting ? 'Done' : 'Select'}
                  </Text>
                </TouchableOpacity>
              </View>

              {isBulkSelecting && selectedSavedIds.size > 0 && (
                <TouchableOpacity
                  style={styles.bulkDeleteBtn}
                  onPress={handleBulkUnsave}
                  activeOpacity={0.85}
                >
                  <Ionicons name="trash-outline" size={14} color={IVORY} />
                  <Text style={styles.bulkDeleteText}>
                    Remove {selectedSavedIds.size} selected
                  </Text>
                </TouchableOpacity>
              )}

              {savedActivities.length > 0 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.horizontalCarousel}
                >
                  {savedActivities.slice(0, 8).map(renderSavedPhotoCard)}
                </ScrollView>
              ) : (
                <Text style={[styles.noSearchMatch, { color: mutedColor }]}>
                  No saved activities matching "{savedSearch}".
                </Text>
              )}
            </View>
          ) : (
            renderCompactEmptyState(
              'No saved activities',
              'Bookmark sessions in Discover to revisit them here.'
            )
          )
        )}

        {/* Past */}
        {activeTab === 'past' && (
          filteredPast.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.horizontalCarousel}
            >
              {filteredPast.slice(0, 8).map((act) => renderPhotoActivityCard(act, true))}
            </ScrollView>
          ) : (
            renderCompactEmptyState(
              'No past activities yet',
              'Join your first session and it will appear here afterward.'
            )
          )
        )}
      </View>
    );
  }
);

const CARD_WIDTH = 224;

const styles = StyleSheet.create({
  container: {
    paddingTop: 12,
    paddingBottom: 6,
  },
  spaciousEmptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 36,
    paddingHorizontal: 24,
    gap: 12,
  },
  spaciousIconBadge: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#14161A',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  spaciousEmptyTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  spaciousEmptySubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: 300,
  },
  spaciousPrimaryBtn: {
    marginTop: 6,
    backgroundColor: '#356FE6',
    paddingHorizontal: 24,
    paddingVertical: 13,
    borderRadius: 999,
  },
  spaciousPrimaryBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14.5,
    color: '#FFFFFF',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 10,
  },
  headerRowDesktop: {
    paddingHorizontal: 0,
    marginBottom: 16,
  },
  desktopHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
  },
  desktopEmptyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 24,
    paddingHorizontal: 24,
    paddingVertical: 22,
    borderRadius: 18,
    backgroundColor: '#0C0F14',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  desktopEmptyLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  desktopEmptyIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#151922',
    borderWidth: 1,
    borderColor: 'rgba(245, 240, 232, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  desktopEmptyTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    letterSpacing: -0.2,
  },
  desktopEmptySubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 13.5,
    lineHeight: 19,
  },
  desktopEmptyBtn: {
    backgroundColor: IVORY,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 999,
  },
  desktopEmptyBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13.5,
    color: '#08090C',
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 19,
    letterSpacing: -0.3,
  },
  seeAllText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
  },

  // Segmented Tabs
  segmentedBar: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginBottom: 14,
    padding: 3,
    borderRadius: 10,
    borderWidth: 1,
    gap: 4,
  },
  segmentedBarDesktop: {
    marginHorizontal: 0,
    marginBottom: 0,
    width: 310,
  },
  segmentPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    borderRadius: 8,
    gap: 5,
  },
  segmentPillActive: {
    backgroundColor: IVORY,
  },
  segmentLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
  },
  segmentLabelActive: {
    fontFamily: FontFamily.semiBold,
  },
  segmentCount: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
  },

  // Horizontal Photographic Cards
  horizontalCarousel: {
    paddingHorizontal: 20,
    gap: 14,
  },
  photoCard: {
    width: CARD_WIDTH,
  },
  photoCardPast: {
    opacity: 0.8,
  },
  photoFrame: {
    width: CARD_WIDTH,
    height: 128,
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  photoImage: {
    width: '100%',
    height: '100%',
  },
  selectCheckBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: 12,
  },
  photoMetaWrap: {
    paddingTop: 9,
    gap: 3,
  },
  kickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  statusTag: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    letterSpacing: 0.7,
  },
  dotSep: {
    fontSize: 10,
  },
  hobbyMeta: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    flexShrink: 1,
  },
  cardTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14.5,
    letterSpacing: -0.2,
  },
  cardDate: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
  },
  cardBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 1,
  },
  cardLocation: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 12,
  },
  participantsInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  participantsNum: {
    fontFamily: FontFamily.medium,
    fontSize: 11.5,
  },

  // Compact Editorial Empty State (Zero bulky boxes)
  emptyInlineWrap: {
    marginHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  emptyLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  emptyIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCopy: {
    flex: 1,
    gap: 2,
  },
  emptyTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14.5,
  },
  emptySubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    lineHeight: 17,
  },
  emptyActionLink: {
    alignSelf: 'flex-start',
    paddingLeft: 50,
    paddingVertical: 2,
  },
  emptyActionText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
  },

  // Saved Tab Toolbar
  savedToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    gap: 8,
    marginBottom: 12,
  },
  savedSearchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 9,
    borderWidth: 1,
    paddingHorizontal: 10,
    height: 36,
    gap: 6,
  },
  savedSearchInput: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    paddingVertical: 0,
  },
  selectModeBtn: {
    paddingHorizontal: 12,
    height: 36,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectModeText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
  },
  bulkDeleteBtn: {
    marginHorizontal: 20,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#6B2737',
    borderRadius: 9,
    paddingVertical: 9,
  },
  bulkDeleteText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12.5,
    color: IVORY,
  },
  noSearchMatch: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
});

// DiscoveryMapBottomSheet — Draggable bottom preview panel
// Three states: collapsed (peek), expanded, dismissed.
// Selection driven from map marker tap or external selectedItem context.

import React, { useRef, useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  PanResponder,
  Animated,
  Dimensions,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FontFamily, FontSize } from '../../../theme';
import { getHobbyImageUrl, getAvatarImageUrl } from '../../../constants/images';
import { formatActivitySchedule } from './DiscoveryActivityCard';
import type { BottomSheetItem } from '../DiscoverContext';
import type { ActivityWithDetails } from '../../../types/database';
import type { UserMatchProfile } from '../../../types/explore';
import type { CommunityWithDetails } from '../../../types/community';
import type { VenueGroup } from '../../../utils/mapClustering';
import { ProfileService } from '../../../services/profile.service';
import { openExternalDirections } from '../../../services/maplibre.config';
import type { MapPoiItem } from './DiscoveryPoiLayers';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');
const PEEK_HEIGHT = 160;
const EXPANDED_HEIGHT = Math.min(420, SCREEN_HEIGHT * 0.55);

const D = {
  bg: '#0C111A',
  border: 'rgba(255,255,255,0.08)',
  textPrimary: '#FFFFFF',
  textSecondary: '#9299A3',
  textMuted: '#6B7280',
  pillBg: '#141C28',
};

interface DiscoveryMapBottomSheetProps {
  item: BottomSheetItem | null;
  mode?: 'map' | 'inline';
  onDismiss: () => void;
  onViewDetails: (item: BottomSheetItem) => void;
  onSelectActivityFromStack?: (activity: ActivityWithDetails) => void;
  onBookmark?: (activityId: string) => void;
  isBookmarked?: (activityId: string) => boolean;
}

export const DiscoveryMapBottomSheet = React.memo(function DiscoveryMapBottomSheet({
  item,
  mode = 'map',
  onDismiss,
  onViewDetails,
  onSelectActivityFromStack,
  onBookmark,
  isBookmarked,
}: DiscoveryMapBottomSheetProps) {
  const insets = useSafeAreaInsets();
  const translateY = useRef(new Animated.Value(PEEK_HEIGHT + 60)).current;
  const [isExpanded, setIsExpanded] = useState(false);

  // Animate in when item appears
  useEffect(() => {
    if (item) {
      setIsExpanded(false);
      Animated.spring(translateY, {
        toValue: 0,
        useNativeDriver: true,
        damping: 22,
        stiffness: 180,
      }).start();
    } else {
      Animated.timing(translateY, {
        toValue: PEEK_HEIGHT + 80,
        duration: 220,
        useNativeDriver: true,
      }).start();
    }
  }, [item]);

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gs) => Math.abs(gs.dy) > 6,
      onPanResponderMove: (_, gs) => {
        const newY = Math.max(-EXPANDED_HEIGHT + PEEK_HEIGHT, gs.dy);
        translateY.setValue(newY);
      },
      onPanResponderRelease: (_, gs) => {
        if (gs.dy > 60) {
          // dismiss
          Animated.timing(translateY, {
            toValue: PEEK_HEIGHT + 80,
            duration: 220,
            useNativeDriver: true,
          }).start(() => {
            setIsExpanded(false);
            onDismiss();
          });
        } else if (gs.dy < -40) {
          // expand
          setIsExpanded(true);
          Animated.spring(translateY, {
            toValue: -(EXPANDED_HEIGHT - PEEK_HEIGHT),
            useNativeDriver: true,
            damping: 22,
            stiffness: 180,
          }).start();
        } else {
          // snap back to peek
          setIsExpanded(false);
          Animated.spring(translateY, {
            toValue: 0,
            useNativeDriver: true,
            damping: 22,
            stiffness: 180,
          }).start();
        }
      },
    })
  ).current;

  const handleViewDetails = useCallback(() => {
    if (item) onViewDetails(item);
  }, [item, onViewDetails]);

  if (!item) return null;

  const content = (
    <>
      {item.kind === 'activity' && (
        <ActivityPreview
          activity={item.data}
          isExpanded={mode === 'inline' ? false : isExpanded}
          onViewDetails={handleViewDetails}
          onBookmark={onBookmark}
          isBookmarked={isBookmarked}
        />
      )}
      {item.kind === 'venue' && (
        <VenueStackPreview
          venue={item.data}
          onSelectActivity={(act) => {
            if (onSelectActivityFromStack) {
              onSelectActivityFromStack(act);
            }
          }}
        />
      )}
      {item.kind === 'poi' && <PoiPreview poi={item.data} />}
      {item.kind === 'person' && (
        <PersonPreview
          match={item.data}
          isExpanded={mode === 'inline' ? false : isExpanded}
          onViewDetails={handleViewDetails}
        />
      )}
      {item.kind === 'community' && (
        <CommunityPreview
          community={item.data}
          isExpanded={mode === 'inline' ? false : isExpanded}
          onViewDetails={handleViewDetails}
        />
      )}
    </>
  );

  if (mode === 'inline') {
    return (
      <View style={styles.inlineSheet}>
        <TouchableOpacity
          style={styles.inlineCloseBtn}
          onPress={onDismiss}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityLabel="Close preview"
        >
          <Ionicons name="close" size={16} color={D.textSecondary} />
        </TouchableOpacity>
        {content}
      </View>
    );
  }

  return (
    <Animated.View
      style={[
        styles.sheet,
        {
          transform: [{ translateY }],
          paddingBottom: insets.bottom + 8,
          height: EXPANDED_HEIGHT,
          bottom: -EXPANDED_HEIGHT + PEEK_HEIGHT,
        },
      ]}
      {...panResponder.panHandlers}
    >
      {/* Handle bar */}
      <View style={styles.handleBar} />
      {content}
    </Animated.View>
  );
});

// — Place / POI Preview (OpenStreetMap / OpenFreeMap, never opens ActivityDetailModal) —
function PoiPreview({ poi }: { poi: MapPoiItem }) {
  const iconName: keyof typeof Ionicons.glyphMap =
    poi.category === 'sports'
      ? 'football-outline'
      : poi.category === 'parks'
      ? 'leaf-outline'
      : poi.category === 'entertainment'
      ? 'film-outline'
      : 'cafe-outline';

  return (
    <View style={styles.previewContent}>
      <View style={styles.activityRow}>
        <View style={styles.poiIconBox}>
          <Ionicons name={iconName} size={26} color="#FFFFFF" />
        </View>
        <View style={styles.infoColumn}>
          <Text style={styles.categoryLabel}>
            {poi.categoryLabel.toUpperCase()} · {poi.subclass.toUpperCase()}
          </Text>
          <Text style={styles.itemTitle} numberOfLines={2}>
            {poi.name}
          </Text>
          {poi.address ? (
            <View style={styles.metaRow}>
              <Ionicons name="location-outline" size={12} color={D.textSecondary} />
              <Text style={styles.metaText} numberOfLines={1}>
                {poi.address}
              </Text>
            </View>
          ) : (
            <View style={styles.metaRow}>
              <Ionicons name="navigate-outline" size={12} color={D.textSecondary} />
              <Text style={styles.metaText}>
                {poi.latitude.toFixed(4)}, {poi.longitude.toFixed(4)}
              </Text>
            </View>
          )}
          <Text style={styles.poiSourceText}>Source: {poi.source}</Text>
        </View>
      </View>

      <TouchableOpacity
        style={styles.viewDetailsBtn}
        onPress={() =>
          openExternalDirections({
            latitude: poi.latitude,
            longitude: poi.longitude,
            title: poi.name,
            address: poi.address || undefined,
          })
        }
        activeOpacity={0.88}
      >
        <Text style={styles.viewDetailsBtnText}>Get Directions  →</Text>
      </TouchableOpacity>
    </View>
  );
}

// — Venue Stack Preview (multiple activities at the same venue/location) —
function VenueStackPreview({
  venue,
  onSelectActivity,
}: {
  venue: VenueGroup;
  onSelectActivity: (activity: ActivityWithDetails) => void;
}) {
  return (
    <View style={styles.previewContent}>
      <View style={styles.stackHeader}>
        <Text style={styles.categoryLabel}>
          {venue.activities.length} ACTIVITIES AT THIS LOCATION
        </Text>
        <Text style={styles.itemTitle} numberOfLines={1}>
          {venue.venueName}
        </Text>
        {venue.venueAddress && venue.venueAddress !== venue.venueName ? (
          <Text style={styles.metaText} numberOfLines={1}>
            {venue.venueAddress}
          </Text>
        ) : null}
      </View>

      <ScrollView
        style={styles.stackList}
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled
      >
        {venue.activities.map((item) => {
          const raw = item.rawItem;
          if (!raw) return null;
          const coverUrl = raw.photo_url || getHobbyImageUrl(raw.hobby?.name, raw.title);
          const dateStr = formatActivitySchedule(raw.scheduled_at, {
            includeTime: true,
            shortDate: true,
          });
          const acceptedCount =
            raw.participants?.filter((p) => p.status === 'accepted' || p.status === 'joined')
              .length ?? 0;
          const spotsLeft =
            raw.max_participants != null ? raw.max_participants - acceptedCount : null;

          return (
            <TouchableOpacity
              key={raw.id}
              style={styles.stackRow}
              onPress={() => onSelectActivity(raw)}
              activeOpacity={0.82}
            >
              <Image source={{ uri: coverUrl }} style={styles.stackThumb} resizeMode="cover" />
              <View style={styles.stackRowInfo}>
                <Text style={styles.stackRowCat}>
                  {(raw.hobby?.name || item.category || 'Activity').toUpperCase()}
                </Text>
                <Text style={styles.stackRowTitle} numberOfLines={1}>
                  {raw.title}
                </Text>
                <Text style={styles.metaText} numberOfLines={1}>
                  {dateStr}
                  {spotsLeft != null && spotsLeft > 0 ? ` · ${spotsLeft} spots left` : ''}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={D.textSecondary} />
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

// — Activity Preview —
function ActivityPreview({
  activity,
  isExpanded,
  onViewDetails,
  onBookmark,
  isBookmarked,
}: {
  activity: ActivityWithDetails;
  isExpanded: boolean;
  onViewDetails: () => void;
  onBookmark?: (id: string) => void;
  isBookmarked?: (id: string) => boolean;
}) {
  const coverUrl = activity.photo_url || getHobbyImageUrl(activity.hobby?.name, activity.title);
  const hobbyName = activity.hobby?.name || 'Activity';
  const dateStr = formatActivitySchedule(activity.scheduled_at, { includeTime: true });
  const locationName = activity.location_name || 'Location TBD';
  const accepted = activity.participants?.filter(
    (p) => p.status === 'accepted' || p.status === 'joined'
  ).length ?? 0;
  const bookmarked = isBookmarked?.(activity.id) ?? false;

  return (
    <View style={styles.previewContent}>
      <View style={styles.activityRow}>
        {/* Thumbnail */}
        <View style={styles.thumbnailContainer}>
          <Image source={{ uri: coverUrl }} style={styles.thumbnail} resizeMode="cover" />
        </View>

        {/* Info */}
        <View style={styles.infoColumn}>
          <View style={styles.infoTopRow}>
            <Text style={styles.categoryLabel}>
              {hobbyName.toUpperCase()} · {activity.location_name?.split(',')[0] || 'Nearby'}
            </Text>
            {onBookmark && (
              <TouchableOpacity
                onPress={() => onBookmark(activity.id)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons
                  name={bookmarked ? 'bookmark' : 'bookmark-outline'}
                  size={18}
                  color="#FFFFFF"
                />
              </TouchableOpacity>
            )}
          </View>
          <Text style={styles.itemTitle} numberOfLines={2}>
            {activity.title}
          </Text>
          <View style={styles.metaRow}>
            <Ionicons name="calendar-outline" size={12} color={D.textSecondary} />
            <Text style={styles.metaText}>{dateStr}</Text>
          </View>
          <View style={styles.metaRow}>
            <Ionicons name="people-outline" size={12} color={D.textSecondary} />
            <Text style={styles.metaText}>{accepted} going</Text>
          </View>
        </View>
      </View>

      {isExpanded && activity.description ? (
        <Text style={styles.descriptionText} numberOfLines={3}>
          {activity.description}
        </Text>
      ) : null}

      {/* CTA */}
      <TouchableOpacity style={styles.viewDetailsBtn} onPress={onViewDetails} activeOpacity={0.88}>
        <Text style={styles.viewDetailsBtnText}>View Details  →</Text>
      </TouchableOpacity>
    </View>
  );
}

// — Person Preview —
function PersonPreview({
  match,
  isExpanded,
  onViewDetails,
}: {
  match: UserMatchProfile;
  isExpanded: boolean;
  onViewDetails: () => void;
}) {
  const { profile, sharedHobbyName } = match;
  const name = profile.first_name || 'Member';
  const handle = ProfileService.formatHandle(profile);
  const avatarUrl = profile.avatar_url || getAvatarImageUrl(name);
  const hobbySummary = sharedHobbyName
    ? `Plays ${sharedHobbyName}`
    : match.hobbies?.[0]?.hobby?.name
    ? `Into ${match.hobbies[0].hobby.name}`
    : 'Hobbyist';

  return (
    <View style={styles.previewContent}>
      <View style={styles.activityRow}>
        <Image source={{ uri: avatarUrl }} style={styles.avatarCircle} />
        <View style={styles.infoColumn}>
          <Text style={styles.itemTitle}>{name}</Text>
          <Text style={styles.categoryLabel}>{handle}</Text>
          <Text style={styles.metaTextLg}>{hobbySummary}</Text>
        </View>
      </View>
      <TouchableOpacity style={styles.viewDetailsBtn} onPress={onViewDetails} activeOpacity={0.88}>
        <Text style={styles.viewDetailsBtnText}>View Profile  →</Text>
      </TouchableOpacity>
    </View>
  );
}

// — Community Preview —
function CommunityPreview({
  community,
  isExpanded,
  onViewDetails,
}: {
  community: CommunityWithDetails;
  isExpanded: boolean;
  onViewDetails: () => void;
}) {
  const coverUrl =
    community.avatar_url || community.cover_url || getHobbyImageUrl(community.hobby?.name);
  const memberCount = community.member_count ?? 0;

  return (
    <View style={styles.previewContent}>
      <View style={styles.activityRow}>
        <View style={styles.thumbnailContainer}>
          <Image source={{ uri: coverUrl }} style={styles.thumbnail} resizeMode="cover" />
        </View>
        <View style={styles.infoColumn}>
          <Text style={styles.categoryLabel}>
            COMMUNITY · {community.city || community.location_name || 'Local'}
          </Text>
          <Text style={styles.itemTitle} numberOfLines={2}>
            {community.name}
          </Text>
          <View style={styles.metaRow}>
            <Ionicons name="people-outline" size={12} color={D.textSecondary} />
            <Text style={styles.metaText}>{memberCount} members</Text>
          </View>
          {community.hobby?.name ? (
            <View style={styles.metaRow}>
              <Ionicons name="football-outline" size={12} color={D.textSecondary} />
              <Text style={styles.metaText}>{community.hobby.name}</Text>
            </View>
          ) : null}
        </View>
      </View>

      {isExpanded && community.description ? (
        <Text style={styles.descriptionText} numberOfLines={3}>
          {community.description}
        </Text>
      ) : null}

      <TouchableOpacity style={styles.viewDetailsBtn} onPress={onViewDetails} activeOpacity={0.88}>
        <Text style={styles.viewDetailsBtnText}>View Community  →</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    backgroundColor: D.bg,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderTopWidth: 1,
    borderTopColor: D.border,
    paddingTop: 8,
    paddingHorizontal: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 12,
  },
  inlineSheet: {
    backgroundColor: D.bg,
    padding: 16,
    position: 'relative',
  },
  inlineCloseBtn: {
    position: 'absolute',
    top: 10,
    right: 10,
    zIndex: 10,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: D.pillBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  handleBar: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignSelf: 'center',
    marginBottom: 16,
  },
  previewContent: {
    flex: 1,
  },
  activityRow: {
    flexDirection: 'row',
    gap: 14,
    marginBottom: 14,
  },
  thumbnailContainer: {
    width: 80,
    height: 80,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#141C28',
    flexShrink: 0,
  },
  thumbnail: {
    width: '100%',
    height: '100%',
  },
  avatarCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#141C28',
    flexShrink: 0,
  },
  infoColumn: {
    flex: 1,
    justifyContent: 'center',
    gap: 4,
  },
  infoTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  categoryLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 10,
    color: D.textSecondary,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  itemTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    color: D.textPrimary,
    letterSpacing: -0.3,
    lineHeight: 20,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  metaText: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: D.textSecondary,
  },
  metaTextLg: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: D.textSecondary,
  },
  descriptionText: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: D.textSecondary,
    lineHeight: 19,
    marginBottom: 14,
  },
  viewDetailsBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 'auto',
  },
  viewDetailsBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: '#000000',
    letterSpacing: -0.2,
  },
  stackHeader: {
    marginBottom: 10,
    gap: 2,
  },
  stackList: {
    maxHeight: 240,
  },
  stackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 9,
    borderTopWidth: 1,
    borderTopColor: D.border,
  },
  stackThumb: {
    width: 48,
    height: 48,
    borderRadius: 8,
    backgroundColor: '#141C28',
    flexShrink: 0,
  },
  stackRowInfo: {
    flex: 1,
    gap: 2,
  },
  stackRowCat: {
    fontFamily: FontFamily.medium,
    fontSize: 10,
    color: D.textMuted,
    letterSpacing: 0.5,
  },
  stackRowTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: D.textPrimary,
  },
  poiIconBox: {
    width: 68,
    height: 68,
    borderRadius: 12,
    backgroundColor: '#141C28',
    borderWidth: 1,
    borderColor: D.border,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  poiSourceText: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: D.textMuted,
    marginTop: 2,
  },
});

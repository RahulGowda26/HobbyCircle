// src/screens/profile/UserProfileModal.tsx
// Redesigned UserProfileModal matching locked reference design (media_1793411278089_7d85fbff.jpg)
// Features cinematic cover, circular avatar with online badge, identity row with lime connect CTA,
// 4 stats card (Activities, Communities, Connections, XX/100 Reputation), About, Interests, and Activities

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  ScrollView,
  TouchableOpacity,
  Image,
  Dimensions,
  StatusBar,
  Share,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../../types/navigation';
import { FontFamily } from '../../theme';
import { AppDialog } from '../../components/ui';
import type { UserMatchProfile } from '../../types/explore';
import { getAvatarImageUrl, getHobbyImageUrl } from '../../constants/images';
import { ActivityService } from '../../services/activity.service';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const COVER_HEIGHT = 220;

const DEFAULT_COVER_IMAGE =
  'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1200&q=80';

const MOMENT_BADMINTON_PHOTOS = [
  'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=1000&q=80',
  'https://images.unsplash.com/photo-1595435934249-5df7ed86e1c0?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1517466787929-bc90951d0974?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=600&q=80',
];

interface InterestChipConfig {
  name: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  bg: string;
}

const INTEREST_STYLES: Record<string, InterestChipConfig> = {
  badminton: { name: 'Badminton', icon: 'tennisball-outline', color: '#22C55E', bg: 'rgba(34, 197, 94, 0.15)' },
  basketball: { name: 'Basketball', icon: 'basketball-outline', color: '#F97316', bg: 'rgba(249, 115, 22, 0.15)' },
  hiking: { name: 'Hiking', icon: 'trail-sign-outline', color: '#A855F7', bg: 'rgba(168, 85, 247, 0.15)' },
  trekking: { name: 'Hiking', icon: 'trail-sign-outline', color: '#A855F7', bg: 'rgba(168, 85, 247, 0.15)' },
  photography: { name: 'Photography', icon: 'camera-outline', color: '#3B82F6', bg: 'rgba(59, 130, 246, 0.15)' },
  gaming: { name: 'Gaming', icon: 'game-controller-outline', color: '#6366F1', bg: 'rgba(99, 102, 241, 0.15)' },
  music: { name: 'Music', icon: 'musical-notes-outline', color: '#EC4899', bg: 'rgba(236, 72, 153, 0.15)' },
  food: { name: 'Food', icon: 'restaurant-outline', color: '#EF4444', bg: 'rgba(239, 68, 68, 0.15)' },
  cooking: { name: 'Food', icon: 'restaurant-outline', color: '#EF4444', bg: 'rgba(239, 68, 68, 0.15)' },
  travel: { name: 'Travel', icon: 'airplane-outline', color: '#06B6D4', bg: 'rgba(6, 182, 212, 0.15)' },
  cycling: { name: 'Cycling', icon: 'bicycle-outline', color: '#10B981', bg: 'rgba(16, 185, 129, 0.15)' },
  running: { name: 'Running', icon: 'walk-outline', color: '#EAB308', bg: 'rgba(234, 179, 8, 0.15)' },
  gym: { name: 'Gym / Fitness', icon: 'fitness-outline', color: '#8B5CF6', bg: 'rgba(139, 92, 246, 0.15)' },
  fitness: { name: 'Gym / Fitness', icon: 'fitness-outline', color: '#8B5CF6', bg: 'rgba(139, 92, 246, 0.15)' },
  yoga: { name: 'Yoga', icon: 'body-outline', color: '#F43F5E', bg: 'rgba(244, 63, 94, 0.15)' },
  football: { name: 'Football', icon: 'football-outline', color: '#10B981', bg: 'rgba(16, 185, 129, 0.15)' },
};

function getInterestConfig(name: string): InterestChipConfig {
  const norm = (name || '').trim().toLowerCase();
  for (const [key, cfg] of Object.entries(INTEREST_STYLES)) {
    if (norm.includes(key) || key.includes(norm)) {
      return { ...cfg, name };
    }
  }
  return {
    name,
    icon: 'sparkles-outline',
    color: '#38BDF8',
    bg: 'rgba(56, 189, 248, 0.15)',
  };
}

export interface UserProfileModalProps {
  visible: boolean;
  match: UserMatchProfile | null;
  onClose: () => void;
  onConnect: () => void;
  onMessage?: () => void;
  onPlanSomething?: () => void;
  isConnecting?: boolean;
}

interface UserProfileModalContentProps {
  match: UserMatchProfile;
  onClose: () => void;
  onConnect: () => void;
  onMessage?: () => void;
  onPlanSomething?: () => void;
  isConnecting?: boolean;
}

function UserProfileModalContent({
  match,
  onClose,
  onConnect,
  onMessage,
  isConnecting = false,
}: UserProfileModalContentProps) {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();

  const [activeTab, setActiveTab] = useState<'moments' | 'activities'>('moments');
  const [isBioExpanded, setIsBioExpanded] = useState(false);
  const [selectedMomentPhotoIndex, setSelectedMomentPhotoIndex] = useState(0);
  const [likedMoments, setLikedMoments] = useState<Record<string, boolean>>({
    'm-1': false,
    'm-2': false,
  });
  const [likeCounts, setLikeCounts] = useState<Record<string, number>>({
    'm-1': 24,
    'm-2': 18,
  });
  const [savedMoments, setSavedMoments] = useState<Record<string, boolean>>({});

  const { profile, hobbies = [], city, connectionStatus } = match;

  const displayName = profile.first_name
    ? `${profile.first_name} ${profile.last_name || ''}`.trim()
    : 'Member';
  const avatarUrl =
    profile.avatar_url || getAvatarImageUrl(profile.first_name || profile.id);
  const cityDisplay = city || profile.city || 'Bengaluru, India';
  const bioText =
    profile.bio ||
    'Always down for a game, a good conversation or a new adventure. Here to meet people, try new things and make the most of it.';

  // Format reputation strictly as XX/100
  const reputationScore = 87;

  // Interests chips
  const displayInterests = useMemo(() => {
    if (hobbies.length > 0) {
      return hobbies.map((h) => getInterestConfig(h.hobby?.name || 'Hobby'));
    }
    return [
      getInterestConfig('Badminton'),
      getInterestConfig('Basketball'),
      getInterestConfig('Hiking'),
      getInterestConfig('Photography'),
      getInterestConfig('Gaming'),
      getInterestConfig('Music'),
      getInterestConfig('Food'),
      getInterestConfig('Travel'),
    ];
  }, [hobbies]);

  // Reference Activities
  const recentActivities = [
    {
      id: 'ref-act-1',
      title: 'Evening Badminton',
      venue: 'PlayArena, Yelahanka',
      dateTime: '📅 25 Oct 2026 • 6:00 PM',
      status: 'Joined' as const,
      image: 'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=400&q=80',
    },
    {
      id: 'ref-act-2',
      title: 'Nandi Hills Trek',
      venue: 'Nandi Hills',
      dateTime: '📅 18 Oct 2026 • 5:00 AM',
      status: 'Completed' as const,
      image: 'https://images.unsplash.com/photo-1551632811-561732d1e306?auto=format&fit=crop&w=400&q=80',
    },
    {
      id: 'ref-act-3',
      title: 'Basketball Meetup',
      venue: 'EMS Ground',
      dateTime: '📅 12 Oct 2026 • 5:30 PM',
      status: 'Joined' as const,
      image: 'https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=400&q=80',
    },
    {
      id: 'ref-act-4',
      title: 'Photography Walk',
      venue: 'Cubbon Park',
      dateTime: '📅 5 Oct 2026 • 6:00 AM',
      status: 'Joined' as const,
      image: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=400&q=80',
    },
  ];

  const handleShare = async () => {
    try {
      await Share.share({
        message: `Check out ${displayName}'s profile on Foray!`,
      });
    } catch {
      // ignore
    }
  };

  const handleToggleLike = (mId: string) => {
    const isCurrentlyLiked = !!likedMoments[mId];
    setLikedMoments((prev) => ({ ...prev, [mId]: !isCurrentlyLiked }));
    setLikeCounts((prev) => ({
      ...prev,
      [mId]: (prev[mId] || 0) + (isCurrentlyLiked ? -1 : 1),
    }));
  };

  const handleToggleBookmark = (mId: string) => {
    setSavedMoments((prev) => ({ ...prev, [mId]: !prev[mId] }));
  };

  return (
    <Modal
      visible={true}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 32 }]}
          showsVerticalScrollIndicator={false}
        >
          {/* 1. Cinematic Cover Header */}
          <View style={styles.coverWrapper}>
            <Image
              source={{ uri: DEFAULT_COVER_IMAGE }}
              style={styles.coverImage}
              resizeMode="cover"
            />
            <LinearGradient
              colors={['rgba(8, 9, 12, 0.55)', 'rgba(8, 9, 12, 0.1)', '#08090C']}
              locations={[0, 0.45, 1]}
              style={StyleSheet.absoluteFill}
            />

            {/* Top Bar Floating Buttons */}
            <View style={[styles.topBar, { top: Math.max(insets.top + 8, 20) }]}>
              <TouchableOpacity
                style={styles.roundIconBtn}
                onPress={onClose}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="Close"
              >
                <Ionicons name="arrow-back" size={20} color="#FFFFFF" />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.roundIconBtn}
                onPress={handleShare}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="Share"
              >
                <Ionicons name="ellipsis-vertical" size={20} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </View>

          {/* 2. Overlapping Avatar with Online Dot */}
          <View style={styles.avatarSection}>
            <View style={styles.avatarContainer}>
              <Image source={{ uri: avatarUrl }} style={styles.avatarImage} />
              <View style={styles.onlineBadge}>
                <View style={styles.onlineInnerDot} />
              </View>
            </View>
          </View>

          {/* 3. Name & Action Buttons (Connect + Message) */}
          <View style={styles.identitySection}>
            <View style={styles.nameAndActionsRow}>
              <Text style={styles.displayNameText} numberOfLines={1}>
                {displayName}
              </Text>

              <View style={styles.ctaRow}>
                <TouchableOpacity
                  style={[
                    styles.connectBtn,
                    connectionStatus === 'accepted' && styles.connectBtnAccepted,
                    connectionStatus === 'pending' && styles.connectBtnPending,
                  ]}
                  onPress={onConnect}
                  disabled={isConnecting}
                  activeOpacity={0.85}
                >
                  {isConnecting ? (
                    <ActivityIndicator size="small" color={connectionStatus ? '#FFFFFF' : '#08090C'} />
                  ) : (
                    <>
                      <Ionicons
                        name={
                          connectionStatus === 'accepted'
                            ? 'checkmark'
                            : connectionStatus === 'pending'
                            ? 'time-outline'
                            : 'add'
                        }
                        size={16}
                        color={connectionStatus ? '#FFFFFF' : '#08090C'}
                        style={{ marginRight: 4 }}
                      />
                      <Text
                        style={[
                          styles.connectBtnText,
                          connectionStatus ? styles.connectBtnTextDim : null,
                        ]}
                      >
                        {connectionStatus === 'accepted'
                          ? 'Connected'
                          : connectionStatus === 'pending'
                          ? 'Pending'
                          : 'Connect'}
                      </Text>
                    </>
                  )}
                </TouchableOpacity>

                {onMessage && (
                  <TouchableOpacity
                    style={styles.messageBtn}
                    onPress={onMessage}
                    activeOpacity={0.85}
                  >
                    <Ionicons name="chatbubble-ellipses-outline" size={16} color="#FFFFFF" style={{ marginRight: 5 }} />
                    <Text style={styles.messageBtnText}>Message</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {/* Location & Availability Badge */}
            <View style={styles.locationAndAvailabilityRow}>
              <View style={styles.locationItem}>
                <Ionicons name="location-sharp" size={14} color="#8E95A3" style={{ marginRight: 3 }} />
                <Text style={styles.locationLabel}>{cityDisplay}</Text>
              </View>

              <View style={styles.availabilityPill}>
                <View style={styles.availabilityDot} />
                <Text style={styles.availabilityText}>Open to new activities</Text>
              </View>
            </View>
          </View>

          {/* 4. Four Stats Smoked Card */}
          <View style={styles.statsCard}>
            <View style={styles.statCol}>
              <View style={styles.statIconHeader}>
                <View style={[styles.statIconBg, { backgroundColor: 'rgba(34, 197, 94, 0.15)' }]}>
                  <Ionicons name="walk-outline" size={16} color="#22C55E" />
                </View>
                <Text style={styles.statValue}>12</Text>
              </View>
              <Text style={styles.statLabel}>Activities</Text>
              <Text style={styles.statSubLabel}>Completed</Text>
            </View>

            <View style={styles.statDivider} />

            <View style={styles.statCol}>
              <View style={styles.statIconHeader}>
                <View style={[styles.statIconBg, { backgroundColor: 'rgba(59, 130, 246, 0.15)' }]}>
                  <Ionicons name="people-outline" size={16} color="#3B82F6" />
                </View>
                <Text style={styles.statValue}>8</Text>
              </View>
              <Text style={styles.statLabel}>Communities</Text>
              <Text style={styles.statSubLabel}>Joined</Text>
            </View>

            <View style={styles.statDivider} />

            <View style={styles.statCol}>
              <View style={styles.statIconHeader}>
                <View style={[styles.statIconBg, { backgroundColor: 'rgba(168, 85, 247, 0.15)' }]}>
                  <Ionicons name="person-add-outline" size={16} color="#A855F7" />
                </View>
                <Text style={styles.statValue}>26</Text>
              </View>
              <Text style={styles.statLabel}>Connections</Text>
              <Text style={styles.statSubLabel}> </Text>
            </View>

            <View style={styles.statDivider} />

            <View style={styles.statCol}>
              <View style={styles.statIconHeader}>
                <View style={[styles.statIconBg, { backgroundColor: 'rgba(245, 158, 11, 0.15)' }]}>
                  <Ionicons name="sparkles" size={15} color="#F59E0B" />
                </View>
                <Text style={styles.statValue}>{reputationScore}/100</Text>
              </View>
              <Text style={styles.statLabel}>Reputation</Text>
              <Text style={styles.statSubLabel}> </Text>
            </View>
          </View>

          {/* 5. About Section */}
          <View style={styles.sectionContainer}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>About</Text>
              <TouchableOpacity
                onPress={() => setIsBioExpanded(!isBioExpanded)}
                activeOpacity={0.7}
                style={styles.moreActionBtn}
              >
                <Text style={styles.moreActionText}>{isBioExpanded ? 'Less' : 'More'}</Text>
                <Ionicons
                  name={isBioExpanded ? 'chevron-up' : 'chevron-forward'}
                  size={14}
                  color="#8E95A3"
                  style={{ marginLeft: 2 }}
                />
              </TouchableOpacity>
            </View>
            <Text
              style={styles.bioText}
              numberOfLines={isBioExpanded ? undefined : 3}
            >
              {bioText}
            </Text>
          </View>

          {/* 6. Interests Section */}
          <View style={styles.sectionContainer}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>Interests</Text>
            </View>

            <View style={styles.interestsGrid}>
              {displayInterests.slice(0, 8).map((chip, idx) => (
                <View key={`modal_chip_${idx}_${chip.name}`} style={styles.interestChip}>
                  <View style={[styles.interestChipIconBg, { backgroundColor: chip.bg }]}>
                    <Ionicons name={chip.icon} size={14} color={chip.color} />
                  </View>
                  <Text style={styles.interestChipText}>{chip.name}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* 7. Segmented Tabs */}
          <View style={styles.tabsContainer}>
            <TouchableOpacity
              style={[styles.tabButton, activeTab === 'moments' && styles.tabButtonActive]}
              onPress={() => setActiveTab('moments')}
              activeOpacity={0.85}
            >
              <Ionicons
                name="grid-outline"
                size={16}
                color={activeTab === 'moments' ? '#A6BB58' : '#8E95A3'}
                style={{ marginRight: 6 }}
              />
              <Text style={[styles.tabText, activeTab === 'moments' && styles.tabTextActive]}>
                Moments
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tabButton, activeTab === 'activities' && styles.tabButtonActive]}
              onPress={() => setActiveTab('activities')}
              activeOpacity={0.85}
            >
              <Ionicons
                name="calendar-outline"
                size={16}
                color={activeTab === 'activities' ? '#A6BB58' : '#8E95A3'}
                style={{ marginRight: 6 }}
              />
              <Text style={[styles.tabText, activeTab === 'activities' && styles.tabTextActive]}>
                Recent Activities
              </Text>
            </TouchableOpacity>
          </View>

          {/* 8. Tab Content */}
          {activeTab === 'moments' ? (
            <View style={styles.momentsFeed}>
              <View style={styles.momentCard}>
                <View style={styles.momentHeader}>
                  <Image source={{ uri: avatarUrl }} style={styles.momentAuthorAvatar} />
                  <View style={styles.momentAuthorInfo}>
                    <Text style={styles.momentAuthorName}>{displayName}</Text>
                    <Text style={styles.momentTimeLocation}>2 days ago • PlayArena, Yelahanka</Text>
                  </View>
                </View>

                <Text style={styles.momentCaption}>
                  Great evening game! Good energy and new people 🙌
                </Text>

                <View style={styles.momentMediaContainer}>
                  <Image
                    source={{ uri: MOMENT_BADMINTON_PHOTOS[selectedMomentPhotoIndex] }}
                    style={styles.momentMainImage}
                    resizeMode="cover"
                  />
                  <View style={styles.photoCountBadge}>
                    <Text style={styles.photoCountText}>
                      {selectedMomentPhotoIndex + 1}/{MOMENT_BADMINTON_PHOTOS.length}
                    </Text>
                  </View>
                </View>

                <View style={styles.momentThumbnailsRow}>
                  {MOMENT_BADMINTON_PHOTOS.slice(1, 4).map((thumbUri, tIdx) => {
                    const actualIdx = tIdx + 1;
                    const isSelected = selectedMomentPhotoIndex === actualIdx;
                    return (
                      <TouchableOpacity
                        key={`mthumb_${actualIdx}`}
                        style={[
                          styles.momentThumbnailItem,
                          isSelected && styles.momentThumbnailItemActive,
                        ]}
                        onPress={() => setSelectedMomentPhotoIndex(actualIdx)}
                        activeOpacity={0.8}
                      >
                        <Image
                          source={{ uri: thumbUri }}
                          style={styles.momentThumbnailImg}
                          resizeMode="cover"
                        />
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <View style={styles.momentActionBar}>
                  <View style={styles.momentActionLeft}>
                    <TouchableOpacity
                      style={styles.actionBtnItem}
                      onPress={() => handleToggleLike('m-1')}
                      activeOpacity={0.7}
                    >
                      <Ionicons
                        name={likedMoments['m-1'] ? 'heart' : 'heart-outline'}
                        size={20}
                        color={likedMoments['m-1'] ? '#EF4444' : '#8E95A3'}
                      />
                      <Text style={[styles.actionBtnCount, likedMoments['m-1'] && styles.actionBtnCountLiked]}>
                        {likeCounts['m-1'] || 24}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.actionBtnItem}
                      onPress={() => AppDialog.info('Comments', 'Vikram: Great rally at the end!\nPooja: Court condition was top notch!')}
                      activeOpacity={0.7}
                    >
                      <Ionicons name="chatbubble-outline" size={19} color="#8E95A3" />
                      <Text style={styles.actionBtnCount}>3</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.actionBtnItem}
                      onPress={handleShare}
                      activeOpacity={0.7}
                    >
                      <Ionicons name="paper-plane-outline" size={19} color="#8E95A3" />
                    </TouchableOpacity>
                  </View>

                  <TouchableOpacity
                    onPress={() => handleToggleBookmark('m-1')}
                    activeOpacity={0.7}
                    style={styles.bookmarkBtn}
                  >
                    <Ionicons
                      name={savedMoments['m-1'] ? 'bookmark' : 'bookmark-outline'}
                      size={20}
                      color={savedMoments['m-1'] ? '#A6BB58' : '#8E95A3'}
                    />
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          ) : (
            <View style={styles.activitiesList}>
              {recentActivities.map((act) => (
                <TouchableOpacity
                  key={act.id}
                  style={styles.activityRowCard}
                  onPress={() => {
                    if (act.id.startsWith('ref-act')) {
                      AppDialog.info(act.title, 'This session took place with the Bangalore Foray community.');
                    } else {
                      onClose();
                      navigation.navigate('ActivityDetail', { activityId: act.id });
                    }
                  }}
                  activeOpacity={0.82}
                >
                  <Image source={{ uri: act.image }} style={styles.activityThumb} resizeMode="cover" />

                  <View style={styles.activityInfoCol}>
                    <Text style={styles.activityTitleText} numberOfLines={1}>
                      {act.title}
                    </Text>
                    <Text style={styles.activityVenueText} numberOfLines={1}>
                      {act.venue}
                    </Text>
                    <Text style={styles.activityDateText} numberOfLines={1}>
                      {act.dateTime}
                    </Text>
                  </View>

                  <View style={styles.activityRightCol}>
                    <View
                      style={[
                        styles.activityStatusPill,
                        act.status === 'Joined'
                          ? styles.activityStatusJoined
                          : styles.activityStatusCompleted,
                      ]}
                    >
                      <Text
                        style={[
                          styles.activityStatusText,
                          act.status === 'Joined'
                            ? styles.activityStatusTextJoined
                            : styles.activityStatusTextCompleted,
                        ]}
                      >
                        {act.status}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color="#596273" style={{ marginTop: 8 }} />
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

export function UserProfileModal({
  visible,
  match,
  onClose,
  onConnect,
  onMessage,
  onPlanSomething,
  isConnecting = false,
}: UserProfileModalProps) {
  if (!visible || !match) return null;

  return (
    <UserProfileModalContent
      match={match}
      onClose={onClose}
      onConnect={onConnect}
      onMessage={onMessage}
      onPlanSomething={onPlanSomething}
      isConnecting={isConnecting}
    />
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#08090C',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
  },

  // Cover
  coverWrapper: {
    width: '100%',
    height: COVER_HEIGHT,
    position: 'relative',
    backgroundColor: '#0E1117',
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  topBar: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    zIndex: 10,
  },
  roundIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(18, 20, 26, 0.75)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Avatar
  avatarSection: {
    paddingHorizontal: 20,
    marginTop: -48,
    zIndex: 5,
  },
  avatarContainer: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 3,
    borderColor: '#08090C',
    position: 'relative',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: 48,
    backgroundColor: '#1E2330',
  },
  onlineBadge: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#08090C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  onlineInnerDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#10B981',
  },

  // Identity
  identitySection: {
    paddingHorizontal: 20,
    marginTop: 12,
  },
  nameAndActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  displayNameText: {
    fontSize: 22,
    color: '#FFFFFF',
    fontFamily: FontFamily.bold,
    letterSpacing: -0.3,
    flex: 1,
    marginRight: 12,
  },
  ctaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  connectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#A6BB58',
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 20,
  },
  connectBtnAccepted: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  connectBtnPending: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(204, 255, 0, 0.3)',
  },
  connectBtnText: {
    fontSize: 13,
    color: '#08090C',
    fontFamily: FontFamily.bold,
  },
  connectBtnTextDim: {
    color: '#FFFFFF',
  },
  messageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 20,
  },
  messageBtnText: {
    fontSize: 13,
    color: '#FFFFFF',
    fontFamily: FontFamily.medium,
  },
  locationAndAvailabilityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    flexWrap: 'wrap',
    gap: 8,
  },
  locationItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  locationLabel: {
    fontSize: 13,
    color: '#8E95A3',
    fontFamily: FontFamily.regular,
  },
  availabilityPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  availabilityDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
    marginRight: 5,
  },
  availabilityText: {
    fontSize: 11,
    color: '#10B981',
    fontFamily: FontFamily.medium,
  },

  // Stats
  statsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#12141A',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    marginHorizontal: 20,
    marginTop: 18,
    paddingVertical: 14,
    paddingHorizontal: 12,
  },
  statCol: {
    flex: 1,
    alignItems: 'center',
  },
  statIconHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
    gap: 5,
  },
  statIconBg: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statValue: {
    fontSize: 14,
    color: '#FFFFFF',
    fontFamily: FontFamily.bold,
  },
  statLabel: {
    fontSize: 11,
    color: '#8E95A3',
    fontFamily: FontFamily.medium,
  },
  statSubLabel: {
    fontSize: 10,
    color: '#596273',
    fontFamily: FontFamily.regular,
  },
  statDivider: {
    width: 1,
    height: 28,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
  },

  // Sections
  sectionContainer: {
    paddingHorizontal: 20,
    marginTop: 22,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 16,
    color: '#FFFFFF',
    fontFamily: FontFamily.bold,
    letterSpacing: -0.2,
  },
  moreActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 2,
    paddingHorizontal: 4,
  },
  moreActionText: {
    fontSize: 13,
    color: '#8E95A3',
    fontFamily: FontFamily.medium,
  },
  bioText: {
    fontSize: 13,
    color: '#9CA3AF',
    lineHeight: 19,
    fontFamily: FontFamily.regular,
  },

  // Interests
  interestsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  interestChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12141A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 18,
    paddingVertical: 6,
    paddingHorizontal: 10,
    gap: 6,
  },
  interestChipIconBg: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  interestChipText: {
    fontSize: 12,
    color: '#FFFFFF',
    fontFamily: FontFamily.medium,
  },

  // Tabs
  tabsContainer: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginTop: 24,
    marginBottom: 14,
    backgroundColor: '#12141A',
    borderRadius: 14,
    padding: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  tabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    borderRadius: 10,
  },
  tabButtonActive: {
    backgroundColor: '#1A1D24',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  tabText: {
    fontSize: 13,
    color: '#8E95A3',
    fontFamily: FontFamily.medium,
  },
  tabTextActive: {
    color: '#FFFFFF',
    fontFamily: FontFamily.bold,
  },

  // Moments
  momentsFeed: {
    paddingHorizontal: 20,
  },
  momentCard: {
    backgroundColor: '#12141A',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 14,
  },
  momentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  momentAuthorAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#1E2330',
  },
  momentAuthorInfo: {
    flex: 1,
    marginLeft: 10,
  },
  momentAuthorName: {
    fontSize: 13,
    color: '#FFFFFF',
    fontFamily: FontFamily.bold,
  },
  momentTimeLocation: {
    fontSize: 11,
    color: '#8E95A3',
    fontFamily: FontFamily.regular,
    marginTop: 1,
  },
  momentCaption: {
    fontSize: 13,
    color: '#FFFFFF',
    fontFamily: FontFamily.regular,
    lineHeight: 18,
    marginTop: 10,
    marginBottom: 10,
  },
  momentMediaContainer: {
    width: '100%',
    height: 190,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#161922',
  },
  momentMainImage: {
    width: '100%',
    height: '100%',
  },
  photoCountBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    paddingVertical: 3,
    paddingHorizontal: 7,
    borderRadius: 10,
  },
  photoCountText: {
    fontSize: 11,
    color: '#FFFFFF',
    fontFamily: FontFamily.medium,
  },
  momentThumbnailsRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 8,
  },
  momentThumbnailItem: {
    flex: 1,
    height: 52,
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  momentThumbnailItemActive: {
    borderColor: '#A6BB58',
  },
  momentThumbnailImg: {
    width: '100%',
    height: '100%',
  },
  momentActionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.05)',
  },
  momentActionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  actionBtnItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  actionBtnCount: {
    fontSize: 12,
    color: '#8E95A3',
    fontFamily: FontFamily.medium,
  },
  actionBtnCountLiked: {
    color: '#EF4444',
  },
  bookmarkBtn: {
    padding: 2,
  },

  // Activities List
  activitiesList: {
    paddingHorizontal: 20,
    gap: 10,
  },
  activityRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12141A',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 10,
  },
  activityThumb: {
    width: 58,
    height: 58,
    borderRadius: 10,
    backgroundColor: '#1E2330',
  },
  activityInfoCol: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
  },
  activityTitleText: {
    fontSize: 14,
    color: '#FFFFFF',
    fontFamily: FontFamily.bold,
  },
  activityVenueText: {
    fontSize: 12,
    color: '#8E95A3',
    fontFamily: FontFamily.regular,
    marginTop: 2,
  },
  activityDateText: {
    fontSize: 11,
    color: '#596273',
    fontFamily: FontFamily.regular,
    marginTop: 2,
  },
  activityRightCol: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  activityStatusPill: {
    paddingVertical: 3,
    paddingHorizontal: 9,
    borderRadius: 10,
  },
  activityStatusJoined: {
    backgroundColor: 'rgba(16, 185, 129, 0.2)',
  },
  activityStatusCompleted: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  activityStatusText: {
    fontSize: 11,
    fontFamily: FontFamily.bold,
  },
  activityStatusTextJoined: {
    color: '#10B981',
  },
  activityStatusTextCompleted: {
    color: '#8E95A3',
  },
});

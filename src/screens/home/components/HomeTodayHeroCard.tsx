// HomeTodayHeroCard — Section 3: WHAT'S HAPPENING TODAY?
// Visually dominant HERO card with cinematic photography, gradient overlay,
// activity details, participant avatars, and direct CTA.

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, FontSize, Spacing, BorderRadius } from '../../../theme';
import { HomeTheme } from '../theme/homeTheme';
import type { ActivityWithDetails } from '../../../types/database';
import { getHobbyImageUrl, getAvatarImageUrl } from '../../../constants/images';

interface HomeTodayHeroCardProps {
  todayActivity?: ActivityWithDetails | null;
  personalTodayActivity?: ActivityWithDetails | null;
  nearbyCount?: number;
  nearbyActivitiesTodayCount?: number;
  nearbySampleCategories?: string[];
  heroImageHobby?: string;
  onPressActivity: (activity: ActivityWithDetails) => void;
  onPressExplore: () => void;
}

export const HomeTodayHeroCard = React.memo(function HomeTodayHeroCard({
  todayActivity,
  personalTodayActivity,
  nearbyCount = 0,
  nearbyActivitiesTodayCount = 0,
  nearbySampleCategories = [],
  heroImageHobby,
  onPressActivity,
  onPressExplore,
}: HomeTodayHeroCardProps) {
  const [isSaved, setIsSaved] = useState(false);

  // Determine if user has a personal scheduled activity today
  const personalActivity = personalTodayActivity ?? (
    todayActivity && (todayActivity.is_user_joined || todayActivity.user_participant_status === 'accepted')
      ? todayActivity
      : null
  );

  // 1. User HAS a personal activity today -> show user's plan
  if (personalActivity) {
    const hobbyName = personalActivity.hobby?.name || 'Football';
    const photoUrl = getHobbyImageUrl(hobbyName);

    const timeString = (() => {
      try {
        const start = new Date(personalActivity.scheduled_at);
        const end = new Date(personalActivity.end_at);
        const startStr = start.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
        const endStr = end.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
        return `Today · ${startStr} – ${endStr}`;
      } catch {
        return 'Today · 6:00 PM – 7:30 PM';
      }
    })();

    const joinedParticipants = (personalActivity.participants ?? []).filter(
      (p) => p.status === 'accepted' || p.status === 'joined'
    );
    const joinedCount = Math.max(1, joinedParticipants.length);
    const maxCount = personalActivity.max_participants;
    const participantLabel = maxCount
      ? `${joinedCount}/${maxCount} going`
      : `${joinedCount} ${joinedCount === 1 ? 'person' : 'people'} going`;

    const sampleAvatars = joinedParticipants.length > 0
      ? joinedParticipants.slice(0, 4).map((p, idx) =>
          p.profile?.avatar_url || getAvatarImageUrl(p.profile?.first_name || `User${idx}`)
        )
      : [
          personalActivity.creator?.avatar_url ||
            getAvatarImageUrl(personalActivity.creator?.first_name || 'Host'),
        ];

    return (
      <View style={styles.container}>
        <TouchableOpacity
          style={styles.heroCard}
          onPress={() => onPressActivity(personalActivity)}
          activeOpacity={0.92}
        >
          {/* Full-bleed photography */}
          <Image source={{ uri: photoUrl }} style={styles.heroImage} />

          <LinearGradient
            colors={['rgba(0,0,0,0.45)', 'rgba(0,0,0,0.15)', 'rgba(0,0,0,0.9)']}
            locations={[0, 0.35, 1]}
            style={styles.gradientOverlay}
          >
            {/* Top Bar inside card */}
            <View style={styles.topBar}>
              <Text style={styles.heroBadgeText}>WHAT'S HAPPENING TODAY?</Text>
              <TouchableOpacity
                onPress={() => setIsSaved((prev) => !prev)}
                activeOpacity={0.7}
                style={styles.heartButton}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons
                  name={isSaved ? 'heart' : 'heart-outline'}
                  size={22}
                  color={isSaved ? '#EF4444' : '#FFFFFF'}
                />
              </TouchableOpacity>
            </View>

            {/* Bottom Content Area */}
            <View style={styles.bottomContent}>
              <Text style={styles.activityTitle} numberOfLines={1}>
                {personalActivity.title}
              </Text>

              <View style={styles.metaRow}>
                <Ionicons name="calendar-outline" size={13} color="#FFFFFF" style={styles.metaIcon} />
                <Text style={styles.metaText}>{timeString}</Text>
              </View>

              <View style={styles.metaRow}>
                <Ionicons name="location-sharp" size={13} color="#FFFFFF" style={styles.metaIcon} />
                <Text style={styles.metaText} numberOfLines={1}>
                  {personalActivity.location_name || 'Nandi Hills Sports Arena'}
                </Text>
              </View>

              {/* Participant Avatars & CTA row */}
              <View style={styles.ctaRow}>
                <View style={styles.avatarGroup}>
                  {sampleAvatars.map((avatar, i) => (
                    <View key={i} style={[styles.avatarStackItem, { marginLeft: i === 0 ? 0 : -8 }]}>
                      <Image
                        source={{ uri: avatar }}
                        style={styles.avatarMini}
                      />
                    </View>
                  ))}
                  <Text style={styles.participantCountText}>{participantLabel}</Text>
                </View>
              </View>

              <TouchableOpacity
                style={styles.actionButton}
                onPress={() => onPressActivity(personalActivity)}
                activeOpacity={0.85}
              >
                <Text style={styles.actionButtonText}>View Activity →</Text>
              </TouchableOpacity>
            </View>
          </LinearGradient>
        </TouchableOpacity>
      </View>
    );
  }

  // 2. User has NO personal activity today -> show nearby opportunity discovery hero
  const primaryHobby = heroImageHobby || nearbySampleCategories[0] || 'Football';
  const heroPhoto = getHobbyImageUrl(primaryHobby);

  const headline = nearbyActivitiesTodayCount > 0
    ? `${nearbyActivitiesTodayCount} ${nearbyActivitiesTodayCount === 1 ? 'activity' : 'activities'} happening today`
    : `${nearbyCount > 0 ? nearbyCount : 'Exciting'} activities happening near you`;

  const categoriesToShow = nearbySampleCategories.length > 0
    ? nearbySampleCategories.slice(0, 3)
    : ['Football', 'Badminton', 'Tennis'];

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={styles.heroCard}
        onPress={onPressExplore}
        activeOpacity={0.92}
      >
        <Image source={{ uri: heroPhoto }} style={styles.heroImage} />

        <LinearGradient
          colors={['rgba(0,0,0,0.45)', 'rgba(0,0,0,0.2)', 'rgba(0,0,0,0.9)']}
          locations={[0, 0.35, 1]}
          style={styles.gradientOverlay}
        >
          <View style={styles.topBar}>
            <Text style={styles.heroBadgeText}>WHAT'S HAPPENING NEAR YOU?</Text>
            <TouchableOpacity
              onPress={() => setIsSaved((prev) => !prev)}
              activeOpacity={0.7}
              style={styles.heartButton}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons
                name={isSaved ? 'heart' : 'heart-outline'}
                size={22}
                color={isSaved ? '#EF4444' : '#FFFFFF'}
              />
            </TouchableOpacity>
          </View>

          <View style={styles.bottomContent}>
            <Text style={styles.discoveryTitle} numberOfLines={2}>
              {headline}
            </Text>

            {/* 2-3 Real Activity Categories / Examples */}
            <View style={styles.pillsRow}>
              {categoriesToShow.map((cat, i) => (
                <View key={i} style={styles.discoveryPill}>
                  <Text style={styles.discoveryPillText}>{cat}</Text>
                </View>
              ))}
            </View>

            <TouchableOpacity
              style={styles.actionButton}
              onPress={onPressExplore}
              activeOpacity={0.85}
            >
              <Text style={styles.actionButtonText}>Explore Activities →</Text>
            </TouchableOpacity>
          </View>
        </LinearGradient>
      </TouchableOpacity>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: Spacing[4],
    marginBottom: Spacing[3.5],
  },
  heroCard: {
    height: 192,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#1E293B',
    position: 'relative',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 3,
  },
  heroImage: {
    ...StyleSheet.absoluteFill,
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  gradientOverlay: {
    ...StyleSheet.absoluteFill,
    padding: 14,
    justifyContent: 'space-between',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  heroBadgeText: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.9)',
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  heartButton: {
    padding: 2,
  },
  bottomContent: {
    gap: 4,
  },
  activityTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 23,
    color: '#FFFFFF',
    letterSpacing: -0.4,
    lineHeight: 28,
    marginBottom: 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metaIcon: {
    marginRight: 6,
  },
  metaText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.92)',
  },
  ctaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    marginBottom: 6,
  },
  avatarGroup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarStackItem: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#12141C',
    overflow: 'hidden',
    backgroundColor: '#1E2330',
  },
  avatarMini: {
    width: '100%',
    height: '100%',
  },
  participantCountText: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    color: 'rgba(255, 255, 255, 0.92)',
    marginLeft: 8,
  },
  actionButton: {
    backgroundColor: HomeTheme.colors.primary,
    alignSelf: 'flex-start',
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: BorderRadius.full,
    marginTop: 2,
  },
  actionButtonText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#FFFFFF',
  },
  discoveryTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 19.5,
    color: '#FFFFFF',
    letterSpacing: -0.3,
    lineHeight: 24,
    marginBottom: 5,
  },
  pillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  discoveryPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: BorderRadius.full,
    borderWidth: 0.5,
    borderColor: 'rgba(255, 255, 255, 0.4)',
  },
  discoveryPillText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11.5,
    color: '#FFFFFF',
  },
  emptyTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 22,
    color: '#FFFFFF',
    marginBottom: 4,
  },
  emptySubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 13.5,
    color: 'rgba(255, 255, 255, 0.9)',
    marginBottom: 10,
    lineHeight: 18,
  },
});

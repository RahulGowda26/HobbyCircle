// CompletionStep (Step 7) — "Your profile, ready."
// FORAY design: Polished profile review summary, working edit actions for all sections,
// and finalized "Explore FORAY" entry into the app.

import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, FontSize, Spacing, Radii } from '../../../theme';
import { OnboardingBottomAction } from '../../../components/ui/OnboardingBottomAction';
import { InlineErrorState } from '../../../components/ui/InlineErrorState';
import type {
  ProfileRow,
  UserHobbyRow,
  HobbyRow,
  UserLocationRow,
  UserMotivationRow,
  UserAvailabilityRow,
  UserHobbyPlaystyleRow,
  OnboardingStep,
} from '../../../types/database';

interface CompletionStepProps {
  profile: ProfileRow | null;
  userHobbies: (UserHobbyRow & { hobby?: HobbyRow })[];
  playstyles?: UserHobbyPlaystyleRow[];
  availability?: UserAvailabilityRow[];
  location: UserLocationRow | null;
  motivations: UserMotivationRow[];
  onEditSection: (targetStep: OnboardingStep) => void;
  onComplete: () => Promise<void>;
  isLoading: boolean;
}

const PLAYSTYLE_LABELS: Record<string, string> = {
  casual: 'Casual',
  social: 'Social',
  competitive: 'Competitive',
  skill_focused: 'Learning',
  beginner_friendly: 'Welcoming',
};

export function CompletionStep({
  profile,
  userHobbies,
  playstyles = [],
  availability = [],
  location,
  motivations,
  onEditSection,
  onComplete,
  isLoading,
}: CompletionStepProps) {
  const [error, setError] = useState<string | null>(null);

  const handleStartExploring = async () => {
    setError(null);
    try {
      await onComplete();
    } catch (err: any) {
      console.warn('[CompletionStep] Finalization error:', err);
      setError(
        err?.message?.includes('network') || err?.message?.includes('connect')
          ? "You're having trouble connecting. Check your internet connection and try again."
          : err?.message ?? 'Could not finalize profile. Please try again.'
      );
    }
  };

  const formatSkillLevel = (level?: string) => {
    if (!level) return 'Beginner';
    return level.charAt(0).toUpperCase() + level.slice(1).replace('_', ' ');
  };

  // Availability summary
  const availabilitySummary = useMemo(() => {
    if (!availability || availability.length === 0) return 'Flexible schedule';
    const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const uniqueDayIndices = Array.from(new Set(availability.map((a) => a.day_of_week))).sort(
      (a, b) => a - b
    );
    const dayLabels = uniqueDayIndices.map((idx) => dayNames[idx] || `Day ${idx}`).join(', ');

    return `${availability.length} active time slot${availability.length === 1 ? '' : 's'} (${dayLabels})`;
  }, [availability]);

  // Unique playstyle chips
  const uniquePlaystyles = useMemo(() => {
    const set = new Set(playstyles.map((p) => p.playstyle));
    return Array.from(set);
  }, [playstyles]);

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.headerArea}>
          <Text style={styles.title} accessibilityRole="header">
            Your profile, ready.
          </Text>
          <Text style={styles.subtitle}>
            Review your details before entering FORAY.
          </Text>
        </View>

        <InlineErrorState error={error} onRetry={handleStartExploring} />

        {/* 1. Profile Summary Card */}
        <View style={styles.reviewCard}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.sectionTitle}>PROFILE BASICS</Text>
            <TouchableOpacity
              onPress={() => onEditSection('about')}
              style={styles.editBtn}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel="Edit profile basics"
            >
              <Text style={styles.editText}>Edit</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.profileRow}>
            {profile?.avatar_url ? (
              <Image source={{ uri: profile.avatar_url }} style={styles.avatarImg} />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Ionicons name="person" size={24} color="#64748B" />
              </View>
            )}

            <View style={styles.profileDetailsCol}>
              <Text style={styles.displayName}>{profile?.first_name || 'Member'}</Text>
              <Text style={styles.usernameHandle}>
                {profile?.username ? `@${profile.username.replace(/^@/, '')}` : '@member'}
              </Text>
              {profile?.bio ? (
                <Text style={styles.bioText} numberOfLines={2}>
                  "{profile.bio}"
                </Text>
              ) : null}
            </View>
          </View>
        </View>

        {/* 2. Selected Hobbies & Skill Levels */}
        <View style={styles.reviewCard}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.sectionTitle}>SELECTED HOBBIES</Text>
            <TouchableOpacity
              onPress={() => onEditSection('hobbies')}
              style={styles.editBtn}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel="Edit selected hobbies"
            >
              <Text style={styles.editText}>Edit</Text>
            </TouchableOpacity>
          </View>

          {userHobbies && userHobbies.length > 0 ? (
            <View style={styles.hobbiesList}>
              {userHobbies.map((uh) => (
                <View key={uh.hobby_id} style={styles.hobbyRow}>
                  <View style={styles.hobbyDot} />
                  <Text style={styles.hobbyName}>{uh.hobby?.name || 'Hobby'}</Text>
                  <Text style={styles.hobbySkillBadge}>
                    · {formatSkillLevel(uh.skill_level)}
                  </Text>
                </View>
              ))}
            </View>
          ) : (
            <Text style={styles.emptyNotice}>No hobbies selected yet</Text>
          )}
        </View>

        {/* 3. Participation Style & Goals */}
        <View style={styles.reviewCard}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.sectionTitle}>STYLE & GOALS</Text>
            <TouchableOpacity
              onPress={() => onEditSection('skills')}
              style={styles.editBtn}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel="Edit participation style and goals"
            >
              <Text style={styles.editText}>Edit</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.chipsSection}>
            <Text style={styles.chipsLabel}>Vibe</Text>
            <View style={styles.chipsWrap}>
              {uniquePlaystyles.length > 0 ? (
                uniquePlaystyles.map((style) => (
                  <View key={style} style={styles.styleChip}>
                    <Text style={styles.styleChipText}>
                      {PLAYSTYLE_LABELS[style] || style}
                    </Text>
                  </View>
                ))
              ) : (
                <View style={styles.styleChip}>
                  <Text style={styles.styleChipText}>Casual & Social</Text>
                </View>
              )}
            </View>
          </View>

          {motivations && motivations.length > 0 && (
            <View style={[styles.chipsSection, { marginTop: 10 }]}>
              <Text style={styles.chipsLabel}>Goals</Text>
              <View style={styles.chipsWrap}>
                {motivations.map((m) => (
                  <View key={m.id || m.motivation} style={styles.goalChip}>
                    <Text style={styles.goalChipText}>{m.motivation}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}
        </View>

        {/* 4. Availability Summary */}
        <View style={styles.reviewCard}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.sectionTitle}>AVAILABILITY</Text>
            <TouchableOpacity
              onPress={() => onEditSection('availability')}
              style={styles.editBtn}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel="Edit availability"
            >
              <Text style={styles.editText}>Edit</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.availabilityRow}>
            <Ionicons name="time-outline" size={18} color="#FFFFFF" />
            <Text style={styles.availabilityText}>{availabilitySummary}</Text>
          </View>
        </View>

        {/* 5. Location & Discovery Radius */}
        <View style={styles.reviewCard}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.sectionTitle}>LOCATION & RADIUS</Text>
            <TouchableOpacity
              onPress={() => onEditSection('location')}
              style={styles.editBtn}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel="Edit location"
            >
              <Text style={styles.editText}>Edit</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.locationRow}>
            <Ionicons name="location-outline" size={18} color="#FFFFFF" />
            <View style={styles.locationTextCol}>
              <Text style={styles.locationCity}>
                {location?.city || 'Bengaluru, India'}
              </Text>
              <Text style={styles.locationRadius}>
                Discovery Radius: {profile?.discovery_radius_km ?? 10} km
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Shared Bottom Action */}
      <OnboardingBottomAction
        primaryTitle="Explore FORAY"
        onPrimaryPress={handleStartExploring}
        isLoading={isLoading}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#08090C',
  },
  scrollContent: {
    paddingHorizontal: Spacing[6],
    paddingTop: Spacing[4],
    paddingBottom: Spacing[8],
  },
  headerArea: {
    marginBottom: Spacing[5],
  },
  title: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.xxl,
    color: '#FFFFFF',
    letterSpacing: -0.4,
    marginBottom: Spacing[1],
  },
  subtitle: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    color: '#94A3B8',
    lineHeight: 20,
  },
  reviewCard: {
    backgroundColor: '#12141C',
    borderRadius: Radii.lg,
    padding: Spacing[4],
    borderWidth: 1,
    borderColor: '#1E2330',
    marginBottom: Spacing[4],
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing[3],
    paddingBottom: Spacing[2],
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
  },
  sectionTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    color: '#CBD5E1',
    letterSpacing: 0.6,
  },
  editBtn: {
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: Radii.sm,
    backgroundColor: 'rgba(204, 255, 0, 0.1)',
    borderWidth: 1,
    borderColor: '#262933',
  },
  editText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    color: '#FFFFFF',
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarImg: {
    width: 52,
    height: 52,
    borderRadius: 26,
    marginRight: Spacing[3],
    borderWidth: 1,
    borderColor: '#262933',
  },
  avatarPlaceholder: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#161922',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing[3],
  },
  profileDetailsCol: {
    flex: 1,
  },
  displayName: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.base,
    color: '#FFFFFF',
  },
  usernameHandle: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.xs,
    color: '#9CA3AF',
    marginTop: 1,
  },
  bioText: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: '#94A3B8',
    marginTop: 4,
    fontStyle: 'italic',
  },
  hobbiesList: {
    gap: 8,
  },
  hobbyRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  hobbyDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FFFFFF',
    marginRight: 8,
  },
  hobbyName: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.sm,
    color: '#FFFFFF',
  },
  hobbySkillBadge: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: '#94A3B8',
    marginLeft: 4,
  },
  emptyNotice: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: '#64748B',
  },
  chipsSection: {},
  chipsLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 10,
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  styleChip: {
    backgroundColor: '#161922',
    borderWidth: 1,
    borderColor: '#262933',
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: Radii.sm,
  },
  styleChipText: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.xs,
    color: '#CBD5E1',
  },
  goalChip: {
    backgroundColor: '#161922',
    borderWidth: 1,
    borderColor: '#262933',
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: Radii.sm,
  },
  goalChipText: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.xs,
    color: '#FFFFFF',
  },
  availabilityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  availabilityText: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.sm,
    color: '#CBD5E1',
    flex: 1,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  locationTextCol: {
    flex: 1,
  },
  locationCity: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.sm,
    color: '#FFFFFF',
  },
  locationRadius: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: '#94A3B8',
    marginTop: 2,
  },
});

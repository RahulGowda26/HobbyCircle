// SkillAndPreferencesStep (Step 4) — "How do you like to participate?"
// Redesigned with FORAY dark aesthetics:
// Horizontal hobby selector, complete non-truncated skill descriptions,
// participation style chips, explicit "Apply to all hobbies", and clean goals section.

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, FontSize, Spacing, Radii } from '../../../theme';
import { OnboardingBottomAction } from '../../../components/ui/OnboardingBottomAction';
import { InlineErrorState } from '../../../components/ui/InlineErrorState';
import type { SkillLevel, Playstyle } from '../../../types/database';

interface HobbyPrefItem {
  hobbyId: string;
  hobbyName: string;
  skillLevel?: SkillLevel;
}

interface SkillAndPreferencesStepProps {
  selectedHobbies: HobbyPrefItem[];
  initialSkills?: Record<string, SkillLevel>;
  initialPlaystyles?: Record<string, Playstyle[]>;
  initialMotivations?: string[];
  onSave: (data: {
    skills: { hobbyId: string; skillLevel: SkillLevel }[];
    playstyles: Record<string, Playstyle[]>;
    motivations: string[];
  }) => Promise<void>;
  isLoading: boolean;
}

const SKILL_OPTIONS: { id: SkillLevel; label: string; description: string }[] = [
  {
    id: 'beginner',
    label: 'Beginner',
    description: 'Know the basics and still learning fundamentals',
  },
  {
    id: 'intermediate',
    label: 'Intermediate',
    description: 'Comfortable and play or participate regularly',
  },
  {
    id: 'advanced',
    label: 'Advanced',
    description: 'Experienced, skilled, and thrive in competitive play',
  },
];

const PLAYSTYLE_OPTIONS: { id: Playstyle; label: string; icon: string }[] = [
  { id: 'casual', label: 'Casual', icon: 'coffee-outline' },
  { id: 'social', label: 'Social', icon: 'people-outline' },
  { id: 'competitive', label: 'Competitive', icon: 'flash-outline' },
  { id: 'skill_focused', label: 'Learning', icon: 'school-outline' },
  { id: 'beginner_friendly', label: 'Welcoming', icon: 'heart-outline' },
];

const GOAL_OPTIONS = [
  { id: 'Meet new people', label: 'Meet new people', icon: 'people-outline' },
  { id: 'Improve my skills', label: 'Improve my skills', icon: 'trending-up-outline' },
  { id: 'Find teammates', label: 'Find teammates', icon: 'trophy-outline' },
  { id: 'Try something new', label: 'Try something new', icon: 'sparkles-outline' },
  { id: 'Stay active', label: 'Stay active', icon: 'fitness-outline' },
];

export function SkillAndPreferencesStep({
  selectedHobbies,
  initialSkills = {},
  initialPlaystyles = {},
  initialMotivations = [],
  onSave,
  isLoading,
}: SkillAndPreferencesStepProps) {
  const [activeHobbyId, setActiveHobbyId] = useState<string>(
    selectedHobbies[0]?.hobbyId || ''
  );

  const [skillsMap, setSkillsMap] = useState<Record<string, SkillLevel>>(() => {
    const map: Record<string, SkillLevel> = {};
    selectedHobbies.forEach((h) => {
      map[h.hobbyId] = initialSkills[h.hobbyId] || h.skillLevel || 'beginner';
    });
    return map;
  });

  const [playstylesMap, setPlaystylesMap] = useState<Record<string, Playstyle[]>>(() => {
    const map: Record<string, Playstyle[]> = {};
    selectedHobbies.forEach((h) => {
      map[h.hobbyId] = initialPlaystyles[h.hobbyId]?.length
        ? initialPlaystyles[h.hobbyId]
        : ['casual', 'social'];
    });
    return map;
  });

  const [selectedGoals, setSelectedGoals] = useState<string[]>(
    initialMotivations.length > 0 ? initialMotivations : ['Meet new people', 'Stay active']
  );

  const [error, setError] = useState<string | null>(null);
  const [copiedNotification, setCopiedNotification] = useState(false);

  const activeHobby =
    selectedHobbies.find((h) => h.hobbyId === activeHobbyId) || selectedHobbies[0];
  const activeSkill = activeHobby ? skillsMap[activeHobby.hobbyId] || 'beginner' : 'beginner';
  const activeStyles = activeHobby ? playstylesMap[activeHobby.hobbyId] || [] : [];

  const handleSelectSkill = (hobbyId: string, level: SkillLevel) => {
    setError(null);
    setSkillsMap((prev) => ({ ...prev, [hobbyId]: level }));
  };

  const handleTogglePlaystyle = (hobbyId: string, style: Playstyle) => {
    setError(null);
    setPlaystylesMap((prev) => {
      const current = prev[hobbyId] || [];
      const updated = current.includes(style)
        ? current.filter((s) => s !== style)
        : [...current, style];
      return { ...prev, [hobbyId]: updated };
    });
  };

  const handleApplyToAll = () => {
    if (!activeHobby) return;
    const currentStyles = playstylesMap[activeHobby.hobbyId] || ['casual', 'social'];
    const currentSkill = skillsMap[activeHobby.hobbyId] || 'beginner';

    setPlaystylesMap((prev) => {
      const next = { ...prev };
      selectedHobbies.forEach((h) => {
        next[h.hobbyId] = [...currentStyles];
      });
      return next;
    });

    setSkillsMap((prev) => {
      const next = { ...prev };
      selectedHobbies.forEach((h) => {
        next[h.hobbyId] = currentSkill;
      });
      return next;
    });

    setCopiedNotification(true);
    setTimeout(() => setCopiedNotification(false), 2400);
  };

  const handleToggleGoal = (goal: string) => {
    setSelectedGoals((prev) =>
      prev.includes(goal) ? prev.filter((g) => g !== goal) : [...prev, goal]
    );
  };

  const handleContinue = async () => {
    setError(null);

    // Validate that every selected hobby has at least one playstyle
    for (const h of selectedHobbies) {
      const styles = playstylesMap[h.hobbyId] || [];
      if (styles.length === 0) {
        setError(`Please select at least one participation style for ${h.hobbyName}.`);
        setActiveHobbyId(h.hobbyId);
        return;
      }
    }

    const skillsPayload = selectedHobbies.map((h) => ({
      hobbyId: h.hobbyId,
      skillLevel: skillsMap[h.hobbyId] || 'beginner',
    }));

    try {
      await onSave({
        skills: skillsPayload,
        playstyles: playstylesMap,
        motivations: selectedGoals.length > 0 ? selectedGoals : ['Meet new people', 'Stay active'],
      });
    } catch (err: any) {
      setError(err?.message ?? 'Failed to save preferences. Please try again.');
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.headerArea}>
          <Text style={styles.title} accessibilityRole="header">
            How do you like to participate?
          </Text>
          <Text style={styles.subtitle}>
            Help us find people and activities that fit your style.
          </Text>
        </View>

        <InlineErrorState error={error} onRetry={handleContinue} />

        {/* Horizontal Hobby Selector */}
        {selectedHobbies.length > 1 && (
          <View style={styles.hobbySelectorSection}>
            <Text style={styles.sectionHeading}>SELECT HOBBY TO CUSTOMIZE</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.hobbyTabsRow}
            >
              {selectedHobbies.map((hobby) => {
                const isActive = hobby.hobbyId === activeHobby?.hobbyId;
                const skill = skillsMap[hobby.hobbyId] || 'beginner';
                return (
                  <TouchableOpacity
                    key={hobby.hobbyId}
                    style={[styles.hobbyTabPill, isActive && styles.hobbyTabPillActive]}
                    onPress={() => setActiveHobbyId(hobby.hobbyId)}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.hobbyTabLabel, isActive && styles.hobbyTabLabelActive]}>
                      {hobby.hobbyName}
                    </Text>
                    <View style={[styles.hobbyTabBadge, isActive && styles.hobbyTabBadgeActive]}>
                      <Text style={[styles.hobbyTabBadgeText, isActive && styles.hobbyTabBadgeTextActive]}>
                        {skill}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* Active Hobby Card */}
        {activeHobby && (
          <View style={styles.cardContainer}>
            <View style={styles.cardHeaderRow}>
              <View>
                <Text style={styles.activeHobbyTitle}>{activeHobby.hobbyName}</Text>
                <Text style={styles.activeHobbySubtitle}>Select your experience & vibe</Text>
              </View>

              {selectedHobbies.length > 1 && (
                <TouchableOpacity
                  style={styles.applyAllBtn}
                  onPress={handleApplyToAll}
                  activeOpacity={0.7}
                >
                  <Ionicons name="copy-outline" size={13} color="#FFFFFF" />
                  <Text style={styles.applyAllText}>
                    {copiedNotification ? 'Applied to all!' : 'Apply to all'}
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Skill Level Selection */}
            <View style={styles.subSection}>
              <Text style={styles.subSectionLabel}>SKILL LEVEL</Text>
              <View style={styles.skillCardsList}>
                {SKILL_OPTIONS.map((opt) => {
                  const isSelected = activeSkill === opt.id;
                  return (
                    <TouchableOpacity
                      key={opt.id}
                      style={[styles.skillCard, isSelected && styles.skillCardActive]}
                      onPress={() => handleSelectSkill(activeHobby.hobbyId, opt.id)}
                      activeOpacity={0.7}
                    >
                      <View style={styles.skillRadioCol}>
                        <View style={[styles.radioCircle, isSelected && styles.radioCircleActive]}>
                          {isSelected ? <View style={styles.radioInnerDot} /> : null}
                        </View>
                      </View>

                      <View style={styles.skillTextCol}>
                        <Text style={[styles.skillTitle, isSelected && styles.skillTitleActive]}>
                          {opt.label}
                        </Text>
                        <Text style={styles.skillDesc}>{opt.description}</Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Participation Styles */}
            <View style={styles.subSection}>
              <View style={styles.labelWithHint}>
                <Text style={styles.subSectionLabel}>PARTICIPATION STYLE</Text>
                <Text style={styles.labelHint}>Select all that apply</Text>
              </View>

              <View style={styles.chipsWrap}>
                {PLAYSTYLE_OPTIONS.map((styleOpt) => {
                  const isSelected = activeStyles.includes(styleOpt.id);
                  return (
                    <TouchableOpacity
                      key={styleOpt.id}
                      style={[styles.styleChip, isSelected && styles.styleChipActive]}
                      onPress={() => handleTogglePlaystyle(activeHobby.hobbyId, styleOpt.id)}
                      activeOpacity={0.7}
                    >
                      <Ionicons
                        name={styleOpt.icon as any}
                        size={15}
                        color={isSelected ? '#000000' : '#CBD5E1'}
                      />
                      <Text
                        style={[
                          styles.styleChipLabel,
                          isSelected && styles.styleChipLabelActive,
                        ]}
                      >
                        {styleOpt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </View>
        )}

        {/* Goals Section */}
        <View style={styles.goalsContainer}>
          <Text style={styles.sectionHeading}>WHAT BRINGS YOU TO FORAY?</Text>
          <Text style={styles.goalsSubtitle}>
            We'll tailor your activity and community recommendations.
          </Text>

          <View style={styles.goalsWrap}>
            {GOAL_OPTIONS.map((goal) => {
              const isSelected = selectedGoals.includes(goal.id);
              return (
                <TouchableOpacity
                  key={goal.id}
                  style={[styles.goalPill, isSelected && styles.goalPillActive]}
                  onPress={() => handleToggleGoal(goal.id)}
                  activeOpacity={0.7}
                >
                  <Ionicons
                    name={goal.icon as any}
                    size={15}
                    color={isSelected ? '#000000' : '#94A3B8'}
                  />
                  <Text style={[styles.goalPillText, isSelected && styles.goalPillTextActive]}>
                    {goal.label}
                  </Text>
                  {isSelected && (
                    <Ionicons name="checkmark" size={14} color="#000000" style={{ marginLeft: 4 }} />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </ScrollView>

      {/* Shared Bottom Action Area */}
      <OnboardingBottomAction
        primaryTitle="Continue"
        onPrimaryPress={handleContinue}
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
  sectionHeading: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    color: '#CBD5E1',
    letterSpacing: 0.6,
    marginBottom: Spacing[2],
  },
  hobbySelectorSection: {
    marginBottom: Spacing[4],
  },
  hobbyTabsRow: {
    flexDirection: 'row',
    paddingVertical: 2,
    gap: 8,
  },
  hobbyTabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: Radii.full,
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#262933',
  },
  hobbyTabPillActive: {
    backgroundColor: '#1C202B',
    borderColor: '#FFFFFF',
  },
  hobbyTabLabel: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.sm,
    color: '#CBD5E1',
    marginRight: 6,
  },
  hobbyTabLabelActive: {
    fontFamily: FontFamily.bold,
    color: '#FFFFFF',
  },
  hobbyTabBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: Radii.sm,
    backgroundColor: '#1A1D27',
  },
  hobbyTabBadgeActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
  },
  hobbyTabBadgeText: {
    fontFamily: FontFamily.regular,
    fontSize: 10,
    color: '#64748B',
    textTransform: 'capitalize',
  },
  hobbyTabBadgeTextActive: {
    color: '#FFFFFF',
    fontFamily: FontFamily.semiBold,
  },
  cardContainer: {
    backgroundColor: '#12141C',
    borderRadius: Radii.lg,
    padding: Spacing[4],
    borderWidth: 1,
    borderColor: '#1E2330',
    marginBottom: Spacing[5],
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing[4],
    paddingBottom: Spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
  },
  activeHobbyTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.lg,
    color: '#FFFFFF',
  },
  activeHobbySubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: '#94A3B8',
    marginTop: 2,
  },
  applyAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: Radii.sm,
    backgroundColor: 'rgba(204, 255, 0, 0.1)',
    borderWidth: 1,
    borderColor: '#262933',
  },
  applyAllText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    color: '#FFFFFF',
    marginLeft: 5,
  },
  subSection: {
    marginBottom: Spacing[4],
  },
  subSectionLabel: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.xs,
    color: '#94A3B8',
    letterSpacing: 0.5,
    marginBottom: Spacing[2],
  },
  labelWithHint: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing[2],
  },
  labelHint: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#64748B',
  },
  skillCardsList: {
    gap: 8,
  },
  skillCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#161922',
    borderWidth: 1,
    borderColor: '#262933',
    borderRadius: Radii.md,
    padding: Spacing[3],
  },
  skillCardActive: {
    borderColor: '#FFFFFF',
    backgroundColor: '#1C202B',
  },
  skillRadioCol: {
    marginRight: Spacing[3],
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#475569',
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioCircleActive: {
    borderColor: '#FFFFFF',
  },
  radioInnerDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#FFFFFF',
  },
  skillTextCol: {
    flex: 1,
  },
  skillTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.sm,
    color: '#CBD5E1',
    marginBottom: 2,
  },
  skillTitleActive: {
    color: '#FFFFFF',
  },
  skillDesc: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: '#94A3B8',
    lineHeight: 16,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  styleChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: Radii.md,
    backgroundColor: '#161922',
    borderWidth: 1,
    borderColor: '#262933',
    gap: 6,
  },
  styleChipActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  styleChipLabel: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.xs,
    color: '#CBD5E1',
  },
  styleChipLabelActive: {
    fontFamily: FontFamily.bold,
    color: '#000000',
  },
  goalsContainer: {
    backgroundColor: '#12141C',
    borderRadius: Radii.lg,
    padding: Spacing[4],
    borderWidth: 1,
    borderColor: '#1E2330',
  },
  goalsSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: '#94A3B8',
    marginBottom: Spacing[3],
    marginTop: -2,
  },
  goalsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  goalPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: Radii.full,
    backgroundColor: '#161922',
    borderWidth: 1,
    borderColor: '#262933',
    gap: 6,
  },
  goalPillActive: {
    borderColor: '#FFFFFF',
    backgroundColor: '#FFFFFF',
  },
  goalPillText: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.xs,
    color: '#CBD5E1',
  },
  goalPillTextActive: {
    fontFamily: FontFamily.bold,
    color: '#000000',
  },
});

// SkillLevelStep (Step 3) — Compact selectable rows per hobby (~48dp height)

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { Colors, FontFamily, FontSize, Spacing } from '../../../theme';
import { PrimaryButton } from '../../../components/ui/PrimaryButton';
import { ErrorMessage } from '../../../components/ui/ErrorMessage';
import { SKILL_LEVEL_OPTIONS } from '../../../types/onboarding';
import type { SkillLevel } from '../../../types/database';

interface SkillLevelStepProps {
  selectedHobbies: { hobbyId: string; hobbyName: string; skillLevel: SkillLevel }[];
  onSave: (skillLevels: { hobbyId: string; skillLevel: SkillLevel }[]) => Promise<void>;
  isLoading: boolean;
}

export function SkillLevelStep({
  selectedHobbies,
  onSave,
  isLoading,
}: SkillLevelStepProps) {
  const [skills, setSkills] = useState<Record<string, SkillLevel>>(
    selectedHobbies.reduce((acc, h) => {
      acc[h.hobbyId] = h.skillLevel || 'beginner';
      return acc;
    }, {} as Record<string, SkillLevel>)
  );

  const [error, setError] = useState<string | null>(null);

  const handleSelectSkill = (hobbyId: string, level: SkillLevel) => {
    setSkills((prev) => ({
      ...prev,
      [hobbyId]: level,
    }));
  };

  const handleContinue = async () => {
    setError(null);
    const payload = Object.entries(skills).map(([hobbyId, skillLevel]) => ({
      hobbyId,
      skillLevel,
    }));

    try {
      await onSave(payload);
    } catch (err: any) {
      setError(err?.message ?? 'Failed to save skill levels. Please try again.');
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerContainer}>
          <Text style={styles.title}>Your skill level</Text>
          <Text style={styles.supportingText}>
            Be honest! This helps us find people who match your pace.
          </Text>
        </View>

        {error ? <ErrorMessage message={error} /> : null}

        {selectedHobbies.map((item) => {
          const currentLevel = skills[item.hobbyId] || 'beginner';

          return (
            <View key={item.hobbyId} style={styles.hobbyBlock}>
              <Text style={styles.hobbyHeading}>{item.hobbyName}</Text>

              <View style={styles.compactRowsList}>
                {SKILL_LEVEL_OPTIONS.map((option) => {
                  const isSelected = currentLevel === option.id;

                  return (
                    <TouchableOpacity
                      key={option.id}
                      style={[styles.compactRow, isSelected && styles.compactRowSelected]}
                      onPress={() => handleSelectSkill(item.hobbyId, option.id)}
                      activeOpacity={0.7}
                    >
                      <View style={[styles.radioCircle, isSelected && styles.radioCircleSelected]}>
                        {isSelected && <View style={styles.radioDot} />}
                      </View>
                      <Text style={[styles.optionLabel, isSelected && styles.optionLabelSelected]}>
                        {option.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          );
        })}
      </ScrollView>

      <View style={styles.bottomBar}>
        <PrimaryButton
          title="Continue"
          onPress={handleContinue}
          isLoading={isLoading}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.surface.base,
  },
  scrollContent: {
    paddingHorizontal: Spacing[6],
    paddingTop: Spacing[5],
    paddingBottom: 100, // 100dp bottom padding
  },
  headerContainer: {
    marginBottom: Spacing[5],
  },
  title: {
    fontFamily: FontFamily.extraBold,
    fontSize: FontSize.displaySm,
    color: Colors.neutral.white,
    marginBottom: Spacing[2],
  },
  supportingText: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.base,
    color: Colors.neutral.gray400,
    lineHeight: 22,
  },
  hobbyBlock: {
    marginBottom: Spacing[6],
  },
  hobbyHeading: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.base,
    color: Colors.neutral.white,
    marginBottom: Spacing[2],
  },
  compactRowsList: {
    backgroundColor: Colors.surface.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.neutral.gray200,
    overflow: 'hidden',
  },
  compactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48, // Compact 48dp height
    paddingHorizontal: Spacing[4],
    borderBottomWidth: 1,
    borderBottomColor: Colors.neutral.gray200,
  },
  compactRowSelected: {
    backgroundColor: Colors.brand.selection,
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: Colors.neutral.gray300,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing[3],
  },
  radioCircleSelected: {
    borderColor: Colors.brand.selectionBorder,
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.neutral.white,
  },
  optionLabel: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.base,
    color: Colors.neutral.gray700,
  },
  optionLabelSelected: {
    fontFamily: FontFamily.bold,
    color: Colors.neutral.white,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: Spacing[6],
    paddingTop: Spacing[3],
    paddingBottom: Spacing[6],
    backgroundColor: Colors.surface.card,
    borderTopWidth: 1,
    borderTopColor: Colors.neutral.gray200,
  },
});

// PlaystyleStep (Step 4) — Clear selection badges (e.g. 'Badminton · 2 selected') and explicit action button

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
import { PLAYSTYLE_OPTIONS } from '../../../types/onboarding';
import type { Playstyle } from '../../../types/database';

interface PlaystyleStepProps {
  selectedHobbies: { hobbyId: string; hobbyName: string }[];
  initialPlaystyles: Record<string, Playstyle[]>;
  onSave: (playstylesByHobby: Record<string, Playstyle[]>) => Promise<void>;
  isLoading: boolean;
}

export function PlaystyleStep({
  selectedHobbies,
  initialPlaystyles,
  onSave,
  isLoading,
}: PlaystyleStepProps) {
  const [stylesMap, setStylesMap] = useState<Record<string, Playstyle[]>>(() => {
    const initial: Record<string, Playstyle[]> = {};
    selectedHobbies.forEach((h) => {
      initial[h.hobbyId] = initialPlaystyles[h.hobbyId]?.length
        ? initialPlaystyles[h.hobbyId]
        : ['casual', 'social'];
    });
    return initial;
  });

  const [activeHobbyId, setActiveHobbyId] = useState<string>(
    selectedHobbies[0]?.hobbyId || ''
  );
  const [error, setError] = useState<string | null>(null);
  const [appliedNotice, setAppliedNotice] = useState(false);

  const togglePlaystyle = (hobbyId: string, style: Playstyle) => {
    setError(null);
    setStylesMap((prev) => {
      const current = prev[hobbyId] || [];
      const updated = current.includes(style)
        ? current.filter((s) => s !== style)
        : [...current, style];

      return {
        ...prev,
        [hobbyId]: updated,
      };
    });
  };

  const applyToAllHobbies = () => {
    const currentStyles = stylesMap[activeHobbyId] || [];
    if (currentStyles.length === 0) return;

    setStylesMap((prev) => {
      const next = { ...prev };
      selectedHobbies.forEach((h) => {
        next[h.hobbyId] = [...currentStyles];
      });
      return next;
    });

    setAppliedNotice(true);
    setTimeout(() => setAppliedNotice(false), 2500);
  };

  const handleContinue = async () => {
    setError(null);
    for (const hobby of selectedHobbies) {
      if (!stylesMap[hobby.hobbyId] || stylesMap[hobby.hobbyId].length === 0) {
        setError(`Please select at least one playstyle for ${hobby.hobbyName}.`);
        return;
      }
    }

    try {
      await onSave(stylesMap);
    } catch (err: any) {
      setError(err?.message ?? 'Failed to save playstyles. Please try again.');
    }
  };

  const activeHobby = selectedHobbies.find((h) => h.hobbyId === activeHobbyId) || selectedHobbies[0];
  const activeStyles = activeHobby ? stylesMap[activeHobby.hobbyId] || [] : [];

  // Descriptive text for the action button
  const activeStyleLabels = activeStyles
    .map((s) => PLAYSTYLE_OPTIONS.find((o) => o.id === s)?.label)
    .filter(Boolean)
    .join(' + ');

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerContainer}>
          <Text style={styles.title}>How do you like to play?</Text>
          <Text style={styles.supportingText}>
            Choose all that sound like you.
          </Text>
        </View>

        {error ? <ErrorMessage message={error} /> : null}

        {/* Hobby Selector Tabs if multiple hobbies */}
        {selectedHobbies.length > 1 ? (
          <View style={styles.hobbyTabsSection}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabsScroll}>
              {selectedHobbies.map((h) => {
                const isSelected = h.hobbyId === activeHobbyId;
                const count = stylesMap[h.hobbyId]?.length || 0;

                return (
                  <TouchableOpacity
                    key={h.hobbyId}
                    style={[styles.tabChip, isSelected && styles.tabChipActive]}
                    onPress={() => setActiveHobbyId(h.hobbyId)}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.tabChipText, isSelected && styles.tabChipTextActive]}>
                      {h.hobbyName}
                    </Text>
                    {count > 0 ? (
                      <Text style={[styles.tabChipSub, isSelected && styles.tabChipSubActive]}>
                        · {count} selected
                      </Text>
                    ) : null}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Explicit action button */}
            <TouchableOpacity
              style={[styles.applyActionButton, appliedNotice && styles.applyActionSuccess]}
              onPress={applyToAllHobbies}
              activeOpacity={0.8}
            >
              <Text style={[styles.applyActionTitle, appliedNotice && styles.applyActionTitleSuccess]}>
                {appliedNotice ? '✓ Applied to all hobbies!' : '⚡ Use these preferences for all hobbies'}
              </Text>
              {!appliedNotice && activeStyleLabels ? (
                <Text style={styles.applyActionSub}>
                  Applies {activeStyleLabels} to all {selectedHobbies.length} hobbies
                </Text>
              ) : null}
            </TouchableOpacity>
          </View>
        ) : null}

        <View style={styles.optionsList}>
          {PLAYSTYLE_OPTIONS.map((option) => {
            const isSelected = activeStyles.includes(option.id);

            return (
              <TouchableOpacity
                key={option.id}
                style={[styles.playstyleCard, isSelected && styles.playstyleCardSelected]}
                onPress={() => togglePlaystyle(activeHobby.hobbyId, option.id)}
                activeOpacity={0.7}
              >
                <View style={styles.cardHeader}>
                  <Text style={[styles.optionTitle, isSelected && styles.optionTitleSelected]}>
                    {option.label}
                  </Text>
                  <View style={[styles.checkbox, isSelected && styles.checkboxSelected]}>
                    {isSelected ? <Text style={styles.checkmark}>✓</Text> : null}
                  </View>
                </View>
                <Text style={styles.optionSubtitle}>{option.subtitle}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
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
  hobbyTabsSection: {
    marginBottom: Spacing[5],
  },
  tabsScroll: {
    gap: Spacing[2],
    paddingBottom: Spacing[3],
  },
  tabChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing[2],
    paddingHorizontal: Spacing[4],
    backgroundColor: Colors.surface.card,
    borderWidth: 1.5,
    borderColor: Colors.neutral.gray200,
    borderRadius: 20,
    gap: Spacing[1],
  },
  tabChipActive: {
    borderColor: Colors.brand.selectionBorder,
    backgroundColor: Colors.brand.selection,
  },
  tabChipText: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.sm,
    color: Colors.neutral.gray700,
  },
  tabChipTextActive: {
    fontFamily: FontFamily.bold,
    color: Colors.neutral.white,
  },
  tabChipSub: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.xs,
    color: Colors.neutral.gray500,
  },
  tabChipSubActive: {
    color: Colors.neutral.white,
    fontFamily: FontFamily.bold,
  },
  applyActionButton: {
    backgroundColor: Colors.surface.card,
    borderWidth: 1,
    borderColor: Colors.brand.primary,
    borderRadius: 14,
    paddingVertical: Spacing[3],
    paddingHorizontal: Spacing[4],
    alignItems: 'center',
    marginTop: Spacing[1],
  },
  applyActionSuccess: {
    backgroundColor: Colors.brand.selection,
    borderColor: Colors.brand.primary,
  },
  applyActionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.sm,
    color: Colors.neutral.white,
  },
  applyActionTitleSuccess: {
    color: Colors.neutral.white,
  },
  applyActionSub: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: Colors.neutral.gray400,
    marginTop: 2,
  },
  optionsList: {
    gap: Spacing[3],
  },
  playstyleCard: {
    backgroundColor: Colors.surface.card,
    borderWidth: 1,
    borderColor: Colors.neutral.gray200,
    borderRadius: 14,
    padding: Spacing[4],
  },
  playstyleCardSelected: {
    borderColor: Colors.brand.selectionBorder,
    backgroundColor: Colors.brand.selection,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  optionTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.base,
    color: Colors.neutral.white,
  },
  optionTitleSelected: {
    color: Colors.neutral.white,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: Colors.neutral.gray300,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxSelected: {
    borderColor: Colors.brand.selectionBorder,
    backgroundColor: Colors.brand.selection,
  },
  checkmark: {
    color: Colors.neutral.white,
    fontSize: 13,
    fontWeight: 'bold',
  },
  optionSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    color: Colors.neutral.gray400,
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

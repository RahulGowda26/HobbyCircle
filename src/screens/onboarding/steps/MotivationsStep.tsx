// MotivationsStep (Step 6) — "What brings you here?" with clean unboxed styling and 100dp bottom padding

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
import { MOTIVATION_OPTIONS } from '../../../types/onboarding';

interface MotivationsStepProps {
  initialMotivations: string[];
  onSave: (motivations: string[]) => Promise<void>;
  isLoading: boolean;
}

export function MotivationsStep({
  initialMotivations,
  onSave,
  isLoading,
}: MotivationsStepProps) {
  const [selected, setSelected] = useState<string[]>(
    initialMotivations.length > 0 ? initialMotivations : ['Find activity partners']
  );
  React.useEffect(() => setSelected(initialMotivations.length ? initialMotivations : ['Find activity partners']), [initialMotivations]);
  const [error, setError] = useState<string | null>(null);

  const toggleMotivation = (item: string) => {
    setError(null);
    setSelected((prev) =>
      prev.includes(item) ? prev.filter((m) => m !== item) : [...prev, item]
    );
  };

  const handleContinue = async () => {
    if (selected.length === 0) {
      setError('Please select at least one goal.');
      return;
    }

    try {
      await onSave(selected);
    } catch (err: any) {
      setError(err?.message ?? 'Failed to save motivations. Please try again.');
    }
  };

  const buttonTitle =
    selected.length > 0 ? `Continue · ${selected.length}` : 'Continue';

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerContainer}>
          <Text style={styles.title}>What brings you here?</Text>
          <Text style={styles.supportingText}>
            Choose what you'd like to get out of Foray.
          </Text>
        </View>

        {error ? <ErrorMessage message={error} /> : null}

        <View style={styles.optionsList}>
          {MOTIVATION_OPTIONS.map((item) => {
            const isSelected = selected.includes(item.id);

            return (
              <TouchableOpacity
                key={item.id}
                style={[styles.optionCard, isSelected && styles.optionCardSelected]}
                onPress={() => toggleMotivation(item.id)}
                activeOpacity={0.7}
              >
                <Text style={styles.icon}>{item.icon}</Text>
                <Text
                  style={[
                    styles.optionText,
                    isSelected && styles.optionTextSelected,
                  ]}
                >
                  {item.label}
                </Text>
                <View
                  style={[
                    styles.checkbox,
                    isSelected && styles.checkboxSelected,
                  ]}
                >
                  {isSelected ? <Text style={styles.checkmark}>✓</Text> : null}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      <View style={styles.bottomBar}>
        <PrimaryButton
          title={buttonTitle}
          onPress={handleContinue}
          isLoading={isLoading}
          disabled={selected.length === 0}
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
  optionsList: {
    gap: Spacing[3],
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface.card,
    borderWidth: 1,
    borderColor: Colors.neutral.gray200,
    borderRadius: 14,
    padding: Spacing[4],
  },
  optionCardSelected: {
    borderColor: Colors.brand.selectionBorder,
    backgroundColor: Colors.brand.selection,
  },
  icon: {
    fontSize: 22,
    marginRight: Spacing[3],
  },
  optionText: {
    flex: 1,
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.base,
    color: Colors.neutral.white,
  },
  optionTextSelected: {
    color: Colors.neutral.white,
    fontFamily: FontFamily.bold,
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

// HomeHostSomethingSection — Section 19: HOST SOMETHING
// Subtle end-of-feed creation prompt.
// Directly connects to the existing CreateActivityModal.

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, Spacing, BorderRadius } from '../../../theme';
import { HomeTheme } from '../theme/homeTheme';

interface HomeHostSomethingSectionProps {
  onPressCreate: () => void;
}

export const HomeHostSomethingSection = React.memo(
  function HomeHostSomethingSection({
    onPressCreate,
  }: HomeHostSomethingSectionProps) {
    return (
      <View style={styles.container}>
        <View style={styles.card}>
          <View style={styles.textCol}>
            <Text style={styles.promptQuestion}>
              Can't find what you're looking for?
            </Text>
            <Text style={styles.promptHeadline}>Host your own meetup.</Text>
          </View>

          <TouchableOpacity
            style={styles.createButton}
            onPress={onPressCreate}
            activeOpacity={0.82}
          >
            <Ionicons name="add" size={15} color="#FFFFFF" />
            <Text style={styles.createButtonText}>Create a Meetup</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }
);

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: Spacing[4],
    marginBottom: Spacing[6],
    marginTop: Spacing[1],
  },
  card: {
    backgroundColor: '#111923',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#303A49',
  },
  textCol: {
    flex: 1,
    marginRight: 10,
  },
  promptQuestion: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#94A3B8',
  },
  promptHeadline: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
    color: '#FFFFFF',
    marginTop: 2,
    letterSpacing: -0.2,
  },
  createButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    paddingHorizontal: 13,
    paddingVertical: 7.5,
    borderRadius: BorderRadius.full,
  },
  createButtonText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
    color: '#F5F7FA',
  },
});

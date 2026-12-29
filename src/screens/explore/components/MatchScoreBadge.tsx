// MatchScoreBadge — Displays match compatibility percentage in dark mode

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Colors, FontFamily, FontSize, Spacing, BorderRadius } from '../../../theme';

interface MatchScoreBadgeProps {
  score: number;
}

export function MatchScoreBadge({ score }: MatchScoreBadgeProps) {
  // Score color tiers
  const isHighMatch = score >= 80;
  const isMediumMatch = score >= 60;

  const bgStyle = isHighMatch
    ? styles.highBg
    : isMediumMatch
    ? styles.medBg
    : styles.lowBg;

  const textStyle = isHighMatch
    ? styles.highText
    : isMediumMatch
    ? styles.medText
    : styles.lowText;

  return (
    <View style={[styles.container, bgStyle]}>
      <Text style={[styles.text, textStyle]}>{score}% Match</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: BorderRadius.full,
    alignSelf: 'flex-start',
  },
  text: {
    fontFamily: FontFamily.bold,
    fontSize: 11.5,
  },
  highBg: {
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
  },
  highText: {
    color: '#F5F7FA',
  },
  medBg: {
    backgroundColor: '#FEF3C7',
  },
  medText: {
    color: '#D97706',
  },
  lowBg: {
    backgroundColor: Colors.neutral.gray100,
  },
  lowText: {
    color: Colors.neutral.gray600,
  },
});

// ForayTagline — Clean brand banner
// Features FORAY wordmark and "The Pursuit of Mastery" tagline

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { FontFamily, FontSize, Spacing, BorderRadius } from '../../theme';

interface ForayTaglineProps {
  slogan?: string;
}

export function ForayTagline({ slogan = 'The Pursuit of Mastery' }: ForayTaglineProps) {
  return (
    <View style={styles.container}>
      <View style={styles.logoRow}>
        <Text style={styles.logoForay}>FORAY</Text>
        <Text style={styles.logoDot}>.</Text>
      </View>
      <View style={styles.divider} />
      <Text style={styles.tagline} numberOfLines={1}>
        {slogan}
      </Text>
    </View>
  );
}

export const HobbyCircleTagline = ForayTagline;

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#11141A',
    borderRadius: BorderRadius.lg,
    paddingHorizontal: Spacing[4],
    paddingVertical: Spacing[3],
    marginHorizontal: Spacing[4],
    marginBottom: Spacing[4],
    borderWidth: 1,
    borderColor: '#232A34',
    gap: Spacing[3],
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  logoForay: {
    fontFamily: FontFamily.extraBold,
    fontSize: FontSize.md,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 1.5,
  },
  logoDot: {
    fontFamily: FontFamily.extraBold,
    fontSize: FontSize.md,
    fontWeight: '900',
    color: '#A6BB58',
  },
  divider: {
    width: 1,
    height: 18,
    backgroundColor: '#2D3542',
  },
  tagline: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: FontSize.xs,
    color: '#9EABB8',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
});

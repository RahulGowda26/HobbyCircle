// AuthErrorMessage — Minimal dark charcoal error banner for authentication screens

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily } from '../../theme';

interface AuthErrorMessageProps {
  message?: string | null;
}

export function AuthErrorMessage({ message }: AuthErrorMessageProps) {
  if (!message) return null;

  return (
    <View style={styles.container} accessibilityRole="alert">
      <Ionicons
        name="alert-circle-outline"
        size={18}
        color="#EF4444"
        style={styles.icon}
      />
      <Text style={styles.text}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#171214',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 16,
  },
  icon: {
    marginRight: 10,
  },
  text: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#FCA5A5',
    lineHeight: 18,
  },
});

// InlineErrorState — User-friendly network & server error container
// Provides clean, non-destructive error feedback with a dedicated Retry action.

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, FontSize, Spacing, Radii } from '../../theme';

interface InlineErrorStateProps {
  error: string | null;
  onRetry?: () => void | Promise<void>;
  isRetrying?: boolean;
  style?: any;
}

export function InlineErrorState({
  error,
  onRetry,
  isRetrying = false,
  style,
}: InlineErrorStateProps) {
  if (!error) return null;

  // Determine if this is a connection/network failure
  const isNetworkError =
    error.toLowerCase().includes('network') ||
    error.toLowerCase().includes('trouble connecting') ||
    error.toLowerCase().includes('unknownhost') ||
    error.toLowerCase().includes('failed to fetch') ||
    error.toLowerCase().includes('internet');

  const title = isNetworkError ? "You're having trouble connecting" : 'Something went wrong';
  const subtitle = isNetworkError
    ? 'Check your internet connection and try again.'
    : error;

  return (
    <View style={[styles.container, style]}>
      <View style={styles.iconCol}>
        <Ionicons
          name={isNetworkError ? 'cloud-offline-outline' : 'alert-circle-outline'}
          size={24}
          color="#EF4444"
        />
      </View>

      <View style={styles.textCol}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>

        {onRetry ? (
          <TouchableOpacity
            style={styles.retryButton}
            onPress={onRetry}
            disabled={isRetrying}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Retry request"
          >
            {isRetrying ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <View style={styles.retryRow}>
                <Ionicons name="refresh" size={14} color="#FFFFFF" />
                <Text style={styles.retryText}>Try Again</Text>
              </View>
            )}
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#1E1215',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
    borderRadius: Radii.md,
    padding: Spacing[4],
    marginBottom: Spacing[4],
  },
  iconCol: {
    marginRight: Spacing[3],
    marginTop: 2,
  },
  textCol: {
    flex: 1,
  },
  title: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.sm,
    color: '#FFFFFF',
    marginBottom: 3,
  },
  subtitle: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: '#CBD5E1',
    lineHeight: 18,
  },
  retryButton: {
    alignSelf: 'flex-start',
    marginTop: Spacing[3],
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: Radii.sm,
    backgroundColor: '#2A181C',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  retryRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  retryText: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.xs,
    color: '#FFFFFF',
    marginLeft: 6,
  },
});


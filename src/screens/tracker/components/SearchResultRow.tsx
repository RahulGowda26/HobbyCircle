// src/screens/tracker/components/SearchResultRow.tsx
// Screen 3: Search Result Row with icon box, title, tracking summary, category tag, and chevron

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily } from '../../../theme';

interface SearchResultRowProps {
  name: string;
  trackingSummary: string;
  category: string;
  icon: string;
  iconBgColor?: string;
  iconColor?: string;
  onPress: () => void;
}

export const SearchResultRow = React.memo(function SearchResultRow({
  name,
  trackingSummary,
  category,
  icon,
  iconBgColor = 'rgba(56, 189, 248, 0.15)',
  iconColor = '#38BDF8',
  onPress,
}: SearchResultRowProps) {
  return (
    <TouchableOpacity
      style={styles.container}
      activeOpacity={0.8}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Open ${name}`}
    >
      <View style={[styles.iconWrapper, { backgroundColor: iconBgColor }]}>
        <Ionicons name={icon as any} size={20} color={iconColor} />
      </View>
      <View style={styles.textCol}>
        <Text style={styles.title}>{name}</Text>
        <Text style={styles.subText}>{trackingSummary}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color="#64748B" />
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12141C',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    marginBottom: 10,
  },
  iconWrapper: {
    width: 42,
    height: 42,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  textCol: {
    flex: 1,
  },
  title: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: '#FFFFFF',
    marginBottom: 2,
  },
  subText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#94A3B8',
  },
});


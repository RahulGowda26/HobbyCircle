import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
  type TextStyle,
} from 'react-native';
import { Colors, FontFamily, FontSize, LineHeight, Spacing } from '../../theme';

export interface SectionHeaderProps {
  title: string;
  actionText?: string;
  onAction?: () => void;
  subtitle?: string;
  rightElement?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  titleStyle?: StyleProp<TextStyle>;
  actionStyle?: StyleProp<TextStyle>;
}

export function SectionHeader({
  title,
  actionText,
  onAction,
  subtitle,
  rightElement,
  style,
  titleStyle,
  actionStyle,
}: SectionHeaderProps) {
  return (
    <View style={[styles.container, style]}>
      <View style={styles.titleColumn}>
        <Text
          style={[styles.title, titleStyle]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
        >
          {title}
        </Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>

      {rightElement ? (
        rightElement
      ) : actionText && onAction ? (
        <TouchableOpacity
          onPress={onAction}
          activeOpacity={0.7}
          hitSlop={{ top: 8, bottom: 8, left: 12, right: 12 }}
          style={styles.actionButton}
          accessibilityRole="button"
        >
          <Text style={[styles.actionText, actionStyle]}>{actionText}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing[1.5],
    marginBottom: Spacing[3], // 12px
    backgroundColor: Colors.transparent,
  },
  titleColumn: {
    flex: 1,
    marginRight: Spacing[3],
  },
  title: {
    fontFamily: FontFamily.bold,
    fontSize: 20.5,
    lineHeight: 26,
    color: Colors.neutral.charcoal,
    letterSpacing: -0.2,
  },
  subtitle: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.metadata, // 12px
    lineHeight: LineHeight.metadata, // 16px
    color: Colors.neutral.gray500, // #6B7280
    marginTop: 2,
  },
  actionButton: {
    paddingVertical: 2,
  },
  actionText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    lineHeight: 20,
    color: Colors.neutral.white,
  },
});

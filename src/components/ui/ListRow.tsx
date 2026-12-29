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

export interface ListRowProps {
  title: string | React.ReactNode;
  subtitle?: string | React.ReactNode;
  leading?: React.ReactNode;
  trailing?: React.ReactNode;
  showDivider?: boolean;
  dividerInset?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  titleStyle?: StyleProp<TextStyle>;
  subtitleStyle?: StyleProp<TextStyle>;
}

export function ListRow({
  title,
  subtitle,
  leading,
  trailing,
  showDivider = false,
  dividerInset = true,
  onPress,
  style,
  titleStyle,
  subtitleStyle,
}: ListRowProps) {
  const isInteractive = !!onPress;

  const content = (
    <View style={[styles.container, style]}>
      {leading ? <View style={styles.leading}>{leading}</View> : null}

      <View style={styles.contentColumn}>
        {typeof title === 'string' ? (
          <Text style={[styles.title, titleStyle]} numberOfLines={1}>
            {title}
          </Text>
        ) : (
          title
        )}

        {subtitle ? (
          typeof subtitle === 'string' ? (
            <Text style={[styles.subtitle, subtitleStyle]} numberOfLines={2}>
              {subtitle}
            </Text>
          ) : (
            subtitle
          )
        ) : null}
      </View>

      {trailing ? <View style={styles.trailing}>{trailing}</View> : null}
    </View>
  );

  return (
    <View style={styles.wrapper}>
      {isInteractive ? (
        <TouchableOpacity
          onPress={onPress}
          activeOpacity={0.7}
          accessibilityRole="button"
        >
          {content}
        </TouchableOpacity>
      ) : (
        content
      )}

      {showDivider ? (
        <View
          style={[
            styles.divider,
            dividerInset && leading ? styles.dividerWithInset : null,
          ]}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: Colors.transparent,
  },
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing[3], // 12px
    paddingHorizontal: Spacing[4], // 16px
  },
  leading: {
    marginRight: Spacing[3], // 12px
    alignItems: 'center',
    justifyContent: 'center',
  },
  contentColumn: {
    flex: 1,
    justifyContent: 'center',
  },
  trailing: {
    marginLeft: Spacing[3],
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  title: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.card, // 16px
    lineHeight: LineHeight.card, // 22px
    color: Colors.neutral.charcoal, // #111827
  },
  subtitle: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.body, // 14px
    lineHeight: LineHeight.body, // 20px
    color: Colors.neutral.gray500, // #6B7280
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.neutral.gray200, // #E5E7EB
  },
  dividerWithInset: {
    marginLeft: 64, // Inset past standard avatar
  },
});

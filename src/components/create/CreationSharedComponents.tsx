import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlassSurface, useGlassTokens } from '../ui';
import { FontFamily, Spacing } from '../../theme';

export function CreationScreenHeader({
  title,
  subtitle,
  currentStep,
  totalSteps,
  onBack,
}: {
  title: string;
  subtitle: string;
  currentStep?: number;
  totalSteps?: number;
  onBack: () => void;
}) {
  const glass = useGlassTokens();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.header,
        {
          borderBottomColor: glass.divider,
          paddingTop: Math.max(insets.top, Spacing[3]),
        },
      ]}
    >
      <View style={styles.headerTopRow}>
        <TouchableOpacity
          style={[
            styles.backBtn,
            {
              backgroundColor: glass.surfaceBg.control,
              borderColor: glass.borderColor.control,
            },
          ]}
          onPress={onBack}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Ionicons name="chevron-back" size={22} color={glass.textPrimary} />
        </TouchableOpacity>

        {typeof currentStep === 'number' && typeof totalSteps === 'number' && totalSteps > 1 ? (
          <View style={styles.progressWrap}>
            <Text style={[styles.stepCounter, { color: '#E5C49A' }]}>
              {`Step ${currentStep} of ${totalSteps}`}
            </Text>
            <View style={styles.progressTrack}>
              {Array.from({ length: totalSteps }).map((_, idx) => {
                const isActive = idx + 1 <= currentStep;
                return (
                  <View
                    key={idx}
                    style={[
                      styles.progressSegment,
                      {
                        backgroundColor: isActive
                          ? '#E5C49A'
                          : glass.borderColor.secondary,
                      },
                    ]}
                  />
                );
              })}
            </View>
          </View>
        ) : (
          <View style={styles.headerSpacer} />
        )}
      </View>

      <Text style={[styles.headerTitle, { color: glass.textPrimary }]}>{title}</Text>
      <Text style={[styles.headerSubtitle, { color: glass.textSecondary }]}>{subtitle}</Text>
    </View>
  );
}

export function CreationSectionCard({
  title,
  badge,
  children,
}: {
  title: string;
  badge?: string;
  children: React.ReactNode;
}) {
  const glass = useGlassTokens();

  return (
    <GlassSurface level="primary" borderRadius={24} contentStyle={styles.sectionCard}>
      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: glass.textPrimary }]}>{title}</Text>
        {badge ? (
          <View
            style={[
              styles.sectionBadge,
              {
                backgroundColor: glass.pillTint,
                borderColor: glass.pillBorder,
              },
            ]}
          >
            <Text style={[styles.sectionBadgeText, { color: glass.textSecondary }]}>
              {badge}
            </Text>
          </View>
        ) : null}
      </View>
      {children}
    </GlassSurface>
  );
}

export function CreationFieldLabel({
  label,
  required = false,
  hint,
}: {
  label: string;
  required?: boolean;
  hint?: string;
}) {
  const glass = useGlassTokens();

  return (
    <View style={styles.fieldLabelRow}>
      <Text style={[styles.fieldLabel, { color: glass.textSecondary }]}>
        {label}
        {required ? ' *' : ''}
      </Text>
      {hint ? (
        <Text style={[styles.fieldHint, { color: glass.textMuted }]}>{hint}</Text>
      ) : null}
    </View>
  );
}

export function CreationChoicePill({
  label,
  selected,
  onPress,
  icon,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
}) {
  const glass = useGlassTokens();

  return (
    <TouchableOpacity
      style={[
        styles.choicePill,
        {
          backgroundColor: selected ? glass.controlActiveBg : glass.pillTint,
          borderColor: selected ? glass.controlActiveBg : glass.pillBorder,
        },
      ]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      {icon ? (
        <Ionicons
          name={icon}
          size={15}
          color={selected ? glass.controlActiveText : glass.textSecondary}
        />
      ) : null}
      <Text
        style={[
          styles.choicePillText,
          { color: selected ? glass.controlActiveText : glass.textSecondary },
        ]}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

export function CreationExpandableSection({
  title,
  subtitle,
  defaultExpanded = false,
  children,
}: {
  title: string;
  subtitle?: string;
  defaultExpanded?: boolean;
  children: React.ReactNode;
}) {
  const glass = useGlassTokens();
  const [expanded, setExpanded] = useState(defaultExpanded);

  return (
    <GlassSurface level="secondary" borderRadius={20} contentStyle={styles.expandableCard}>
      <TouchableOpacity
        style={styles.expandableHeader}
        onPress={() => setExpanded((prev) => !prev)}
        activeOpacity={0.78}
        accessibilityRole="button"
      >
        <View style={styles.expandableTitleWrap}>
          <Text style={[styles.expandableTitle, { color: glass.textPrimary }]}>{title}</Text>
          {subtitle ? (
            <Text style={[styles.expandableSubtitle, { color: glass.textMuted }]}>{subtitle}</Text>
          ) : null}
        </View>
        <Ionicons
          name={expanded ? 'chevron-up' : 'chevron-down'}
          size={18}
          color={glass.textSecondary}
        />
      </TouchableOpacity>
      {expanded ? <View style={styles.expandableBody}>{children}</View> : null}
    </GlassSurface>
  );
}

export function CreationReviewRow({
  label,
  value,
  onEdit,
}: {
  label: string;
  value: string;
  onEdit?: () => void;
}) {
  const glass = useGlassTokens();

  return (
    <View style={[styles.reviewRow, { borderBottomColor: glass.divider }]}>
      <View style={styles.reviewBody}>
        <Text style={[styles.reviewLabel, { color: glass.textMuted }]}>{label}</Text>
        <Text style={[styles.reviewValue, { color: glass.textPrimary }]}>{value}</Text>
      </View>
      {onEdit ? (
        <TouchableOpacity
          style={[
            styles.editBtn,
            {
              backgroundColor: glass.pillTint,
              borderColor: glass.pillBorder,
            },
          ]}
          onPress={onEdit}
          activeOpacity={0.78}
        >
          <Text style={[styles.editBtnText, { color: glass.textPrimary }]}>Edit</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

export function CreationBottomBar({
  insetsBottom,
  primaryLabel,
  onPrimaryPress,
  primaryDisabled = false,
  isSubmitting = false,
  secondaryLabel,
  onSecondaryPress,
}: {
  insetsBottom: number;
  primaryLabel: string;
  onPrimaryPress: () => void;
  primaryDisabled?: boolean;
  isSubmitting?: boolean;
  secondaryLabel?: string;
  onSecondaryPress?: () => void;
}) {
  const glass = useGlassTokens();

  return (
    <View
      style={[
        styles.bottomBar,
        {
          paddingBottom: Math.max(insetsBottom, 14),
          backgroundColor: glass.surfaceBg.primary,
          borderTopColor: glass.divider,
        },
      ]}
    >
      {secondaryLabel && onSecondaryPress ? (
        <TouchableOpacity
          style={[
            styles.secondaryBtn,
            {
              backgroundColor: glass.surfaceBg.control,
              borderColor: glass.borderColor.control,
            },
          ]}
          onPress={onSecondaryPress}
          disabled={isSubmitting}
          activeOpacity={0.8}
        >
          <Text style={[styles.secondaryBtnText, { color: glass.textPrimary }]}>
            {secondaryLabel}
          </Text>
        </TouchableOpacity>
      ) : null}

      <TouchableOpacity
        style={[
          styles.primaryBtn,
          {
            backgroundColor: primaryDisabled ? glass.surfaceBg.control : glass.controlActiveBg,
            borderColor: primaryDisabled ? glass.borderColor.control : glass.controlActiveBg,
          },
        ]}
        onPress={onPrimaryPress}
        disabled={primaryDisabled || isSubmitting}
        activeOpacity={0.84}
      >
        {isSubmitting ? (
          <ActivityIndicator size="small" color={glass.controlActiveText} />
        ) : (
          <Text
            style={[
              styles.primaryBtnText,
              { color: primaryDisabled ? glass.textMuted : glass.controlActiveText },
            ]}
          >
            {primaryLabel}
          </Text>
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: Spacing[5],
    paddingTop: Spacing[2],
    paddingBottom: Spacing[4],
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerSpacer: {
    width: 38,
  },
  progressWrap: {
    alignItems: 'flex-end',
    gap: 5,
  },
  stepCounter: {
    fontFamily: FontFamily.medium,
    fontSize: 11.5,
    letterSpacing: 0.2,
  },
  progressTrack: {
    flexDirection: 'row',
    gap: 6,
  },
  progressSegment: {
    width: 24,
    height: 3.5,
    borderRadius: 2,
  },
  headerTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 26,
    letterSpacing: -0.5,
    marginBottom: 4,
  },
  headerSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
  },
  sectionCard: {
    padding: 18,
    gap: 14,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 17,
    letterSpacing: -0.2,
  },
  sectionBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  sectionBadgeText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
  },
  fieldLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  fieldLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12.5,
    letterSpacing: 0.1,
  },
  fieldHint: {
    fontFamily: FontFamily.regular,
    fontSize: 11.5,
  },
  choicePill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 6,
  },
  choicePillText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
  },
  expandableCard: {
    padding: 16,
  },
  expandableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  expandableTitleWrap: {
    flex: 1,
    gap: 2,
  },
  expandableTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 15,
  },
  expandableSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
  },
  expandableBody: {
    marginTop: 14,
    gap: 12,
  },
  reviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  reviewBody: {
    flex: 1,
    gap: 3,
  },
  reviewLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 11.5,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  reviewValue: {
    fontFamily: FontFamily.medium,
    fontSize: 14.5,
    lineHeight: 20,
  },
  editBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  editBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing[5],
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  secondaryBtn: {
    height: 48,
    paddingHorizontal: 20,
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14.5,
  },
  primaryBtn: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
  },
});

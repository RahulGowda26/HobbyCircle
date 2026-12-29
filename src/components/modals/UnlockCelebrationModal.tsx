// UnlockCelebrationModal — Subtle, premium unlock notification
// Clean and elegant, following HobbyCircle design tokens without casino animations or confetti

import React from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontFamily, FontSize, Spacing, BorderRadius, Shadows } from '../../theme';

interface UnlockCelebrationProps {
  visible: boolean;
  onClose: () => void;
  onViewJourney?: () => void;
  badge?: {
    name: string;
    description: string;
    icon_name: string;
  } | null;
  benefit?: {
    title: string;
    venue_name: string;
    discount_percent: number;
  } | null;
}

export const UnlockCelebrationModal: React.FC<UnlockCelebrationProps> = ({
  visible,
  onClose,
  onViewJourney,
  badge,
  benefit,
}) => {
  if (!badge && !benefit) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.card} onPress={(e) => e.stopPropagation()}>
          {/* Header icon */}
          <View style={styles.iconContainer}>
            <Ionicons
              name={benefit ? 'sparkles' : ((badge?.icon_name as any) || 'ribbon-outline')}
              size={28}
              color="#F5F7FA"
            />
          </View>

          {/* Title & Tagline */}
          <Text style={styles.headerTag}>
            {benefit ? 'SOMETHING UNLOCKED' : 'NEW ACHIEVEMENT'}
          </Text>

          <Text style={styles.mainTitle}>
            {benefit ? benefit.title : badge?.name}
          </Text>

          <Text style={styles.description}>
            {benefit
              ? `Enjoy a special ${benefit.discount_percent}% turf discount at ${benefit.venue_name}.`
              : badge?.description}
          </Text>

          {/* Action Buttons */}
          <View style={styles.buttonRow}>
            {onViewJourney && (
              <TouchableOpacity
                style={styles.primaryButton}
                onPress={() => {
                  onClose();
                  onViewJourney();
                }}
                activeOpacity={0.85}
              >
                <Text style={styles.primaryButtonText}>
                  {benefit ? 'View Benefit' : 'View Journey'}
                </Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.secondaryButton}
              onPress={onClose}
              activeOpacity={0.7}
            >
              <Text style={styles.secondaryButtonText}>Dismiss</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(17, 24, 39, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing[6],
  },
  card: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: Colors.neutral.white,
    borderRadius: BorderRadius.xl,
    padding: Spacing[6],
    alignItems: 'center',
    ...Shadows.lg,
  },
  iconContainer: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing[4],
  },
  headerTag: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.xs,
    color: '#94A3B8',
    letterSpacing: 1,
    marginBottom: 4,
  },
  mainTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.h4,
    color: Colors.neutral.charcoal,
    textAlign: 'center',
    marginBottom: Spacing[1],
  },
  description: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    color: Colors.neutral.gray600,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: Spacing[5],
  },
  buttonRow: {
    width: '100%',
    gap: Spacing[2],
  },
  primaryButton: {
    width: '100%',
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    paddingVertical: Spacing[3],
    borderRadius: BorderRadius.md,
    alignItems: 'center',
  },
  primaryButtonText: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.md,
    color: '#F5F7FA',
  },
  secondaryButton: {
    width: '100%',
    paddingVertical: Spacing[2],
    alignItems: 'center',
  },
  secondaryButtonText: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.sm,
    color: Colors.neutral.gray500,
  },
});

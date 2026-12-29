// CreateOptionsModal — Bottom sheet action selector for "+ Create"
// Flow matching master specification:
// 1. Host an Activity ("Plan a session, set date & location, and invite hobbyists")
// 2. Create Community ("Start a club or circle around your favorite hobby")
// 3. Set a Habit or Challenge ("Track consistency, build streaks, or challenge a buddy")

import React from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Pressable,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontFamily, FontSize, Spacing, BorderRadius, Shadows } from '../../theme';

interface CreateOptionsModalProps {
  visible: boolean;
  onClose: () => void;
  onSelectCreateHangout: () => void;
  onSelectCreateCommunity?: () => void;
  onSelectSetHabit?: () => void;
  onSelectTrackHobby?: () => void;
}

export function CreateOptionsModal({
  visible,
  onClose,
  onSelectCreateHangout,
  onSelectCreateCommunity,
  onSelectSetHabit,
  onSelectTrackHobby,
}: CreateOptionsModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.sheetContainer} onPress={(e) => e.stopPropagation()}>
          {/* Top Handle Bar */}
          <View style={styles.handleBarContainer}>
            <View style={styles.handleBar} />
          </View>

          <Text style={styles.title}>What do you want to create?</Text>
          <Text style={styles.subtitle}>
            Connect, host, and grow your hobby circles
          </Text>

          {/* Option 1: Track or Log Hobby */}
          {onSelectTrackHobby && (
            <TouchableOpacity
              style={styles.optionCard}
              onPress={() => {
                onClose();
                setTimeout(() => {
                  onSelectTrackHobby();
                }, Platform.OS === 'android' ? 300 : 150);
              }}
              activeOpacity={0.85}
            >
              <View style={[styles.iconCircle, { backgroundColor: 'rgba(0, 230, 118, 0.15)' }]}>
                <Ionicons name="pulse" size={24} color="#00E676" />
              </View>
              <View style={styles.optionTextContainer}>
                <Text style={styles.optionTitle}>Track or Log Hobby</Text>
                <Text style={styles.optionDescription}>
                  Track a live session or quickly log completed practice, matches, workouts, and projects.
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={Colors.neutral.gray500} />
            </TouchableOpacity>
          )}

          {/* Option 2: Host an Activity */}
          <TouchableOpacity
            style={styles.optionCard}
            onPress={() => {
              onClose();
              setTimeout(() => {
                onSelectCreateHangout();
              }, 150);
            }}
            activeOpacity={0.85}
          >
            <View style={[styles.iconCircle, { backgroundColor: '#252A33' }]}>
              <Ionicons name="calendar" size={24} color="#F5F7FA" />
            </View>
            <View style={styles.optionTextContainer}>
              <Text style={styles.optionTitle}>Host an Activity</Text>
              <Text style={styles.optionDescription}>
                Plan a game, practice session, or hobby meetup in your area.
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={Colors.neutral.gray500} />
          </TouchableOpacity>

          {/* Option 3: Create Community */}
          {onSelectCreateCommunity && (
            <TouchableOpacity
              style={styles.optionCard}
              onPress={() => {
                onClose();
                setTimeout(() => {
                  onSelectCreateCommunity();
                }, 150);
              }}
              activeOpacity={0.85}
            >
              <View style={[styles.iconCircle, { backgroundColor: 'rgba(56, 189, 248, 0.15)' }]}>
                <Ionicons name="people" size={24} color="#38BDF8" />
              </View>
              <View style={styles.optionTextContainer}>
                <Text style={styles.optionTitle}>Create Community</Text>
                <Text style={styles.optionDescription}>
                  Start a club or circle around a hobby and bring people together.
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={Colors.neutral.gray500} />
            </TouchableOpacity>
          )}

          {/* Option 4: Set a Habit or Challenge */}
          {onSelectSetHabit && (
            <TouchableOpacity
              style={styles.optionCard}
              onPress={() => {
                onClose();
                setTimeout(() => {
                  onSelectSetHabit();
                }, 150);
              }}
              activeOpacity={0.85}
            >
              <View style={[styles.iconCircle, { backgroundColor: 'rgba(251, 146, 60, 0.15)' }]}>
                <Ionicons name="flame" size={24} color="#FB923C" />
              </View>
              <View style={styles.optionTextContainer}>
                <Text style={styles.optionTitle}>Set a Habit or Challenge</Text>
                <Text style={styles.optionDescription}>
                  Track daily consistency, build streaks, or challenge an accountability buddy.
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={Colors.neutral.gray500} />
            </TouchableOpacity>
          )}

          {/* Cancel Button */}
          <TouchableOpacity
            style={styles.cancelButton}
            onPress={onClose}
            activeOpacity={0.8}
          >
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    backgroundColor: '#12141C',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: '#1E2330',
    paddingHorizontal: Spacing[5],
    paddingTop: Spacing[2],
    paddingBottom: Spacing[8],
    ...Shadows.lg,
  },
  handleBarContainer: {
    alignItems: 'center',
    paddingVertical: Spacing[2.5],
  },
  handleBar: {
    width: 44,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#374151',
  },
  title: {
    fontFamily: FontFamily.bold,
    fontSize: 21,
    color: '#FFFFFF',
    textAlign: 'center',
    letterSpacing: -0.3,
    marginTop: 2,
    marginBottom: 4,
  },
  subtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 14,
    color: '#94A3B8',
    textAlign: 'center',
    marginBottom: Spacing[5],
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12141C',
    borderRadius: 20,
    padding: Spacing[3.5],
    marginBottom: Spacing[3],
    borderWidth: 1,
    borderColor: '#1E2330',
    ...Shadows.sm,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing[3.5],
  },
  optionTextContainer: {
    flex: 1,
  },
  optionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    color: '#FFFFFF',
    marginBottom: 2,
    letterSpacing: -0.2,
  },
  optionDescription: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#94A3B8',
    lineHeight: 17,
  },
  cancelButton: {
    height: 50,
    borderRadius: 25,
    backgroundColor: '#111923',
    borderWidth: 1,
    borderColor: '#303A49',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing[2],
  },
  cancelButtonText: {
    fontFamily: FontFamily.bold,
    fontSize: 15.5,
    color: '#F5F7FA',
  },
});

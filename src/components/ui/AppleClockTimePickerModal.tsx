// src/components/ui/AppleClockTimePickerModal.tsx
// FORAY — Native Apple-inspired Clock Time Picker
// Interactive clock-face / digital wheel with Hour (1-12), Minute (:00, :15, :30, :45 / custom), and AM/PM
// Supports quick presets, validation, and undecided/tentative mode

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily } from '../../theme';

interface AppleClockTimePickerModalProps {
  visible: boolean;
  title?: string;
  initialHours?: number; // 0-23
  initialMinutes?: number; // 0-59
  accentColor?: string;
  isDark?: boolean;
  onConfirm: (hours24: number, minutes: number, formatted: string) => void;
  onClose: () => void;
  allowUndecided?: boolean;
  onSelectUndecided?: () => void;
}

const HOURS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const MINUTES_PRESETS = [0, 15, 30, 45];

export function AppleClockTimePickerModal({
  visible,
  title = 'Select Time',
  initialHours = 9,
  initialMinutes = 0,
  accentColor = '#38BDF8',
  isDark = true,
  onConfirm,
  onClose,
  allowUndecided = false,
  onSelectUndecided,
}: AppleClockTimePickerModalProps) {
  const [selectedHour, setSelectedHour] = useState<number>(() => {
    const h = initialHours % 12;
    return h === 0 ? 12 : h;
  });
  const [selectedMinute, setSelectedMinute] = useState<number>(() => initialMinutes || 0);
  const [period, setPeriod] = useState<'AM' | 'PM'>(() => (initialHours >= 12 ? 'PM' : 'AM'));

  useEffect(() => {
    if (visible) {
      const h = initialHours % 12;
      setSelectedHour(h === 0 ? 12 : h);
      setSelectedMinute(initialMinutes || 0);
      setPeriod(initialHours >= 12 ? 'PM' : 'AM');
    }
  }, [visible, initialHours, initialMinutes]);

  const handleConfirm = () => {
    let h24 = selectedHour % 12;
    if (period === 'PM') h24 += 12;
    const formattedMinutes = selectedMinute.toString().padStart(2, '0');
    const formatted = `${selectedHour}:${formattedMinutes} ${period}`;
    onConfirm(h24, selectedMinute, formatted);
    onClose();
  };

  const formattedDisplay = `${selectedHour}:${selectedMinute.toString().padStart(2, '0')} ${period}`;

  if (!visible) return null;

  const content = (
    <View style={[styles.overlay, Platform.OS === 'android' && { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 99999, elevation: 99999 }]}>
      <View style={[styles.modalCard, { backgroundColor: isDark ? '#141824' : '#FFFFFF' }]}>
        {/* Header */}
        <View style={styles.headerRow}>
          <View>
            <Text style={[styles.title, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
              {title}
            </Text>
            <Text style={styles.subtitle}>Native clock-style precision</Text>
          </View>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Ionicons name="close" size={20} color="#94A3B8" />
          </TouchableOpacity>
        </View>

        {/* Time Display Header */}
        <View style={[styles.timeDisplayBox, { backgroundColor: isDark ? '#0C0F17' : '#F1F5F9' }]}>
          <Text style={[styles.timeDisplayText, { color: accentColor }]}>
            {formattedDisplay}
          </Text>
          <View style={styles.periodToggleRow}>
            <TouchableOpacity
              style={[
                styles.periodBtn,
                period === 'AM' && { backgroundColor: accentColor },
              ]}
              onPress={() => setPeriod('AM')}
            >
              <Text style={[styles.periodBtnText, period === 'AM' && { color: '#08090C', fontWeight: '700' }]}>
                AM
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.periodBtn,
                period === 'PM' && { backgroundColor: accentColor },
              ]}
              onPress={() => setPeriod('PM')}
            >
              <Text style={[styles.periodBtnText, period === 'PM' && { color: '#08090C', fontWeight: '700' }]}>
                PM
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Hour Selector (Circular Grid) */}
        <Text style={styles.sectionLabel}>Hour</Text>
        <View style={styles.hoursGrid}>
          {HOURS.map((h) => {
            const isSelected = selectedHour === h;
            return (
              <TouchableOpacity
                key={h}
                style={[
                  styles.hourCircle,
                  isSelected && { backgroundColor: accentColor, borderColor: accentColor },
                ]}
                onPress={() => setSelectedHour(h)}
              >
                <Text
                  style={[
                    styles.hourText,
                    { color: isDark ? '#E2E8F0' : '#1E293B' },
                    isSelected && { color: '#08090C', fontWeight: '700' },
                  ]}
                >
                  {h}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Minute Selector */}
        <View style={styles.minuteHeaderRow}>
          <Text style={styles.sectionLabel}>Minute</Text>
          <View style={styles.minuteStepperRow}>
            <TouchableOpacity
              style={styles.minuteStepBtn}
              onPress={() => setSelectedMinute((prev) => (prev <= 0 ? 59 : prev - 5))}
            >
              <Ionicons name="remove" size={16} color="#94A3B8" />
            </TouchableOpacity>
            <Text style={[styles.minuteValueText, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
              :{selectedMinute.toString().padStart(2, '0')}
            </Text>
            <TouchableOpacity
              style={styles.minuteStepBtn}
              onPress={() => setSelectedMinute((prev) => (prev >= 55 ? 0 : prev + 5))}
            >
              <Ionicons name="add" size={16} color="#94A3B8" />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.minutesPresetsRow}>
          {MINUTES_PRESETS.map((m) => {
            const isSelected = selectedMinute === m;
            return (
              <TouchableOpacity
                key={m}
                style={[
                  styles.minutePresetChip,
                  isSelected && { backgroundColor: accentColor, borderColor: accentColor },
                ]}
                onPress={() => setSelectedMinute(m)}
              >
                <Text
                  style={[
                    styles.minutePresetText,
                    { color: isDark ? '#94A3B8' : '#64748B' },
                    isSelected && { color: '#08090C', fontWeight: '700' },
                  ]}
                >
                  :{m.toString().padStart(2, '0')}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Undecided Schedule Option */}
        {allowUndecided && (
          <TouchableOpacity
            style={styles.undecidedRow}
            onPress={() => {
              if (onSelectUndecided) onSelectUndecided();
              onClose();
            }}
          >
            <Ionicons name="help-circle-outline" size={18} color="#F59E0B" style={{ marginRight: 8 }} />
            <View style={{ flex: 1 }}>
              <Text style={styles.undecidedTitle}>Undecided / Decide Later</Text>
              <Text style={styles.undecidedSub}>Coordinate exact time in chat with participants</Text>
            </View>
          </TouchableOpacity>
        )}

        {/* Confirm Button */}
        <TouchableOpacity
          style={[styles.confirmBtn, { backgroundColor: accentColor }]}
          onPress={handleConfirm}
          activeOpacity={0.85}
        >
          <Text style={styles.confirmBtnText}>Set Time</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  if (Platform.OS === 'android') {
    return content;
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      {content}
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#262F40',
    padding: 20,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  title: {
    fontSize: 17,
    fontFamily: FontFamily?.bold,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 2,
  },
  closeBtn: {
    padding: 4,
  },
  timeDisplayBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    marginBottom: 16,
  },
  timeDisplayText: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  periodToggleRow: {
    flexDirection: 'row',
    backgroundColor: '#1E293B',
    borderRadius: 10,
    padding: 3,
    gap: 4,
  },
  periodBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 7,
  },
  periodBtnText: {
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '600',
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94A3B8',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  hoursGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 16,
  },
  hourCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#0F131C',
    borderWidth: 1,
    borderColor: '#1E293B',
    justifyContent: 'center',
    alignItems: 'center',
  },
  hourText: {
    fontSize: 14,
    fontWeight: '600',
  },
  minuteHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  minuteStepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  minuteStepBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#1E293B',
    justifyContent: 'center',
    alignItems: 'center',
  },
  minuteValueText: {
    fontSize: 14,
    fontWeight: '700',
  },
  minutesPresetsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  minutePresetChip: {
    flex: 1,
    paddingVertical: 8,
    backgroundColor: '#0F131C',
    borderWidth: 1,
    borderColor: '#1E293B',
    borderRadius: 10,
    alignItems: 'center',
  },
  minutePresetText: {
    fontSize: 12,
    fontWeight: '600',
  },
  undecidedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
    borderRadius: 12,
    padding: 10,
    marginBottom: 16,
  },
  undecidedTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#F59E0B',
  },
  undecidedSub: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 1,
  },
  confirmBtn: {
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
  },
  confirmBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#08090C',
  },
});

// AvailabilityModal — Availability & Preferences matching Screen 5 of the reference
// Strict HobbyCircle Monochrome UI (#000000 background, #141414 / #1C1C1C cards)
// Real Supabase persistence for user_availability, discovery_radius_km, and motivations

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  Switch,
  ActivityIndicator,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AppDialog } from '../../components/ui';
import { ProfileService } from '../../services/profile.service';
import { SyncService } from '../../services/sync.service';
import type { UserAvailabilityRow, TimePeriod, Playstyle } from '../../types/database';

interface AvailabilityModalProps {
  visible: boolean;
  userId: string;
  currentAvailability: UserAvailabilityRow[];
  currentRadiusKm?: number;
  userCity?: string | null;
  onClose: () => void;
  onAvailabilityUpdated: () => void;
}

const DAYS = [
  { id: 1, label: 'Mon' },
  { id: 2, label: 'Tue' },
  { id: 3, label: 'Wed' },
  { id: 4, label: 'Thu' },
  { id: 5, label: 'Fri' },
  { id: 6, label: 'Sat' },
  { id: 0, label: 'Sun' },
];

const RADIUS_OPTIONS = [5, 10, 15, 25, 50];
const PLAYSTYLES = ['Casual', 'Competitive', 'Both'];
const LOOKING_FOR_OPTIONS = [
  'New Friends',
  'Regular Partners',
  'Groups',
  'Learning',
  'Teaching',
  'Tournaments',
];

export function AvailabilityModal({
  visible,
  userId,
  currentAvailability,
  currentRadiusKm = 10,
  userCity,
  onClose,
  onAvailabilityUpdated,
}: AvailabilityModalProps) {
  const [selectedDays, setSelectedDays] = useState<number[]>([1, 2, 3, 4, 5, 6, 0]);
  const [morningsEnabled, setMorningsEnabled] = useState(true);
  const [afternoonsEnabled, setAfternoonsEnabled] = useState(false);
  const [eveningsEnabled, setEveningsEnabled] = useState(true);
  const [customSlotName, setCustomSlotName] = useState('');
  const [showCustomSlotInput, setShowCustomSlotInput] = useState(false);
  const [customSlots, setCustomSlots] = useState<string[]>([]);

  const [radiusKm, setRadiusKm] = useState<number>(currentRadiusKm);
  const [selectedPlaystyle, setSelectedPlaystyle] = useState('Casual');
  const [selectedMotivations, setSelectedMotivations] = useState<string[]>([
    'New Friends',
    'Regular Partners',
  ]);

  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      if (currentAvailability && currentAvailability.length > 0) {
        const days = Array.from(new Set(currentAvailability.map((a) => a.day_of_week)));
        setSelectedDays(days.length > 0 ? days : [1, 2, 3, 4, 5, 6, 0]);

        const hasMorning = currentAvailability.some((a) => a.time_period === 'morning');
        const hasAfternoon = currentAvailability.some((a) => a.time_period === 'afternoon');
        const hasEvening = currentAvailability.some((a) => a.time_period === 'evening');
        setMorningsEnabled(hasMorning);
        setAfternoonsEnabled(hasAfternoon);
        setEveningsEnabled(hasEvening);
      } else {
        setSelectedDays([1, 2, 3, 4, 5, 6, 0]);
        setMorningsEnabled(true);
        setAfternoonsEnabled(false);
        setEveningsEnabled(true);
      }
      setRadiusKm(currentRadiusKm || 10);
      loadMotivations();
    }
  }, [visible, currentAvailability, currentRadiusKm]);

  const loadMotivations = async () => {
    try {
      const mats = await ProfileService.getUserMotivations(userId);
      if (mats && mats.length > 0) {
        setSelectedMotivations(mats.map((m) => m.motivation));
      }
    } catch {
      // ignore
    }
  };

  const toggleDay = (dayId: number) => {
    setSelectedDays((prev) => {
      if (prev.includes(dayId)) {
        if (prev.length === 1) return prev; // Keep at least one
        return prev.filter((d) => d !== dayId);
      } else {
        return [...prev, dayId];
      }
    });
  };

  const toggleMotivation = (item: string) => {
    setSelectedMotivations((prev) =>
      prev.includes(item) ? prev.filter((m) => m !== item) : [...prev, item]
    );
  };

  const addCustomSlot = () => {
    if (customSlotName.trim()) {
      setCustomSlots((prev) => [...prev, customSlotName.trim()]);
      setCustomSlotName('');
      setShowCustomSlotInput(false);
    }
  };

  const removeCustomSlot = (index: number) => {
    setCustomSlots((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSave = async () => {
    try {
      setIsSaving(true);

      // 1. Build availability slot list
      const slots: { day_of_week: number; time_period: TimePeriod }[] = [];
      const activePeriods: TimePeriod[] = [];
      if (morningsEnabled) activePeriods.push('morning');
      if (afternoonsEnabled) activePeriods.push('afternoon');
      if (eveningsEnabled) activePeriods.push('evening');

      // If user turned everything off, default to evening
      if (activePeriods.length === 0) activePeriods.push('evening');

      for (const day of selectedDays) {
        for (const p of activePeriods) {
          slots.push({ day_of_week: day, time_period: p });
        }
      }

      await ProfileService.syncUserAvailability(userId, slots);

      // 2. Save discovery radius
      if (radiusKm) {
        await ProfileService.updateDiscoveryRadius(userId, radiusKm);
      }

      // 3. Save motivations / looking for
      if (selectedMotivations.length > 0) {
        await ProfileService.syncUserMotivations(userId, selectedMotivations);
      }

      // 4. Save preferred playstyle in profile
      await ProfileService.upsertProfile(userId, {
        preferred_environment: selectedPlaystyle,
      });

      SyncService.emit('profile_updated');
      AppDialog.success('Availability Updated', 'Your weekly schedule and preferences have been saved.');
      onAvailabilityUpdated();
      onClose();
    } catch (err: any) {
      console.warn('[AvailabilityModal] handleSave error:', err);
      AppDialog.error('Save Failed', err?.message || 'Could not save availability.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        {/* Navigation Bar */}
        <View style={styles.navBar}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={onClose}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            accessibilityRole="button"
            accessibilityLabel="Back"
          >
            <Ionicons name="chevron-back" size={26} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.navTitle}>Availability</Text>
          <TouchableOpacity
            style={[styles.saveNavBtn, isSaving && { opacity: 0.5 }]}
            onPress={handleSave}
            disabled={isSaving}
          >
            {isSaving ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.saveNavText}>Save</Text>
            )}
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Header Title */}
          <View style={styles.headerBlock}>
            <Text style={styles.title}>Set your available time slots</Text>
            <Text style={styles.subtitle}>
              Let others know when you're free to play or hangout.
            </Text>
          </View>

          {/* Day of Week Selector */}
          <View style={styles.daySelectorRow}>
            {DAYS.map((d) => {
              const isSelected = selectedDays.includes(d.id);
              return (
                <TouchableOpacity
                  key={d.id}
                  style={[styles.dayPill, isSelected && styles.dayPillActive]}
                  onPress={() => toggleDay(d.id)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.dayPillText, isSelected && styles.dayPillTextActive]}>
                    {d.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Time Slot Cards */}
          <View style={styles.slotsCardGroup}>
            {/* Mornings */}
            <View style={styles.slotRow}>
              <View style={styles.slotInfo}>
                <Ionicons name="sunny-outline" size={20} color="#FFFFFF" style={{ marginRight: 10 }} />
                <View>
                  <Text style={styles.slotTitle}>Mornings</Text>
                  <Text style={styles.slotTimeRange}>6:00 AM - 9:00 AM</Text>
                </View>
              </View>
              <Switch
                value={morningsEnabled}
                onValueChange={setMorningsEnabled}
                trackColor={{ false: '#262626', true: '#FFFFFF' }}
                thumbColor={morningsEnabled ? '#08090C' : '#888888'}
              />
            </View>

            {/* Afternoons */}
            <View style={styles.slotRow}>
              <View style={styles.slotInfo}>
                <Ionicons name="partly-sunny-outline" size={20} color="#FFFFFF" style={{ marginRight: 10 }} />
                <View>
                  <Text style={styles.slotTitle}>Afternoons</Text>
                  <Text style={styles.slotTimeRange}>12:00 PM - 4:00 PM</Text>
                </View>
              </View>
              <Switch
                value={afternoonsEnabled}
                onValueChange={setAfternoonsEnabled}
                trackColor={{ false: '#262626', true: '#FFFFFF' }}
                thumbColor={afternoonsEnabled ? '#08090C' : '#888888'}
              />
            </View>

            {/* Evenings */}
            <View style={styles.slotRow}>
              <View style={styles.slotInfo}>
                <Ionicons name="moon-outline" size={20} color="#FFFFFF" style={{ marginRight: 10 }} />
                <View>
                  <Text style={styles.slotTitle}>Evenings</Text>
                  <Text style={styles.slotTimeRange}>6:00 PM - 11:00 PM</Text>
                </View>
              </View>
              <Switch
                value={eveningsEnabled}
                onValueChange={setEveningsEnabled}
                trackColor={{ false: '#262626', true: '#FFFFFF' }}
                thumbColor={eveningsEnabled ? '#08090C' : '#888888'}
              />
            </View>

            {/* Custom Slots Rendered */}
            {customSlots.map((cs, idx) => (
              <View key={idx} style={styles.slotRow}>
                <View style={styles.slotInfo}>
                  <Ionicons name="time-outline" size={20} color="#FFFFFF" style={{ marginRight: 10 }} />
                  <View>
                    <Text style={styles.slotTitle}>Custom Slot</Text>
                    <Text style={styles.slotTimeRange}>{cs}</Text>
                  </View>
                </View>
                <TouchableOpacity onPress={() => removeCustomSlot(idx)}>
                  <Ionicons name="trash-outline" size={18} color="#888888" />
                </TouchableOpacity>
              </View>
            ))}

            {/* Add Custom Slot Input / Button */}
            {showCustomSlotInput ? (
              <View style={styles.customSlotInputRow}>
                <TextInput
                  style={styles.customSlotInput}
                  value={customSlotName}
                  onChangeText={setCustomSlotName}
                  placeholder="e.g. Late Night (11 PM - 1 AM)"
                  placeholderTextColor="#666666"
                />
                <TouchableOpacity style={styles.addCustomBtn} onPress={addCustomSlot}>
                  <Text style={styles.addCustomBtnText}>Add</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity
                style={styles.customSlotTrigger}
                onPress={() => setShowCustomSlotInput(true)}
              >
                <Ionicons name="add" size={18} color="#FFFFFF" style={{ marginRight: 6 }} />
                <Text style={styles.customSlotTriggerText}>Add Custom Slot</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Location Preference */}
          <View style={styles.preferenceSection}>
            <Text style={styles.sectionHeading}>Location Preference</Text>

            <View style={styles.locationCard}>
              <View style={styles.locationHeaderRow}>
                <Ionicons name="navigate-outline" size={18} color="#888888" style={{ marginRight: 8 }} />
                <Text style={styles.locationSubheading}>Your location</Text>
              </View>
              <Text style={styles.locationValue}>
                {userCity || 'Bangalore, India'}
              </Text>

              <View style={styles.radiusHeaderRow}>
                <Text style={styles.radiusLabel}>Search radius</Text>
                <Text style={styles.radiusValue}>{radiusKm} km</Text>
              </View>

              <View style={styles.radiusOptionsRow}>
                {RADIUS_OPTIONS.map((r) => {
                  const isRadActive = radiusKm === r;
                  return (
                    <TouchableOpacity
                      key={r}
                      style={[styles.radiusPill, isRadActive && styles.radiusPillActive]}
                      onPress={() => setRadiusKm(r)}
                    >
                      <Text
                        style={[
                          styles.radiusPillText,
                          isRadActive && styles.radiusPillTextActive,
                        ]}
                      >
                        {r} km
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </View>

          {/* Preferred Playstyle */}
          <View style={styles.preferenceSection}>
            <Text style={styles.sectionHeading}>Preferred Playstyle</Text>
            <View style={styles.playstyleRow}>
              {PLAYSTYLES.map((ps) => {
                const isSelected = selectedPlaystyle.toLowerCase() === ps.toLowerCase();
                return (
                  <TouchableOpacity
                    key={ps}
                    style={[styles.playstylePill, isSelected && styles.playstylePillActive]}
                    onPress={() => setSelectedPlaystyle(ps)}
                  >
                    <Text
                      style={[
                        styles.playstylePillText,
                        isSelected && styles.playstylePillTextActive,
                      ]}
                    >
                      {ps}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Looking For */}
          <View style={styles.preferenceSection}>
            <Text style={styles.sectionHeading}>Looking for</Text>
            <View style={styles.chipsWrap}>
              {LOOKING_FOR_OPTIONS.map((opt) => {
                const isSelected = selectedMotivations.includes(opt);
                return (
                  <TouchableOpacity
                    key={opt}
                    style={[styles.lookingChip, isSelected && styles.lookingChipActive]}
                    onPress={() => toggleMotivation(opt)}
                  >
                    <Text
                      style={[
                        styles.lookingChipText,
                        isSelected && styles.lookingChipTextActive,
                      ]}
                    >
                      {opt}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Bottom Save Action */}
          <TouchableOpacity
            style={[styles.bottomSaveBtn, isSaving && { opacity: 0.5 }]}
            onPress={handleSave}
            disabled={isSaving}
            activeOpacity={0.85}
          >
            {isSaving ? (
              <ActivityIndicator size="small" color="#08090C" />
            ) : (
              <Text style={styles.bottomSaveBtnText}>Save Availability & Preferences</Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#08090C',
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#161922',
    backgroundColor: '#08090C',
  },
  backButton: {
    padding: 4,
  },
  navTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  saveNavBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  saveNavText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  scroll: {
    flex: 1,
    backgroundColor: '#08090C',
  },
  scrollContent: {
    paddingBottom: 40,
  },
  headerBlock: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 13,
    color: '#888888',
    marginTop: 4,
  },
  daySelectorRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginVertical: 14,
  },
  dayPill: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#262626',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayPillActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  dayPillText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#777777',
  },
  dayPillTextActive: {
    color: '#08090C',
  },
  slotsCardGroup: {
    backgroundColor: '#12141C',
    marginHorizontal: 20,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#161922',
    overflow: 'hidden',
  },
  slotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#1E2330',
  },
  slotInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  slotTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  slotTimeRange: {
    fontSize: 12,
    color: '#777777',
    marginTop: 2,
  },
  customSlotTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
  },
  customSlotTriggerText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  customSlotInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 8,
  },
  customSlotInput: {
    flex: 1,
    backgroundColor: '#12141C',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#303030',
    paddingHorizontal: 12,
    paddingVertical: 8,
    color: '#FFFFFF',
    fontSize: 13,
  },
  addCustomBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  addCustomBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#08090C',
  },
  preferenceSection: {
    marginTop: 24,
    paddingHorizontal: 20,
  },
  sectionHeading: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 10,
    letterSpacing: -0.2,
  },
  locationCard: {
    backgroundColor: '#12141C',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#161922',
    padding: 16,
  },
  locationHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  locationSubheading: {
    fontSize: 12,
    color: '#777777',
    fontWeight: '500',
  },
  locationValue: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 16,
  },
  radiusHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  radiusLabel: {
    fontSize: 13,
    color: '#AAAAAA',
    fontWeight: '500',
  },
  radiusValue: {
    fontSize: 13,
    color: '#FFFFFF',
    fontWeight: '700',
  },
  radiusOptionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  radiusPill: {
    flex: 1,
    paddingVertical: 8,
    backgroundColor: '#12141C',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#1E2330',
    alignItems: 'center',
  },
  radiusPillActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  radiusPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#777777',
  },
  radiusPillTextActive: {
    color: '#08090C',
  },
  playstyleRow: {
    flexDirection: 'row',
    gap: 10,
  },
  playstylePill: {
    flex: 1,
    paddingVertical: 12,
    backgroundColor: '#12141C',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#161922',
    alignItems: 'center',
  },
  playstylePillActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  playstylePillText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#777777',
  },
  playstylePillTextActive: {
    color: '#08090C',
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  lookingChip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#12141C',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#161922',
  },
  lookingChipActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  lookingChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#888888',
  },
  lookingChipTextActive: {
    color: '#08090C',
  },
  bottomSaveBtn: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 20,
    marginTop: 28,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomSaveBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#08090C',
  },
});

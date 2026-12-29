// src/screens/tracker/CreateCustomActivityScreen.tsx
// Screen 5: Approved Create Custom Activity Screen
// Features:
// 1. Header with back button, "Create Activity", mode pills ("From Template" vs "Custom Activity")
// 2. Icon selection button ("Change Icon")
// 3. Activity Name input field
// 4. Category chips selector (Sports, Fitness, Creative, Tech, Music, Other)
// 5. Description (Optional) textarea
// 6. "What do you want to track?" metric toggle switches:
//    - Time
//    - Distance
//    - Steps / Reps / Count
//    - Calories
//    - Weight / Sets
//    - Custom Metric creation modal trigger (+ Add Metric)
// 7. Full-width neon lime "Create Activity" CTA button

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Switch,
  Platform,
  StatusBar,
  Modal,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { FontFamily, FontSize } from '../../theme';
import { useAuth } from '../../hooks/useAuth';
import type { ActivityCategoryType, CustomMetricDefinition, MetricDataType } from '../../types/activity-tracker';
import { userActivityService } from '../../services/tracker/user-activity.service';

const CATEGORIES: { id: ActivityCategoryType; label: string }[] = [
  { id: 'sports', label: 'Sports' },
  { id: 'fitness', label: 'Fitness' },
  { id: 'creative', label: 'Creative' },
  { id: 'tech', label: 'Tech' },
  { id: 'music', label: 'Music' },
  { id: 'other', label: 'Other' },
];

const AVAILABLE_ICONS = [
  'walk-outline',
  'bicycle-outline',
  'barbell-outline',
  'football-outline',
  'tennisball-outline',
  'basketball-outline',
  'water-outline',
  'camera-outline',
  'brush-outline',
  'book-outline',
  'code-slash-outline',
  'game-controller-outline',
  'musical-notes-outline',
  'restaurant-outline',
  'trophy-outline',
  'flame-outline',
  'heart-outline',
  'compass-outline',
];

export function CreateCustomActivityScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const { user } = useAuth();
  const userId = user?.id || 'anonymous_user';

  // Form State
  const [activityName, setActivityName] = useState('');
  const [selectedIcon, setSelectedIcon] = useState('walk-outline');
  const [selectedCategory, setSelectedCategory] = useState<ActivityCategoryType>('fitness');
  const [description, setDescription] = useState('');

  // Built-in metric switches matching Reference Screen 5
  const [trackTime, setTrackTime] = useState(true);
  const [trackDistance, setTrackDistance] = useState(true);
  const [trackCount, setTrackCount] = useState(false);
  const [trackCalories, setTrackCalories] = useState(false);
  const [trackWeight, setTrackWeight] = useState(false);

  // Custom added metrics
  const [customMetrics, setCustomMetrics] = useState<Omit<CustomMetricDefinition, 'id' | 'activityId'>[]>([]);

  // Modals
  const [showIconPicker, setShowIconPicker] = useState(false);
  const [showAddMetricModal, setShowAddMetricModal] = useState(false);
  const [newMetricName, setNewMetricName] = useState('');
  const [newMetricUnit, setNewMetricUnit] = useState('');
  const [newMetricType, setNewMetricType] = useState<MetricDataType>('count');
  const [isCreating, setIsCreating] = useState(false);

  const handleAddCustomMetric = () => {
    if (!newMetricName.trim()) {
      Alert.alert('Metric Name Required', 'Please enter a name for your custom metric.');
      return;
    }

    const key = newMetricName.toLowerCase().replace(/[^a-z0-9]/g, '_');
    setCustomMetrics((prev) => [
      ...prev,
      {
        name: newMetricName.trim(),
        key,
        dataType: newMetricType,
        unit: newMetricUnit.trim(),
        isRequired: false,
        sortOrder: prev.length + 10,
      },
    ]);

    setNewMetricName('');
    setNewMetricUnit('');
    setShowAddMetricModal(false);
  };

  const handleCreateActivity = async () => {
    if (!activityName.trim()) {
      Alert.alert('Activity Name Required', 'Please provide a name for this custom activity.');
      return;
    }

    if (isCreating) return;
    setIsCreating(true);

    try {
      // Assemble selected metrics
      const assembledMetrics: Omit<CustomMetricDefinition, 'id' | 'activityId'>[] = [];
      let sort = 0;

      if (trackTime) {
        assembledMetrics.push({
          name: 'Time',
          key: 'duration_minutes',
          dataType: 'duration',
          unit: 'min',
          isRequired: true,
          sortOrder: sort++,
        });
      }
      if (trackDistance) {
        assembledMetrics.push({
          name: 'Distance',
          key: 'distance_km',
          dataType: 'distance',
          unit: 'km',
          isRequired: false,
          sortOrder: sort++,
        });
      }
      if (trackCount) {
        assembledMetrics.push({
          name: 'Count / Reps',
          key: 'reps_count',
          dataType: 'count',
          unit: 'reps',
          isRequired: false,
          sortOrder: sort++,
        });
      }
      if (trackCalories) {
        assembledMetrics.push({
          name: 'Calories',
          key: 'calories',
          dataType: 'integer',
          unit: 'kcal',
          isRequired: false,
          sortOrder: sort++,
        });
      }
      if (trackWeight) {
        assembledMetrics.push({
          name: 'Weight / Sets',
          key: 'weight_kg',
          dataType: 'weight',
          unit: 'kg',
          isRequired: false,
          sortOrder: sort++,
        });
      }

      assembledMetrics.push(...customMetrics);

      const created = await userActivityService.createCustomActivity(userId, {
        name: activityName.trim(),
        category: selectedCategory,
        icon: selectedIcon,
        description: description.trim(),
        metrics: assembledMetrics,
        supportsLiveTracking: trackDistance,
        supportsManualLogging: true,
      });

      // Navigate directly to its ActivityDetailScreen
      navigation.navigate('TrackedActivityDetailScreen', {
        activityId: created.id,
        activityName: created.name,
        userActivity: created,
      });
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Could not create activity.');
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top, 16) }]}>
      <StatusBar barStyle="light-content" backgroundColor="#08090C" />

      {/* ─── Top Header ─── */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          activeOpacity={0.8}
        >
          <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Create Activity</Text>
        <View style={{ width: 36 }} />
      </View>

      {/* ─── Segmented Mode Toggle ─── */}
      <View style={styles.modeToggleContainer}>
        <TouchableOpacity
          style={styles.modeToggleBtn}
          onPress={() => navigation.navigate('ActivityLibraryScreen')}
          activeOpacity={0.8}
        >
          <Text style={styles.modeToggleText}>From Template</Text>
        </TouchableOpacity>

        <View style={[styles.modeToggleBtn, styles.modeToggleBtnActive]}>
          <Text style={[styles.modeToggleText, styles.modeToggleTextActive]}>Custom Activity</Text>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 100 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* ─── Icon Selector Box ─── */}
        <View style={styles.iconSelectionWrapper}>
          <TouchableOpacity
            style={styles.iconLargeBox}
            onPress={() => setShowIconPicker(true)}
            activeOpacity={0.85}
          >
            <Ionicons name={selectedIcon as any} size={32} color="#A6BB58" />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setShowIconPicker(true)} activeOpacity={0.8}>
            <Text style={styles.changeIconLink}>Change Icon</Text>
          </TouchableOpacity>
        </View>

        {/* ─── Activity Name ─── */}
        <Text style={styles.fieldLabel}>Activity Name</Text>
        <View style={styles.inputContainer}>
          <TextInput
            style={styles.textInput}
            value={activityName}
            onChangeText={setActivityName}
            placeholder="e.g. Rock Climbing"
            placeholderTextColor="#64748B"
          />
        </View>

        {/* ─── Category Selection ─── */}
        <Text style={styles.fieldLabel}>Category</Text>
        <View style={styles.categoryRow}>
          {CATEGORIES.map((cat) => {
            const isSelected = selectedCategory === cat.id;
            return (
              <TouchableOpacity
                key={cat.id}
                style={[styles.categoryChip, isSelected && styles.categoryChipSelected]}
                onPress={() => setSelectedCategory(cat.id)}
                activeOpacity={0.8}
              >
                <Text style={[styles.categoryChipText, isSelected && styles.categoryChipTextSelected]}>
                  {cat.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* ─── Description (Optional) ─── */}
        <Text style={styles.fieldLabel}>Description (Optional)</Text>
        <View style={[styles.inputContainer, styles.textAreaContainer]}>
          <TextInput
            style={styles.textAreaInput}
            value={description}
            onChangeText={setDescription}
            placeholder="What do you want to track with this activity?"
            placeholderTextColor="#64748B"
            multiline
            numberOfLines={3}
          />
        </View>

        {/* ─── What Do You Want to Track? ─── */}
        <Text style={styles.trackSectionTitle}>What do you want to track?</Text>

        {/* Metric Switch: Time */}
        <View style={styles.metricSwitchRow}>
          <View style={styles.metricSwitchLeft}>
            <Ionicons name="time-outline" size={20} color="#94A3B8" style={{ marginRight: 10 }} />
            <Text style={styles.metricSwitchName}>Time</Text>
          </View>
          <Switch
            value={trackTime}
            onValueChange={setTrackTime}
            trackColor={{ false: '#252A36', true: '#A6BB58' }}
            thumbColor={trackTime ? '#08090C' : '#94A3B8'}
          />
        </View>

        {/* Metric Switch: Distance */}
        <View style={styles.metricSwitchRow}>
          <View style={styles.metricSwitchLeft}>
            <Ionicons name="navigate-outline" size={20} color="#94A3B8" style={{ marginRight: 10 }} />
            <Text style={styles.metricSwitchName}>Distance</Text>
          </View>
          <Switch
            value={trackDistance}
            onValueChange={setTrackDistance}
            trackColor={{ false: '#252A36', true: '#A6BB58' }}
            thumbColor={trackDistance ? '#08090C' : '#94A3B8'}
          />
        </View>

        {/* Metric Switch: Steps / Reps / Count */}
        <View style={styles.metricSwitchRow}>
          <View style={styles.metricSwitchLeft}>
            <Ionicons name="apps-outline" size={20} color="#94A3B8" style={{ marginRight: 10 }} />
            <Text style={styles.metricSwitchName}>Steps / Reps / Count</Text>
          </View>
          <Switch
            value={trackCount}
            onValueChange={setTrackCount}
            trackColor={{ false: '#252A36', true: '#A6BB58' }}
            thumbColor={trackCount ? '#08090C' : '#94A3B8'}
          />
        </View>

        {/* Metric Switch: Calories */}
        <View style={styles.metricSwitchRow}>
          <View style={styles.metricSwitchLeft}>
            <Ionicons name="flame-outline" size={20} color="#94A3B8" style={{ marginRight: 10 }} />
            <Text style={styles.metricSwitchName}>Calories</Text>
          </View>
          <Switch
            value={trackCalories}
            onValueChange={setTrackCalories}
            trackColor={{ false: '#252A36', true: '#A6BB58' }}
            thumbColor={trackCalories ? '#08090C' : '#94A3B8'}
          />
        </View>

        {/* Metric Switch: Weight / Sets */}
        <View style={styles.metricSwitchRow}>
          <View style={styles.metricSwitchLeft}>
            <Ionicons name="barbell-outline" size={20} color="#94A3B8" style={{ marginRight: 10 }} />
            <Text style={styles.metricSwitchName}>Weight / Sets</Text>
          </View>
          <Switch
            value={trackWeight}
            onValueChange={setTrackWeight}
            trackColor={{ false: '#252A36', true: '#A6BB58' }}
            thumbColor={trackWeight ? '#08090C' : '#94A3B8'}
          />
        </View>

        {/* Additional Custom Metrics list */}
        {customMetrics.map((cm, idx) => (
          <View key={idx} style={styles.metricSwitchRow}>
            <View style={styles.metricSwitchLeft}>
              <Ionicons name="sparkles-outline" size={20} color="#38BDF8" style={{ marginRight: 10 }} />
              <View>
                <Text style={styles.metricSwitchName}>{cm.name}</Text>
                <Text style={styles.metricSwitchSub}>
                  {cm.dataType} {cm.unit ? `· ${cm.unit}` : ''}
                </Text>
              </View>
            </View>
            <TouchableOpacity
              onPress={() => setCustomMetrics((prev) => prev.filter((_, i) => i !== idx))}
              style={{ padding: 4 }}
            >
              <Ionicons name="trash-outline" size={18} color="#EF4444" />
            </TouchableOpacity>
          </View>
        ))}

        {/* + Add Metric Action */}
        <TouchableOpacity
          style={styles.addMetricRow}
          onPress={() => setShowAddMetricModal(true)}
          activeOpacity={0.8}
        >
          <Ionicons name="add" size={20} color="#A6BB58" style={{ marginRight: 8 }} />
          <Text style={styles.addMetricLabel}>Add Metric</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* ─── Bottom Fixed Create Button ─── */}
      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <TouchableOpacity
          style={styles.createButton}
          onPress={handleCreateActivity}
          disabled={isCreating}
          activeOpacity={0.88}
        >
          <Text style={styles.createButtonText}>
            {isCreating ? 'Creating Activity...' : 'Create Activity'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* ─── Icon Picker Modal ─── */}
      <Modal visible={showIconPicker} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalTitle}>Choose an Icon</Text>
              <TouchableOpacity onPress={() => setShowIconPicker(false)}>
                <Ionicons name="close" size={24} color="#94A3B8" />
              </TouchableOpacity>
            </View>
            <View style={styles.iconsGrid}>
              {AVAILABLE_ICONS.map((iconName) => (
                <TouchableOpacity
                  key={iconName}
                  style={[
                    styles.iconOption,
                    selectedIcon === iconName && styles.iconOptionSelected,
                  ]}
                  onPress={() => {
                    setSelectedIcon(iconName);
                    setShowIconPicker(false);
                  }}
                >
                  <Ionicons
                    name={iconName as any}
                    size={26}
                    color={selectedIcon === iconName ? '#A6BB58' : '#FFFFFF'}
                  />
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
      </Modal>

      {/* ─── Add Custom Metric Modal ─── */}
      <Modal visible={showAddMetricModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.metricModalBox}>
            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalTitle}>Add Custom Metric</Text>
              <TouchableOpacity onPress={() => setShowAddMetricModal(false)}>
                <Ionicons name="close" size={24} color="#94A3B8" />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalFieldLabel}>Metric Name</Text>
            <View style={styles.modalInputWrapper}>
              <TextInput
                style={styles.modalInput}
                value={newMetricName}
                onChangeText={setNewMetricName}
                placeholder="e.g. Problems Solved, Pages Read"
                placeholderTextColor="#64748B"
              />
            </View>

            <Text style={styles.modalFieldLabel}>Data Type</Text>
            <View style={styles.dataTypePillsRow}>
              {(['count', 'integer', 'decimal', 'duration', 'text', 'rating', 'boolean'] as MetricDataType[]).map((type) => (
                <TouchableOpacity
                  key={type}
                  style={[styles.dataTypePill, newMetricType === type && styles.dataTypePillActive]}
                  onPress={() => setNewMetricType(type)}
                >
                  <Text style={[styles.dataTypePillText, newMetricType === type && styles.dataTypePillTextActive]}>
                    {type}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.modalFieldLabel}>Unit (Optional)</Text>
            <View style={styles.modalInputWrapper}>
              <TextInput
                style={styles.modalInput}
                value={newMetricUnit}
                onChangeText={setNewMetricUnit}
                placeholder="e.g. problems, pages, hrs, kg"
                placeholderTextColor="#64748B"
              />
            </View>

            <TouchableOpacity style={styles.confirmMetricBtn} onPress={handleAddCustomMetric} activeOpacity={0.88}>
              <Text style={styles.confirmMetricBtnText}>Add Metric</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#08090C',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backButton: {
    padding: 6,
  },
  headerTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: '#FFFFFF',
  },
  modeToggleContainer: {
    flexDirection: 'row',
    backgroundColor: '#12141C',
    borderRadius: 22,
    marginHorizontal: 16,
    padding: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    marginBottom: 16,
  },
  modeToggleBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeToggleBtnActive: {
    backgroundColor: '#A6BB58',
  },
  modeToggleText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#94A3B8',
  },
  modeToggleTextActive: {
    color: '#08090C',
    fontFamily: FontFamily.bold,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
  },
  iconSelectionWrapper: {
    alignItems: 'center',
    marginBottom: 20,
    marginTop: 8,
  },
  iconLargeBox: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: '#12141C',
    borderWidth: 1.5,
    borderColor: 'rgba(204, 255, 0, 0.35)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  changeIconLink: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#E2E8F0',
  },
  fieldLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13.5,
    color: '#CBD5E1',
    marginBottom: 8,
  },
  inputContainer: {
    backgroundColor: '#12141C',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 14,
    height: 48,
    justifyContent: 'center',
    marginBottom: 16,
  },
  textAreaContainer: {
    height: 90,
    paddingVertical: 10,
  },
  textInput: {
    color: '#FFFFFF',
    fontFamily: FontFamily.medium,
    fontSize: 14.5,
  },
  textAreaInput: {
    color: '#FFFFFF',
    fontFamily: FontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
    height: '100%',
    textAlignVertical: 'top',
  },
  categoryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 16,
  },
  categoryChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 18,
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    marginRight: 8,
    marginBottom: 8,
  },
  categoryChipSelected: {
    backgroundColor: '#A6BB58',
    borderColor: '#A6BB58',
  },
  categoryChipText: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    color: '#94A3B8',
  },
  categoryChipTextSelected: {
    color: '#08090C',
    fontFamily: FontFamily.bold,
  },
  trackSectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15.5,
    color: '#FFFFFF',
    marginTop: 10,
    marginBottom: 12,
  },
  metricSwitchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#12141C',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 8,
  },
  metricSwitchLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metricSwitchName: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: '#E2E8F0',
  },
  metricSwitchSub: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  addMetricRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    marginTop: 6,
  },
  addMetricLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: '#A6BB58',
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: '#08090C',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.06)',
  },
  createButton: {
    backgroundColor: '#A6BB58',
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
  },
  createButtonText: {
    fontFamily: FontFamily.bold,
    fontSize: 15.5,
    color: '#08090C',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalBox: {
    width: '100%',
    backgroundColor: '#12141C',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  modalHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 17,
    color: '#FFFFFF',
  },
  iconsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  iconOption: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: '#1A1E29',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  iconOptionSelected: {
    borderColor: '#A6BB58',
    backgroundColor: 'rgba(204, 255, 0, 0.12)',
  },
  metricModalBox: {
    width: '100%',
    backgroundColor: '#12141C',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  modalFieldLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#CBD5E1',
    marginBottom: 6,
    marginTop: 10,
  },
  modalInputWrapper: {
    backgroundColor: '#090B10',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1E2330',
    paddingHorizontal: 12,
    height: 44,
    justifyContent: 'center',
  },
  modalInput: {
    color: '#FFFFFF',
    fontFamily: FontFamily.medium,
    fontSize: 14,
  },
  dataTypePillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 4,
  },
  dataTypePill: {
    backgroundColor: '#1E2330',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    marginRight: 6,
    marginBottom: 6,
  },
  dataTypePillActive: {
    backgroundColor: '#A6BB58',
  },
  dataTypePillText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#94A3B8',
  },
  dataTypePillTextActive: {
    color: '#08090C',
    fontFamily: FontFamily.bold,
  },
  confirmMetricBtn: {
    backgroundColor: '#A6BB58',
    height: 46,
    borderRadius: 23,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 18,
  },
  confirmMetricBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 14.5,
    color: '#08090C',
  },
});


// src/screens/tracker/LogActivityScreen.tsx
// Screen 3: Approved Log Activity Session Screen
// Features:
// 1. Back button, "Log Running" (or activity title), and neon lime "Save" button
// 2. Date and Time selector pills
// 3. Activity-specific metric inputs (Distance, Time, Pace, Calories, Elevation)
// 4. "Add More (Optional)" section:
//    - Route attachment card with map preview
//    - Notes textarea with character count
//    - Photos attachment row with horizontal preview & '+' add button
//    - Tags chip row (e.g. Evening, Campus, Interval) with '+' chip

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  Platform,
  StatusBar,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import { FontFamily, FontSize } from '../../theme';
import { useAuth } from '../../hooks/useAuth';
import type { UserActivity, CustomMetricDefinition } from '../../types/activity-tracker';
import { hobbySessionService } from '../../services/tracker/hobby-session.service';
import { MetricInputField } from './components/MetricInputField';

export function LogActivityScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { user } = useAuth();
  const userId = user?.id || 'anonymous_user';

  const userActivity: UserActivity | undefined = route?.params?.userActivity;
  const activityName = userActivity?.name || route?.params?.activityName || 'Running';

  // State
  const [sessionDate, setSessionDate] = useState('30 Oct 2026');
  const [sessionTime, setSessionTime] = useState('10:42 PM');
  const [durationMinutes, setDurationMinutes] = useState('32');
  const [durationSeconds, setDurationSeconds] = useState('15');
  const [distanceKm, setDistanceKm] = useState('5.21');
  const [pace, setPace] = useState('6:11');
  const [calories, setCalories] = useState('420');
  const [elevationGain, setElevationGain] = useState('52');
  const [notes, setNotes] = useState('Felt great today!\nEvening run after college.');
  const [tags, setTags] = useState<string[]>(['Evening', 'Campus', 'Interval']);
  const [photos, setPhotos] = useState<string[]>([
    'https://images.unsplash.com/photo-1552674605-db6ffd4facb5?auto=format&fit=crop&w=400&q=80',
    'https://images.unsplash.com/photo-1476480862126-209bfaa8edc8?auto=format&fit=crop&w=400&q=80',
  ]);
  const [isSaving, setIsSaving] = useState(false);

  // Dynamic metrics state for custom activities
  const [customMetricValues, setCustomMetricValues] = useState<Record<string, any>>({});

  const handlePickPhoto = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 0.8,
      });
      if (!res.canceled && res.assets && res.assets.length > 0) {
        setPhotos((prev) => [...prev, res.assets[0].uri]);
      }
    } catch {
      // ignore
    }
  };

  const handleAddTag = () => {
    Alert.prompt
      ? Alert.prompt('Add Tag', 'Enter tag label:', (text) => {
          if (text && text.trim()) setTags((prev) => [...prev, text.trim()]);
        })
      : setTags((prev) => [...prev, `Session #${prev.length + 1}`]);
  };

  const handleSave = async () => {
    if (isSaving) return;
    setIsSaving(true);

    try {
      const totalSec = parseInt(durationMinutes, 10) * 60 + (parseInt(durationSeconds, 10) || 0);
      const distKm = parseFloat(distanceKm || '0');

      await hobbySessionService.logManualSession({
        userId,
        hobbyId: userActivity?.id,
        hobbyName: activityName,
        category: (userActivity?.category as any) || 'sports',
        trackingMode: userActivity?.configuration?.supportsLiveTracking ? 'gps' : 'timer',
        templateId: userActivity?.templateId || 'running',
        title: `${activityName} Session`,
        notes,
        startedAt: new Date(Date.now() - totalSec * 1000).toISOString(),
        endedAt: new Date().toISOString(),
        durationMinutes: Math.max(1, Math.round(totalSec / 60)),
        distanceKm: distKm,
        calories: parseInt(calories, 10) || 0,
        mediaUrls: photos,
        metricsPayload: {
          pace,
          elevation_m: elevationGain,
          tags,
          ...customMetricValues,
        },
      });

      navigation.goBack();
    } catch (e: any) {
      Alert.alert('Save Failed', e?.message || 'Could not save activity session.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top, 16) }]}>
      <StatusBar barStyle="light-content" backgroundColor="#050505" />

      {/* ─── Top Header Bar ─── */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          activeOpacity={0.8}
        >
          <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Log {activityName}</Text>

        <TouchableOpacity
          style={styles.saveButton}
          onPress={handleSave}
          disabled={isSaving}
          activeOpacity={0.88}
        >
          {isSaving ? (
            <ActivityIndicator size="small" color="#050505" />
          ) : (
            <Text style={styles.saveButtonText}>Save</Text>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* ─── Date & Time Selector Row ─── */}
        <View style={styles.dateTimeRow}>
          <TouchableOpacity style={styles.dateTimePill} activeOpacity={0.8}>
            <Ionicons name="calendar-outline" size={16} color="#94A3B8" style={styles.pillIcon} />
            <Text style={styles.dateTimeText}>{sessionDate}</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.dateTimePill} activeOpacity={0.8}>
            <Ionicons name="time-outline" size={16} color="#94A3B8" style={styles.pillIcon} />
            <Text style={styles.dateTimeText}>{sessionTime}</Text>
          </TouchableOpacity>
        </View>

        {/* ─── Activity Metric Fields ─── */}
        {/* Distance Field */}
        <View style={styles.metricRowCard}>
          <View style={styles.metricLeft}>
            <Ionicons name="walk-outline" size={22} color="#94A3B8" style={styles.metricIcon} />
            <Text style={styles.metricLabel}>Distance</Text>
          </View>
          <View style={styles.metricRight}>
            <TextInput
              style={styles.metricInput}
              value={distanceKm}
              onChangeText={setDistanceKm}
              keyboardType="decimal-pad"
            />
            <Text style={styles.metricUnit}>km</Text>
          </View>
        </View>

        {/* Time Field */}
        <View style={styles.metricRowCard}>
          <View style={styles.metricLeft}>
            <Ionicons name="time-outline" size={22} color="#38BDF8" style={styles.metricIcon} />
            <Text style={styles.metricLabel}>Time</Text>
          </View>
          <View style={styles.metricRight}>
            <TextInput
              style={[styles.metricInput, styles.metricInputSmall]}
              value={durationMinutes}
              onChangeText={setDurationMinutes}
              keyboardType="number-pad"
            />
            <Text style={styles.metricUnit}>min</Text>
            <TextInput
              style={[styles.metricInput, styles.metricInputSmall, { marginLeft: 8 }]}
              value={durationSeconds}
              onChangeText={setDurationSeconds}
              keyboardType="number-pad"
            />
            <Text style={styles.metricUnit}>sec</Text>
          </View>
        </View>

        {/* Pace Field */}
        <View style={styles.metricRowCard}>
          <View style={styles.metricLeft}>
            <Ionicons name="trending-up-outline" size={22} color="#38BDF8" style={styles.metricIcon} />
            <Text style={styles.metricLabel}>Pace</Text>
          </View>
          <View style={styles.metricRight}>
            <TextInput
              style={styles.metricInput}
              value={pace}
              onChangeText={setPace}
            />
            <Text style={styles.metricUnit}>/km</Text>
          </View>
        </View>

        {/* Calories Field */}
        <View style={styles.metricRowCard}>
          <View style={styles.metricLeft}>
            <Ionicons name="flame-outline" size={22} color="#F97316" style={styles.metricIcon} />
            <Text style={styles.metricLabel}>Calories</Text>
          </View>
          <View style={styles.metricRight}>
            <TextInput
              style={styles.metricInput}
              value={calories}
              onChangeText={setCalories}
              keyboardType="number-pad"
            />
            <Text style={styles.metricUnit}>kcal</Text>
          </View>
        </View>

        {/* Elevation Gain */}
        <View style={styles.metricRowCard}>
          <View style={styles.metricLeft}>
            <Ionicons name="triangle-outline" size={20} color="#10B981" style={styles.metricIcon} />
            <Text style={styles.metricLabel}>Elevation Gain</Text>
          </View>
          <View style={styles.metricRight}>
            <TextInput
              style={styles.metricInput}
              value={elevationGain}
              onChangeText={setElevationGain}
              keyboardType="number-pad"
            />
            <Text style={styles.metricUnit}>m</Text>
          </View>
        </View>

        {/* Dynamic Metric Fields if custom activity */}
        {userActivity?.metrics &&
          userActivity.metrics.length > 0 &&
          userActivity.metrics.map((metric) => (
            <MetricInputField
              key={metric.key}
              metric={metric}
              value={customMetricValues[metric.key]}
              onChangeValue={(val) =>
                setCustomMetricValues((prev) => ({ ...prev, [metric.key]: val }))
              }
            />
          ))}

        {/* ─── Add More (Optional) Section ─── */}
        <Text style={styles.addMoreSectionTitle}>Add More (Optional)</Text>

        {/* Route Card */}
        <View style={styles.optionalCard}>
          <View style={styles.routeHeaderRow}>
            <Ionicons name="location-outline" size={20} color="#38BDF8" style={{ marginRight: 8 }} />
            <View style={{ flex: 1 }}>
              <Text style={styles.optionalCardTitle}>Route</Text>
              <Text style={styles.optionalCardSub}>Attach route</Text>
            </View>
            <View style={styles.routeMiniThumbnail}>
              <Ionicons name="map" size={20} color="#38BDF8" />
            </View>
          </View>
        </View>

        {/* Notes Input Card */}
        <View style={styles.optionalCard}>
          <View style={styles.optionalHeaderRow}>
            <Ionicons name="document-text-outline" size={20} color="#F59E0B" style={{ marginRight: 8 }} />
            <Text style={styles.optionalCardTitle}>Notes</Text>
          </View>
          <TextInput
            style={styles.notesInput}
            value={notes}
            onChangeText={setNotes}
            multiline
            numberOfLines={3}
            placeholder="How did this session feel? Add thoughts or notes..."
            placeholderTextColor="#64748B"
            maxLength={500}
          />
          <Text style={styles.charCount}>{notes.length}/500</Text>
        </View>

        {/* Photos Attachment Row */}
        <View style={styles.optionalCard}>
          <View style={styles.optionalHeaderRow}>
            <Ionicons name="camera-outline" size={20} color="#38BDF8" style={{ marginRight: 8 }} />
            <Text style={styles.optionalCardTitle}>Photos</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.photosScroll}>
            {photos.map((uri, idx) => (
              <Image key={idx} source={{ uri }} style={styles.photoThumb} resizeMode="cover" />
            ))}
            <TouchableOpacity style={styles.addPhotoSquare} onPress={handlePickPhoto} activeOpacity={0.8}>
              <Ionicons name="add" size={22} color="#94A3B8" />
            </TouchableOpacity>
          </ScrollView>
        </View>

        {/* Tags Row */}
        <View style={styles.optionalCard}>
          <View style={styles.optionalHeaderRow}>
            <Ionicons name="pricetag-outline" size={20} color="#A78BFA" style={{ marginRight: 8 }} />
            <Text style={styles.optionalCardTitle}>Tags</Text>
          </View>
          <View style={styles.tagsContainer}>
            {tags.map((tag) => (
              <View key={tag} style={styles.tagPill}>
                <Text style={styles.tagText}>{tag}</Text>
              </View>
            ))}
            <TouchableOpacity style={styles.addTagPill} onPress={handleAddTag} activeOpacity={0.8}>
              <Ionicons name="add" size={16} color="#94A3B8" />
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#050505',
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
  saveButton: {
    backgroundColor: '#A6BB58',
    paddingHorizontal: 18,
    paddingVertical: 7,
    borderRadius: 16,
  },
  saveButtonText: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
    color: '#050505',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  dateTimeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  dateTimePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#12141C',
    borderRadius: 14,
    paddingVertical: 12,
    marginHorizontal: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  pillIcon: {
    marginRight: 6,
  },
  dateTimeText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#E2E8F0',
  },
  metricRowCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#12141C',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    marginBottom: 10,
  },
  metricLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metricIcon: {
    marginRight: 10,
  },
  metricLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: 15,
    color: '#FFFFFF',
  },
  metricRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metricInput: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: '#FFFFFF',
    minWidth: 50,
    textAlign: 'right',
    paddingVertical: 2,
    paddingHorizontal: 4,
  },
  metricInputSmall: {
    minWidth: 32,
  },
  metricUnit: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#94A3B8',
    marginLeft: 6,
  },
  addMoreSectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    color: '#FFFFFF',
    marginTop: 18,
    marginBottom: 12,
  },
  optionalCard: {
    backgroundColor: '#12141C',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    marginBottom: 12,
  },
  routeHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  optionalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  optionalCardTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 14.5,
    color: '#FFFFFF',
  },
  optionalCardSub: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 1,
  },
  routeMiniThumbnail: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.25)',
  },
  notesInput: {
    fontFamily: FontFamily.regular,
    fontSize: 14,
    color: '#E2E8F0',
    minHeight: 60,
    lineHeight: 20,
    textAlignVertical: 'top',
  },
  charCount: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#64748B',
    textAlign: 'right',
    marginTop: 6,
  },
  photosScroll: {
    marginTop: 6,
  },
  photoThumb: {
    width: 62,
    height: 62,
    borderRadius: 12,
    marginRight: 10,
  },
  addPhotoSquare: {
    width: 62,
    height: 62,
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#334155',
    backgroundColor: '#090B10',
    justifyContent: 'center',
    alignItems: 'center',
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 6,
  },
  tagPill: {
    backgroundColor: '#1E2330',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    marginRight: 8,
    marginBottom: 6,
  },
  tagText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#E2E8F0',
  },
  addTagPill: {
    backgroundColor: '#090B10',
    borderWidth: 1,
    borderColor: '#334155',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
  },
});

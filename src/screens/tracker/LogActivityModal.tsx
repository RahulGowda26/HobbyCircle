// src/screens/tracker/LogActivityModal.tsx
// Complete Log an Activity Flow (Approved Design Reference)
// Features:
// Step 1: "Choose an Activity" (Visual Reference: media_1793383094419_930a4506.jpg Screen 1 & 3)
//   - Header: Close button (✕), centered "Choose an Activity"
//   - Search bar with clear (✕) button and real-time filtering
//   - Category pills: Recent, Sports, Fitness, Outdoor, Creative, Learning, Tech, Lifestyle
//   - Prominent "+ Create Your Own Activity" banner with neon lime icon
//   - "Recent Activities": Photographic square cards (Running, Gym, Reading, Badminton)
//   - "Popular Activities": 2-column image cards with tracking summaries
//   - "Explore by Category": Square category tiles (Sports, Fitness, Outdoor, Creative, etc.)
//   - Search Results state: results count, search result rows, CTA banner, suggestions
// Step 2: "Log [Activity] Session" (Visual Reference: media_1793382260103_dd523037.jpg Screen 3)
//   - Back button (<) to return to Choose an Activity, Title "Log [Activity]" with switcher sheet, and neon-lime "Save" pill
//   - Date and Time selector pills ([📅 30 Oct 2026] [🕒 10:42 PM]) with interactive pickers
//   - Activity-specific metric cards (Distance, Time, Pace, Calories, Elevation, Sets, Reps, Weight, Match Type, Score, Pages, etc.)
//   - "Add More (Optional)" section: Route attachment card with map preview, Notes with character counter, Photos horizontal strip, Tags row
//   - Canonical persistence to hobbySessionService.logManualSession & Supabase

import React, { useState, useEffect, useMemo } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Image,
  Dimensions,
  Platform,
  StatusBar,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import { FontFamily, FontSize } from '../../theme';
import { GlassSurface } from '../../components/ui';
import type { HobbyTemplate, HobbySession, ManualSessionInput, TrackingMode } from '../../types/hobby-session';
import {
  BUILT_IN_TEMPLATES,
  getTemplateById,
  searchTemplates,
} from '../../services/tracker/hobby-templates';
import { hobbySessionService } from '../../services/tracker/hobby-session.service';
import { useAuth } from '../../hooks/useAuth';
import {
  ALL_ACTIVITY_LOGGERS,
  getActivityLogger,
  type ActivityLoggerDefinition,
} from '../../services/tracker/loggers';
import { DedicatedActivityInputFields } from './components/loggers/DedicatedActivityInputFields';

const { width } = Dimensions.get('window');

export interface LogActivityModalProps {
  visible: boolean;
  onClose: () => void;
  initialActivity?: any;
  onSessionLogged?: (session: HobbySession) => void;
  onShareSession?: (session: HobbySession) => void;
}

const CATEGORY_TABS = [
  { id: 'all', label: 'All' },
  { id: 'outdoor', label: 'Outdoor' },
  { id: 'fitness', label: 'Fitness' },
  { id: 'sports', label: 'Sports' },
  { id: 'creative', label: 'Creative' },
  { id: 'learning', label: 'Learning' },
  { id: 'lifestyle', label: 'Lifestyle' },
  { id: 'social', label: 'Social' },
  { id: 'tech', label: 'Tech' },
];

export const POPULAR_ACTIVITIES_CATALOG = ALL_ACTIVITY_LOGGERS.map((logger) => {
  let color = '#E5C49A';
  if (logger.category === 'sports') color = '#E9E4DC';
  if (logger.category === 'fitness') color = '#E5C49A';
  if (logger.category === 'outdoor') color = '#B87948';
  if (logger.category === 'creative') color = '#E5C49A';
  if (logger.category === 'learning') color = '#E9E4DC';
  if (logger.category === 'tech') color = '#9E9A93';
  if (logger.category === 'lifestyle' || logger.category === 'social') color = '#E5C49A';

  return {
    id: logger.id,
    name: logger.name,
    category: logger.category,
    icon: logger.icon,
    color,
    coverImage: logger.coverImage,
    tagline: logger.tagline,
    trackingSummary: logger.trackingSummary,
    recommendedMode: (logger.recommendedMode === 'gps' ? 'gps' : 'structured_metrics') as TrackingMode,
  };
});

export function LogActivityModal({
  visible,
  onClose,
  initialActivity,
  onSessionLogged,
  onShareSession,
}: LogActivityModalProps) {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const { user } = useAuth();
  const userId = user?.id || 'anonymous_user';

  // Navigation step: 'choose' | 'log'
  const [currentStep, setCurrentStep] = useState<'choose' | 'log'>(() =>
    initialActivity ? 'log' : 'choose'
  );

  // Active activity
  const [selectedActivity, setSelectedActivity] = useState<any>(() => {
    if (initialActivity) return initialActivity;
    return POPULAR_ACTIVITIES_CATALOG[0]; // Running default
  });

  // Search & Filter state for "Log Activity"
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryTab, setSelectedCategoryTab] = useState('all');

  // Modals for pickers inside Log Step
  const [isActivityPickerVisible, setIsActivityPickerVisible] = useState(false);
  const [isDatePickerVisible, setIsDatePickerVisible] = useState(false);
  const [isTimePickerVisible, setIsTimePickerVisible] = useState(false);
  const [isAddTagVisible, setIsAddTagVisible] = useState(false);
  const [customTagInput, setCustomTagInput] = useState('');

  // Date and Time state
  const [sessionDate, setSessionDate] = useState('30 Oct 2026');
  const [sessionTime, setSessionTime] = useState('10:42 PM');

  // Dedicated Activity Logger & state
  const activeLogger = useMemo(() => {
    return getActivityLogger(selectedActivity?.id || selectedActivity?.name || selectedActivity?.hobbyName);
  }, [selectedActivity]);

  const [dedicatedMetrics, setDedicatedMetrics] = useState<Record<string, any>>({
    ...getActivityLogger('running').defaultValues,
  });

  // Optional Section states
  const [isRouteAttached, setIsRouteAttached] = useState(true);
  const [notes, setNotes] = useState('Felt great today!\nEvening session completed.');
  const [photos, setPhotos] = useState<string[]>([
    'https://images.unsplash.com/photo-1552674605-db6ffd4facb5?auto=format&fit=crop&w=400&q=80',
    'https://images.unsplash.com/photo-1476480862126-209bfaa8edc8?auto=format&fit=crop&w=400&q=80',
  ]);
  const [tags, setTags] = useState<string[]>(['Evening', 'Campus', 'Interval']);

  // Saving state
  const [isSaving, setIsSaving] = useState(false);

  // Sync initialActivity and reset step when opened
  useEffect(() => {
    if (visible) {
      if (initialActivity) {
        setSelectedActivity(initialActivity);
        const logger = getActivityLogger(initialActivity?.id || initialActivity?.name || initialActivity?.hobbyName);
        setDedicatedMetrics({ ...logger.defaultValues });
        setCurrentStep('log');
      } else {
        setCurrentStep('choose');
      }
      setSearchQuery('');
      setSelectedCategoryTab('all');
    }
  }, [visible, initialActivity]);

  // Handle activity selection from "Log Activity" catalogue -> Always opens manual Step 2
  const handleSelectActivity = (activity: any) => {
    const fullActivity =
      POPULAR_ACTIVITIES_CATALOG.find((a) => a.id === activity.id) || {
        ...activity,
        color: activity.color || '#E5C49A',
        coverImage:
          activity.coverImage ||
          'https://images.unsplash.com/photo-1552674605-db6ffd4facb5?auto=format&fit=crop&w=800&q=80',
        trackingSummary: activity.trackingSummary || 'Track metrics and consistency',
      };
    setSelectedActivity(fullActivity);
    const logger = getActivityLogger(fullActivity.id || fullActivity.name);
    setDedicatedMetrics({ ...logger.defaultValues });
    setCurrentStep('log');
  };

  // Open custom activity screen
  const handleOpenCustomActivity = () => {
    onClose();
    if (navigation && navigation.navigate) {
      navigation.navigate('CreateCustomActivityScreen');
    }
  };

  const activityName = activeLogger.name;

  // Filtered activities matching category pill + search query
  const filteredActivities = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return POPULAR_ACTIVITIES_CATALOG.filter((item) => {
      const matchCat = selectedCategoryTab === 'all' || item.category === selectedCategoryTab;
      if (!q) return matchCat;
      const matchQuery =
        item.name.toLowerCase().includes(q) ||
        item.trackingSummary.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      return matchCat && matchQuery;
    });
  }, [searchQuery, selectedCategoryTab]);

  // Handle Photo Picker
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
    } catch (e) {
      console.warn('Image picker error:', e);
    }
  };

  const handleRemovePhoto = (index: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== index));
  };

  // Handle Tags
  const handleAddTagSubmit = () => {
    const trimmed = customTagInput.trim();
    if (trimmed && !tags.includes(trimmed)) {
      setTags((prev) => [...prev, trimmed]);
    }
    setCustomTagInput('');
    setIsAddTagVisible(false);
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags((prev) => prev.filter((t) => t !== tagToRemove));
  };

  // Handle Save
  const handleSave = async () => {
    if (isSaving) return;
    setIsSaving(true);

    try {
      const validation = activeLogger.validate(dedicatedMetrics);
      if (!validation.isValid) {
        Alert.alert('Incomplete Session', validation.error || 'Please fill in required fields');
        setIsSaving(false);
        return;
      }

      const durMins =
        dedicatedMetrics.durationMinutes ||
        dedicatedMetrics.sessionDurationMinutes ||
        (dedicatedMetrics.durationHours ? dedicatedMetrics.durationHours * 60 : 0) ||
        45;
      const totalSec = durMins * 60;
      const computed = activeLogger.calculateMetrics(dedicatedMetrics, totalSec);

      const templateId = activeLogger.id;
      const template = getTemplateById(templateId);

      const payload: Record<string, any> = {
        ...computed,
        tags,
        routeAttached: isRouteAttached,
      };

      const input: ManualSessionInput = {
        userId,
        hobbyId: selectedActivity?.id || null,
        hobbyName: activeLogger.name,
        category: (selectedActivity?.category as any) || activeLogger.category,
        trackingMode: activeLogger.recommendedMode === 'gps' ? 'gps' : 'structured_metrics',
        templateId: template.id,
        title: `${activeLogger.name} Session`,
        notes: notes.trim() || undefined,
        startedAt: new Date(Date.now() - totalSec * 1000).toISOString(),
        endedAt: new Date().toISOString(),
        durationMinutes: Math.max(1, Math.round(totalSec / 60)),
        distanceKm: computed.distance_km || undefined,
        calories: computed.calories || undefined,
        mediaUrls: photos.length > 0 ? photos : undefined,
        metricsPayload: payload,
        structuredData: {
          ...computed,
          dedicatedMetrics,
        } as any,
      };

      const savedSession = await hobbySessionService.logManualSession(input);

      if (onSessionLogged) {
        onSessionLogged(savedSession);
      }

      onClose();
    } catch (e: any) {
      Alert.alert('Save Failed', e?.message || 'Could not save session.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={() => {
        if (currentStep === 'log' && !initialActivity) {
          setCurrentStep('choose');
        } else {
          onClose();
        }
      }}
    >
      <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <StatusBar barStyle="light-content" backgroundColor="#000000" />

        {/* ═════════════════════════════════════════════════════════════ */}
        {/* STEP 1: LOG ACTIVITY (Matches Track Activity layout & tokens) */}
        {/* ═════════════════════════════════════════════════════════════ */}
        {currentStep === 'choose' && (
          <View style={{ flex: 1 }}>
            {/* Top Navigation Bar: Close (✕), Title ("Log Activity"), balanced spacer */}
            <View style={styles.chooseHeader}>
              <TouchableOpacity
                onPress={onClose}
                style={styles.closeBtn}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                accessibilityRole="button"
                accessibilityLabel="Close"
              >
                <Ionicons name="close" size={24} color="#E9E4DC" />
              </TouchableOpacity>

              <Text style={styles.chooseHeaderTitle}>Log Activity</Text>

              <View style={{ width: 38 }} />
            </View>

            <ScrollView
              style={styles.scroll}
              contentContainerStyle={styles.chooseScrollContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {/* Intro Section */}
              <View style={styles.headingWrap}>
                <Text style={styles.headingTitle}>What did you do?</Text>
                <Text style={styles.headingSubtitle}>Choose an activity to log your progress.</Text>
              </View>

              {/* Search Activities */}
              <View style={styles.searchWrap}>
                <GlassSurface level="control" borderRadius={14} contentStyle={styles.searchInner}>
                  <Ionicons name="search-outline" size={18} color="#94A3B8" />
                  <TextInput
                    style={styles.searchInput}
                    placeholder="Search activities..."
                    placeholderTextColor="#94A3B8"
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                    returnKeyType="search"
                    autoCorrect={false}
                  />
                  {searchQuery.length > 0 && (
                    <TouchableOpacity
                      onPress={() => setSearchQuery('')}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Ionicons name="close-circle" size={18} color="#94A3B8" />
                    </TouchableOpacity>
                  )}
                </GlassSurface>
              </View>

              {/* Category Filter Pills (Horizontal Scroll) */}
              <View style={styles.filterTabsWrap}>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.categoryScroll}
                >
                  {CATEGORY_TABS.map((cat) => {
                    const isActive = selectedCategoryTab === cat.id;
                    return isActive ? (
                      <TouchableOpacity
                        key={cat.id}
                        onPress={() => setSelectedCategoryTab(cat.id)}
                        style={styles.categoryPillActive}
                        accessibilityRole="tab"
                        accessibilityState={{ selected: true }}
                      >
                        <Text style={styles.categoryTextActive}>{cat.label}</Text>
                      </TouchableOpacity>
                    ) : (
                      <GlassSurface
                        key={cat.id}
                        level="control"
                        borderRadius={999}
                        onPress={() => setSelectedCategoryTab(cat.id)}
                        contentStyle={styles.categoryPillGlass}
                        accessibilityRole="tab"
                        accessibilityState={{ selected: false }}
                      >
                        <Text style={styles.categoryText}>{cat.label}</Text>
                      </GlassSurface>
                    );
                  })}
                </ScrollView>
              </View>

              {/* Activity Catalogue (Clean stacked rows matching Track Activity) */}
              <View style={styles.activitiesContainer}>
                {filteredActivities.length === 0 ? (
                  <View style={styles.emptyWrap}>
                    <Ionicons name="search-outline" size={28} color="#94A3B8" />
                    <Text style={styles.emptyTitle}>No activities found</Text>
                    <Text style={styles.emptySub}>Try searching with another keyword or category.</Text>
                  </View>
                ) : (
                  filteredActivities.map((item) => (
                    <TouchableOpacity
                      key={item.id}
                      style={styles.activityCard}
                      onPress={() => handleSelectActivity(item)}
                      activeOpacity={0.85}
                      accessibilityRole="button"
                      accessibilityLabel={`${item.name}, ${item.trackingSummary}`}
                    >
                      <View style={styles.activityIconBox}>
                        <Ionicons name={item.icon as any} size={22} color="#E9E4DC" />
                      </View>

                      <View style={styles.activityInfo}>
                        <Text style={styles.activityName}>{item.name}</Text>
                        <Text style={styles.capabilityLabel} numberOfLines={1}>
                          {item.trackingSummary}
                        </Text>
                      </View>

                      <View style={styles.selectionDot}>
                        <Ionicons name="chevron-forward" size={14} color="#94A3B8" />
                      </View>
                    </TouchableOpacity>
                  ))
                )}

                {/* Subtle Custom Activity Option */}
                <TouchableOpacity
                  style={styles.customActivityRow}
                  onPress={handleOpenCustomActivity}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityLabel="Create Custom Activity"
                >
                  <View style={styles.customActivityIconBox}>
                    <Ionicons name="add" size={20} color="#E5C49A" />
                  </View>
                  <View style={styles.activityInfo}>
                    <Text style={styles.activityName}>Create Custom Activity</Text>
                    <Text style={styles.capabilityLabel} numberOfLines={1}>
                      Define custom metrics and track any hobby
                    </Text>
                  </View>
                  <View style={styles.selectionDot}>
                    <Ionicons name="chevron-forward" size={14} color="#94A3B8" />
                  </View>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        )}

        {/* ═════════════════════════════════════════════════════════════ */}
        {/* STEP 2: LOG ACTIVITY SESSION SCREEN                           */}
        {/* ═════════════════════════════════════════════════════════════ */}
        {currentStep === 'log' && (
          <View style={{ flex: 1 }}>
            {/* ─── Top Header Bar ────────────────────────────────────── */}
            <View style={styles.header}>
              <TouchableOpacity
                style={styles.backButton}
                onPress={() => {
                  if (!initialActivity) {
                    setCurrentStep('choose');
                  } else {
                    onClose();
                  }
                }}
                activeOpacity={0.8}
                accessibilityLabel="Back"
              >
                <Ionicons name="chevron-back" size={24} color="#E9E4DC" />
              </TouchableOpacity>

              {/* Activity Title with Dropdown Switcher */}
              <TouchableOpacity
                style={styles.activityTitleRow}
                onPress={() => setIsActivityPickerVisible(true)}
                activeOpacity={0.85}
              >
                <Text style={styles.headerTitle}>Log {activityName}</Text>
                <Ionicons name="chevron-down" size={16} color="#E5C49A" style={{ marginLeft: 6 }} />
              </TouchableOpacity>

              {/* Champagne Editorial Save Button */}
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

            <KeyboardAvoidingView
              behavior={Platform.OS === 'ios' ? 'padding' : undefined}
              style={{ flex: 1 }}
            >
              <ScrollView
                style={styles.scroll}
                contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              >
                {/* ─── Date & Time Selector Row ──────────────────────────── */}
                <View style={styles.dateTimeRow}>
                  <TouchableOpacity
                    style={styles.dateTimePill}
                    onPress={() => setIsDatePickerVisible(true)}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="calendar-outline" size={16} color="#94A3B8" style={styles.pillIcon} />
                    <Text style={styles.dateTimeText}>{sessionDate}</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.dateTimePill}
                    onPress={() => setIsTimePickerVisible(true)}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="time-outline" size={16} color="#94A3B8" style={styles.pillIcon} />
                    <Text style={styles.dateTimeText}>{sessionTime}</Text>
                  </TouchableOpacity>
                </View>

                {/* ─── Dedicated Activity-Specific Input Fields ─────────── */}
                <DedicatedActivityInputFields
                  logger={activeLogger}
                  metrics={dedicatedMetrics}
                  onChangeMetrics={setDedicatedMetrics}
                />

                {/* ─── Add More (Optional) Section ───────────────────────── */}
                <Text style={styles.addMoreSectionTitle}>Add More (Optional)</Text>

                {/* Route Card (Only for GPS-supported activities like Running, Cycling, Walking, Hiking) */}
                {activeLogger.supportedModes?.includes('gps') && (
                  <TouchableOpacity
                    style={styles.optionalCard}
                    onPress={() => setIsRouteAttached((prev) => !prev)}
                    activeOpacity={0.85}
                  >
                    <View style={styles.routeHeaderRow}>
                      <View style={styles.optionalIconCircle}>
                        <Ionicons name="location" size={18} color="#38BDF8" />
                      </View>
                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <Text style={styles.optionalCardTitle}>Route</Text>
                        <Text style={styles.optionalCardSub}>
                          {isRouteAttached ? 'Route attached • 5.21 km' : 'Tap to attach route'}
                        </Text>
                      </View>
                      {/* Visual Route Preview Thumbnail */}
                      <View style={[styles.routeMiniThumbnail, !isRouteAttached && { opacity: 0.35 }]}>
                        <Ionicons name="map" size={18} color="#38BDF8" />
                        <View style={styles.routePathLine} />
                      </View>
                    </View>
                  </TouchableOpacity>
                )}

                {/* Notes Card with 120/500 character counter */}
                <View style={styles.optionalCard}>
                  <View style={styles.optionalHeaderRow}>
                    <View style={styles.optionalIconCircle}>
                      <Ionicons name="document-text" size={18} color="#F59E0B" />
                    </View>
                    <Text style={styles.optionalCardTitle}>Notes</Text>
                  </View>
                  <TextInput
                    style={styles.notesInput}
                    value={notes}
                    onChangeText={setNotes}
                    multiline
                    numberOfLines={3}
                    placeholder="Felt great today! Notes about this session."
                    placeholderTextColor="#64748B"
                    maxLength={500}
                  />
                  <Text style={styles.charCount}>{notes.length}/500</Text>
                </View>

                {/* Photos Attachment Row */}
                <View style={styles.optionalCard}>
                  <View style={styles.optionalHeaderRow}>
                    <View style={styles.optionalIconCircle}>
                      <Ionicons name="camera" size={18} color="#38BDF8" />
                    </View>
                    <Text style={styles.optionalCardTitle}>Photos</Text>
                  </View>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.photosScroll}>
                    {photos.map((uri, idx) => (
                      <View key={idx} style={styles.photoThumbWrap}>
                        <Image source={{ uri }} style={styles.photoThumb} resizeMode="cover" />
                        <TouchableOpacity
                          style={styles.removePhotoBadge}
                          onPress={() => handleRemovePhoto(idx)}
                          activeOpacity={0.8}
                        >
                          <Ionicons name="close" size={12} color="#FFFFFF" />
                        </TouchableOpacity>
                      </View>
                    ))}
                    <TouchableOpacity
                      style={styles.addPhotoSquare}
                      onPress={handlePickPhoto}
                      activeOpacity={0.8}
                      accessibilityLabel="Add Photo"
                    >
                      <Ionicons name="add" size={22} color="#94A3B8" />
                    </TouchableOpacity>
                  </ScrollView>
                </View>

                {/* Tags Row */}
                <View style={styles.optionalCard}>
                  <View style={styles.optionalHeaderRow}>
                    <View style={styles.optionalIconCircle}>
                      <Ionicons name="pricetag" size={18} color="#A78BFA" />
                    </View>
                    <Text style={styles.optionalCardTitle}>Tags</Text>
                  </View>
                  <View style={styles.tagsContainer}>
                    {tags.map((tag) => (
                      <TouchableOpacity
                        key={tag}
                        style={styles.tagPill}
                        onPress={() => handleRemoveTag(tag)}
                        activeOpacity={0.8}
                      >
                        <Text style={styles.tagText}>{tag}</Text>
                        <Ionicons name="close" size={12} color="#94A3B8" style={{ marginLeft: 4 }} />
                      </TouchableOpacity>
                    ))}
                    <TouchableOpacity
                      style={styles.addTagPill}
                      onPress={() => setIsAddTagVisible(true)}
                      activeOpacity={0.8}
                      accessibilityLabel="Add Tag"
                    >
                      <Ionicons name="add" size={16} color="#94A3B8" />
                    </TouchableOpacity>
                  </View>
                </View>
              </ScrollView>
            </KeyboardAvoidingView>

            {/* ─── Activity Switcher Sheet Modal ──────────────────────── */}
            <Modal
              visible={isActivityPickerVisible}
              transparent
              animationType="fade"
              onRequestClose={() => setIsActivityPickerVisible(false)}
            >
              <TouchableOpacity
                style={styles.modalBackdrop}
                activeOpacity={1}
                onPress={() => setIsActivityPickerVisible(false)}
              >
                <View style={styles.pickerSheet}>
                  <View style={styles.pickerHandle} />
                  <Text style={styles.pickerTitle}>Choose Activity to Log</Text>
                  <ScrollView style={{ maxHeight: 380 }}>
                    {POPULAR_ACTIVITIES_CATALOG.map((act) => {
                      const isSelected = (selectedActivity?.name || selectedActivity?.hobbyName) === act.name;
                      return (
                        <TouchableOpacity
                          key={act.id}
                          style={[styles.pickerItemRow, isSelected && styles.pickerItemRowSelected]}
                          onPress={() => {
                            setSelectedActivity(act);
                            setIsActivityPickerVisible(false);
                          }}
                          activeOpacity={0.8}
                        >
                          <View style={[styles.pickerIconWrap, { backgroundColor: `${act.color}22` }]}>
                            <Ionicons name={act.icon as any} size={20} color={act.color} />
                          </View>
                          <View style={{ flex: 1, marginLeft: 12 }}>
                            <Text style={[styles.pickerItemText, isSelected && { color: '#E5C49A' }]}>
                              {act.name}
                            </Text>
                            <Text style={styles.pickerItemSub}>{act.category}</Text>
                          </View>
                          {isSelected && <Ionicons name="checkmark-circle" size={20} color="#E5C49A" />}
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              </TouchableOpacity>
            </Modal>

            {/* ─── Date Picker Modal ──────────────────────────────────── */}
            <Modal
              visible={isDatePickerVisible}
              transparent
              animationType="fade"
              onRequestClose={() => setIsDatePickerVisible(false)}
            >
              <TouchableOpacity
                style={styles.modalBackdrop}
                activeOpacity={1}
                onPress={() => setIsDatePickerVisible(false)}
              >
                <View style={styles.pickerSheet}>
                  <View style={styles.pickerHandle} />
                  <Text style={styles.pickerTitle}>Select Session Date</Text>
                  {[
                    { label: 'Today', value: '30 Oct 2026' },
                    { label: 'Yesterday', value: '29 Oct 2026' },
                    { label: '2 days ago', value: '28 Oct 2026' },
                    { label: 'Last Weekend', value: '25 Oct 2026' },
                  ].map((item, idx) => (
                    <TouchableOpacity
                      key={idx}
                      style={[styles.pickerItemRow, sessionDate === item.value && styles.pickerItemRowSelected]}
                      onPress={() => {
                        setSessionDate(item.value);
                        setIsDatePickerVisible(false);
                      }}
                      activeOpacity={0.8}
                    >
                      <Text style={[styles.pickerItemText, sessionDate === item.value && { color: '#E5C49A' }]}>
                        {item.label} ({item.value})
                      </Text>
                      {sessionDate === item.value && <Ionicons name="checkmark-circle" size={20} color="#E5C49A" />}
                    </TouchableOpacity>
                  ))}
                </View>
              </TouchableOpacity>
            </Modal>

            {/* ─── Time Picker Modal ──────────────────────────────────── */}
            <Modal
              visible={isTimePickerVisible}
              transparent
              animationType="fade"
              onRequestClose={() => setIsTimePickerVisible(false)}
            >
              <TouchableOpacity
                style={styles.modalBackdrop}
                activeOpacity={1}
                onPress={() => setIsTimePickerVisible(false)}
              >
                <View style={styles.pickerSheet}>
                  <View style={styles.pickerHandle} />
                  <Text style={styles.pickerTitle}>Select Session Time</Text>
                  {[
                    '6:30 AM',
                    '7:45 AM',
                    '5:00 PM',
                    '6:30 PM',
                    '8:15 PM',
                    '10:42 PM',
                  ].map((timeVal, idx) => (
                    <TouchableOpacity
                      key={idx}
                      style={[styles.pickerItemRow, sessionTime === timeVal && styles.pickerItemRowSelected]}
                      onPress={() => {
                        setSessionTime(timeVal);
                        setIsTimePickerVisible(false);
                      }}
                      activeOpacity={0.8}
                    >
                      <Text style={[styles.pickerItemText, sessionTime === timeVal && { color: '#E5C49A' }]}>
                        {timeVal}
                      </Text>
                      {sessionTime === timeVal && <Ionicons name="checkmark-circle" size={20} color="#E5C49A" />}
                    </TouchableOpacity>
                  ))}
                </View>
              </TouchableOpacity>
            </Modal>

            {/* ─── Add Tag Modal ──────────────────────────────────────── */}
            <Modal
              visible={isAddTagVisible}
              transparent
              animationType="fade"
              onRequestClose={() => setIsAddTagVisible(false)}
            >
              <TouchableOpacity
                style={styles.modalBackdrop}
                activeOpacity={1}
                onPress={() => setIsAddTagVisible(false)}
              >
                <View style={styles.pickerSheet}>
                  <View style={styles.pickerHandle} />
                  <Text style={styles.pickerTitle}>Add New Tag</Text>
                  <TextInput
                    style={styles.addTagInput}
                    value={customTagInput}
                    onChangeText={setCustomTagInput}
                    placeholder="e.g. Morning, Sprint, Stadium"
                    placeholderTextColor="#64748B"
                    autoFocus
                  />
                  <TouchableOpacity
                    style={styles.addTagSubmitBtn}
                    onPress={handleAddTagSubmit}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.addTagSubmitText}>Add Tag</Text>
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            </Modal>
          </View>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },

  // ── Step 1: Log Activity Styles (Matches Track Activity) ──────────────
  chooseHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255, 255, 255, 0.12)',
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chooseHeaderTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: '#E9E4DC',
    letterSpacing: -0.3,
  },
  chooseScrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 40,
  },
  headingWrap: {
    marginBottom: 16,
  },
  headingTitle: {
    fontFamily: FontFamily.extraBold,
    fontSize: 24,
    color: '#E9E4DC',
    letterSpacing: -0.5,
    marginBottom: 4,
  },
  headingSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 14,
    color: '#94A3B8',
  },
  searchWrap: {
    marginBottom: 12,
  },
  searchInner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    height: 44,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 14,
    color: '#E9E4DC',
    paddingVertical: 0,
  },
  filterTabsWrap: {
    height: 38,
    marginBottom: 16,
  },
  categoryScroll: {
    gap: 8,
    alignItems: 'center',
  },
  categoryPillActive: {
    backgroundColor: '#E9E4DC',
    paddingHorizontal: 16,
    height: 34,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryTextActive: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    color: '#050505',
  },
  categoryPillGlass: {
    paddingHorizontal: 16,
    height: 34,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#94A3B8',
  },
  activitiesContainer: {
    gap: 10,
  },
  activityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#111216',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
  },
  activityIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  activityInfo: {
    flex: 1,
  },
  activityName: {
    fontFamily: FontFamily.bold,
    fontSize: 15.5,
    color: '#E9E4DC',
    marginBottom: 2,
  },
  capabilityLabel: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#94A3B8',
  },
  selectionDot: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  customActivityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#111216',
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(229, 196, 154, 0.25)',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
    marginTop: 6,
  },
  customActivityIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(229, 196, 154, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    gap: 8,
  },
  emptyTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: '#E9E4DC',
  },
  emptySub: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#94A3B8',
    textAlign: 'center',
  },

  // ── Step 2: Log Activity Session Styles ─────────────────────────────────
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255, 255, 255, 0.12)',
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#111216',
    alignItems: 'center',
    justifyContent: 'center',
  },
  activityTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: '#E9E4DC',
    letterSpacing: -0.3,
  },
  saveButton: {
    backgroundColor: '#E5C49A',
    paddingHorizontal: 18,
    paddingVertical: 7.5,
    borderRadius: 20,
    minWidth: 64,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveButtonText: {
    fontFamily: FontFamily.bold,
    fontSize: 13.5,
    color: '#050505',
    letterSpacing: -0.2,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 16,
  },
  dateTimeRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 10,
    marginBottom: 20,
  },
  dateTimePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#111216',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  pillIcon: {
    marginRight: 8,
  },
  dateTimeText: {
    fontFamily: FontFamily.medium,
    fontSize: 13.5,
    color: '#E9E4DC',
  },
  metricRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#111216',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 16,
    marginHorizontal: 16,
    marginBottom: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  metricLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metricIcon: {
    marginRight: 10,
  },
  metricLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 14.5,
    color: '#E9E4DC',
  },
  metricRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metricInput: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    color: '#E9E4DC',
    backgroundColor: '#191B20',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
    textAlign: 'center',
    minWidth: 64,
  },
  metricInputSmall: {
    minWidth: 44,
  },
  metricUnit: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#94A3B8',
    marginLeft: 6,
  },
  formatPillsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  formatPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: '#191B20',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  formatPillActive: {
    backgroundColor: '#E5C49A',
    borderColor: '#E5C49A',
  },
  formatPillText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#94A3B8',
  },
  formatPillTextActive: {
    color: '#050505',
    fontFamily: FontFamily.bold,
  },
  addMoreSectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: '#E9E4DC',
    marginHorizontal: 16,
    marginTop: 18,
    marginBottom: 12,
  },
  optionalCard: {
    backgroundColor: '#111216',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 16,
    marginHorizontal: 16,
    marginBottom: 10,
    padding: 16,
  },
  routeHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  optionalIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionalCardTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 14.5,
    color: '#E9E4DC',
  },
  optionalCardSub: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 2,
  },
  routeMiniThumbnail: {
    width: 54,
    height: 38,
    borderRadius: 8,
    backgroundColor: '#191B20',
    borderWidth: 1,
    borderColor: 'rgba(229, 196, 154, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  routePathLine: {
    position: 'absolute',
    width: 24,
    height: 2,
    backgroundColor: '#E5C49A',
    bottom: 8,
    borderRadius: 1,
  },
  optionalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  notesInput: {
    fontFamily: FontFamily.regular,
    fontSize: 13.5,
    color: '#E9E4DC',
    backgroundColor: '#191B20',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 12,
    padding: 12,
    minHeight: 72,
    textAlignVertical: 'top',
  },
  charCount: {
    alignSelf: 'flex-end',
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#9E9A93',
    marginTop: 6,
  },
  photosScroll: {
    flexDirection: 'row',
    marginTop: 4,
  },
  photoThumbWrap: {
    width: 64,
    height: 64,
    borderRadius: 12,
    overflow: 'hidden',
    marginRight: 10,
    position: 'relative',
  },
  photoThumb: {
    width: '100%',
    height: '100%',
  },
  removePhotoBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addPhotoSquare: {
    width: 64,
    height: 64,
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#191B20',
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  tagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#191B20',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  tagText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#E9E4DC',
  },
  addTagPill: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#475569',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // ── Modals / Sheets ────────────────────────────────────────────────────
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'flex-end',
  },
  pickerSheet: {
    backgroundColor: '#111216',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '65%',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  pickerHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#334155',
    alignSelf: 'center',
    marginBottom: 16,
  },
  pickerTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 17,
    color: '#E9E4DC',
    marginBottom: 16,
  },
  pickerItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginBottom: 4,
  },
  pickerItemRowSelected: {
    backgroundColor: 'rgba(229, 196, 154, 0.10)',
  },
  pickerIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerItemText: {
    fontFamily: FontFamily.bold,
    fontSize: 14.5,
    color: '#E9E4DC',
  },
  pickerItemSub: {
    fontFamily: FontFamily.regular,
    fontSize: 11.5,
    color: '#94A3B8',
    marginTop: 1,
  },
  addTagInput: {
    fontFamily: FontFamily.regular,
    fontSize: 14,
    color: '#E9E4DC',
    backgroundColor: '#191B20',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  addTagSubmitBtn: {
    backgroundColor: '#E5C49A',
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
  },
  addTagSubmitText: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
    color: '#050505',
  },
});

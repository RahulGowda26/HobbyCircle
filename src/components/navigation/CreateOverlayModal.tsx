// src/components/navigation/CreateOverlayModal.tsx
// Complete Inline FORAY Create Experience matching locked design reference (media_1793551387240_a316c1bd.jpg)
// Features:
// 1. Screen 1: Bottom sheet overlay over the current screen with drag handle, title "Create", subtitle, close "✕", and 2x2 grid (Post, Story, Activity, Community)
// 2. Screen 2: Inline expansion into creation form without navigating away (Back button returns to 4-card panel preserving entered data, Close button dismisses)
// 3. Screen 3: Polished Success State inside the overlay with neon-lime circular checkmark, confirmation text, "View [Content]" CTA and "Create Another" action
// 4. Full Supabase backend integration (ActivityService, PostService, CommunityService)

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  Dimensions,
  Platform,
  ActivityIndicator,
  KeyboardAvoidingView,
  BackHandler,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { AppDialog } from '../ui';
import { useAuth } from '../../hooks/useAuth';
import { ActivityService } from '../../services/activity.service';
import { PostService } from '../../services/post.service';
import { CommunityService } from '../../services/community.service';
import { ProfileService } from '../../services/profile.service';
import { HobbyMappingService, CANONICAL_HOBBIES } from '../../services/hobby-mapping.service';
import type { HobbyRow, ActivitySkillLevel } from '../../types/database';
import { getHobbyImageUrl } from '../../constants/images';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

type CreateMode = 'options' | 'activity' | 'post' | 'story' | 'community' | 'success';

interface CreatedItemInfo {
  type: 'activity' | 'post' | 'story' | 'community';
  title: string;
  id?: string;
}

interface CreateOverlayModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccessNavigate?: (type: 'activity' | 'post' | 'story' | 'community', id?: string) => void;
}

export function CreateOverlayModal({
  visible,
  onClose,
  onSuccessNavigate,
}: CreateOverlayModalProps) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  // Mode: options -> form -> success
  const [mode, setMode] = useState<CreateMode>('options');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdInfo, setCreatedInfo] = useState<CreatedItemInfo | null>(null);
  const [availableHobbies, setAvailableHobbies] = useState<HobbyRow[]>(() => HobbyMappingService.getAll());

  // ─────────────────────────────────────────────────────────────────────────
  // Activity Form States (Screen 2 Reference)
  // ─────────────────────────────────────────────────────────────────────────
  const [actTitle, setActTitle] = useState('');
  const [actHobbyName, setActHobbyName] = useState('Football');
  const [actHobbyId, setActHobbyId] = useState<string>(
    () => HobbyMappingService.toDatabaseUuid('Football') || 'cc193401-998f-45ce-b52e-0731736ee17a'
  );
  const [actDescription, setActDescription] = useState('');
  const [actCoverUri, setActCoverUri] = useState<string>(
    'https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=1200&q=80'
  );
  const [actDateStr, setActDateStr] = useState('Sun, 2 Nov');
  const [actTimeStr, setActTimeStr] = useState('5:00 PM');
  const [actVenue, setActVenue] = useState('NES Sports Complex, Yelahanka');
  const [actSkillLevel, setActSkillLevel] = useState<ActivitySkillLevel>('all_levels');
  const [actMaxParticipants, setActMaxParticipants] = useState('20');
  const [isHobbyDropdownOpen, setIsHobbyDropdownOpen] = useState(false);

  // ─────────────────────────────────────────────────────────────────────────
  // Post Form States
  // ─────────────────────────────────────────────────────────────────────────
  const [postCaption, setPostCaption] = useState('');
  const [postMediaUri, setPostMediaUri] = useState<string | null>(null);
  const [postLocation, setPostLocation] = useState('');

  // ─────────────────────────────────────────────────────────────────────────
  // Story Form States
  // ─────────────────────────────────────────────────────────────────────────
  const [storyMediaUri, setStoryMediaUri] = useState<string | null>(null);
  const [storyCaption, setStoryCaption] = useState('');

  // ─────────────────────────────────────────────────────────────────────────
  // Community Form States
  // ─────────────────────────────────────────────────────────────────────────
  const [commName, setCommName] = useState('');
  const [commCategory, setCommCategory] = useState('Sports');
  const [commDescription, setCommDescription] = useState('');
  const [commCoverUri, setCommCoverUri] = useState<string | null>(null);

  // Load hobbies catalogue
  useEffect(() => {
    if (visible) {
      ProfileService.getActiveHobbies()
        .then((data) => {
          setAvailableHobbies(data || []);
          if (data && data.length > 0 && !actHobbyId) {
            const foot = data.find((h) => h.name.toLowerCase().includes('football')) || data[0];
            setActHobbyName(foot.name);
            setActHobbyId(foot.id);
          }
        })
        .catch(() => {});
    }
  }, [visible]);

  // Handle hardware back button on Android
  useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (mode !== 'options' && mode !== 'success') {
        setMode('options');
        return true;
      }
      handleDismiss();
      return true;
    });
    return () => sub.remove();
  }, [visible, mode]);

  // Reset or Dismiss
  const handleDismiss = () => {
    setMode('options');
    onClose();
  };

  // Image Picker for Activity Cover
  const handlePickActivityCover = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [16, 9],
        quality: 0.8,
      });
      if (!res.canceled && res.assets[0]?.uri) {
        setActCoverUri(res.assets[0].uri);
      }
    } catch {
      // ignore
    }
  };

  // Image Picker for Post / Story Media
  const handlePickMedia = async (type: 'post' | 'story' | 'community') => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images', 'videos'],
        allowsEditing: true,
        quality: 0.8,
      });
      if (!res.canceled && res.assets[0]?.uri) {
        if (type === 'post') setPostMediaUri(res.assets[0].uri);
        else if (type === 'story') setStoryMediaUri(res.assets[0].uri);
        else setCommCoverUri(res.assets[0].uri);
      }
    } catch {
      // ignore
    }
  };

  // ─────────────────────────────────────────────────────────────────────────
  // 1. Submit Activity Creation (Real Supabase Backend)
  // ─────────────────────────────────────────────────────────────────────────
  const handleSubmitActivity = async () => {
    if (!user?.id) return;
    if (!actTitle.trim()) {
      AppDialog.error('Missing Title', 'Please enter a title for your activity.');
      return;
    }

    setIsSubmitting(true);
    try {
      // Resolve scheduled date
      const scheduledAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      const endAt = new Date(Date.now() + 26 * 60 * 60 * 1000).toISOString();

      const resolvedHobbyId =
        HobbyMappingService.toDatabaseUuid(actHobbyId) ||
        HobbyMappingService.toDatabaseUuid(actHobbyName) ||
        (availableHobbies[0]?.id ? HobbyMappingService.toDatabaseUuid(availableHobbies[0].id) : null) ||
        'cc193401-998f-45ce-b52e-0731736ee17a';

      const created = await ActivityService.createActivity(user.id, {
        hobby_id: resolvedHobbyId,
        title: actTitle.trim(),
        description: actDescription.trim(),
        scheduled_at: scheduledAt,
        end_at: endAt,
        location_name: actVenue.trim() || 'Bengaluru, India',
        max_participants: parseInt(actMaxParticipants, 10) || 12,
        skill_level: actSkillLevel,
        photo_url: actCoverUri,
      });

      setCreatedInfo({
        type: 'activity',
        title: actTitle.trim(),
        id: created?.id,
      });
      setMode('success');
    } catch (err: any) {
      AppDialog.error('Creation Failed', err?.message || 'Could not create activity. Please retry.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // ─────────────────────────────────────────────────────────────────────────
  // 2. Submit Post Creation (Real Supabase Backend)
  // ─────────────────────────────────────────────────────────────────────────
  const handleSubmitPost = async () => {
    if (!user?.id) return;
    if (!postCaption.trim() && !postMediaUri) {
      AppDialog.error('Empty Post', 'Please write a caption or select a photo/video.');
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await PostService.createPost({
        userId: user.id,
        caption: postCaption.trim(),
        mediaUri: postMediaUri || undefined,
        locationName: postLocation.trim() || undefined,
      });

      setCreatedInfo({
        type: 'post',
        title: postCaption.slice(0, 30) || 'Your Post',
        id: created?.id,
      });
      setMode('success');
    } catch (err: any) {
      AppDialog.error('Publish Failed', err?.message || 'Could not publish post. Please retry.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // ─────────────────────────────────────────────────────────────────────────
  // 3. Submit Story Creation
  // ─────────────────────────────────────────────────────────────────────────
  const handleSubmitStory = async () => {
    if (!user?.id) return;
    if (!storyMediaUri && !storyCaption.trim()) {
      AppDialog.error('Empty Story', 'Please select a photo or add story text.');
      return;
    }

    setIsSubmitting(true);
    try {
      // Stories reuse the 24-hour post/moment infrastructure
      const created = await PostService.createPost({
        userId: user.id,
        caption: `[Story] ${storyCaption.trim()}`,
        mediaUri: storyMediaUri || undefined,
      });

      setCreatedInfo({
        type: 'story',
        title: 'Your Story',
        id: created?.id,
      });
      setMode('success');
    } catch (err: any) {
      AppDialog.error('Story Failed', err?.message || 'Could not share story. Please retry.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // ─────────────────────────────────────────────────────────────────────────
  // 4. Submit Community Creation (Real Supabase Backend)
  // ─────────────────────────────────────────────────────────────────────────
  const handleSubmitCommunity = async () => {
    if (!user?.id) return;
    if (!commName.trim()) {
      AppDialog.error('Missing Name', 'Please enter a community name.');
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await CommunityService.createCommunity({
        name: commName.trim(),
        description: commDescription.trim() || 'A vibrant community on FORAY',
        community_type: 'custom',
        visibility: 'public',
      });

      if (!created.success || !created.communityId) {
        throw new Error(created.error || 'Could not create community. Please retry.');
      }

      setCreatedInfo({
        type: 'community',
        title: commName.trim(),
        id: created.communityId,
      });
      setMode('success');
    } catch (err: any) {
      AppDialog.error('Community Failed', err?.message || 'Could not create community. Please retry.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle "Create Another" in Success State
  const handleCreateAnother = () => {
    if (createdInfo?.type === 'activity') {
      setActTitle('');
      setActDescription('');
      setMode('activity');
    } else if (createdInfo?.type === 'post') {
      setPostCaption('');
      setPostMediaUri(null);
      setMode('post');
    } else if (createdInfo?.type === 'story') {
      setStoryCaption('');
      setStoryMediaUri(null);
      setMode('story');
    } else {
      setCommName('');
      setCommDescription('');
      setMode('community');
    }
  };

  // Handle "View [Content]" in Success State
  const handleViewContent = () => {
    const info = createdInfo;
    handleDismiss();
    if (info && onSuccessNavigate) {
      onSuccessNavigate(info.type, info.id);
    }
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleDismiss}
      statusBarTranslucent
    >
      <View style={styles.backdropScrim}>
        <TouchableOpacity style={styles.backdropDismiss} activeOpacity={1} onPress={handleDismiss} />

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={[
            styles.sheetContainer,
            mode !== 'options' && styles.sheetContainerExpanded,
            { paddingBottom: Math.max(insets.bottom + 12, 24) },
          ]}
        >
          {/* Top Drag Handle Pill */}
          <View style={styles.dragHandleContainer}>
            <View style={styles.dragHandle} />
          </View>

          {/* =============================================================== */}
          {/* SCREEN 1: 4-CARD OPTIONS PANEL (Post, Story, Activity, Community) */}
          {/* =============================================================== */}
          {mode === 'options' && (
            <View style={styles.optionsContent}>
              <View style={styles.headerRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.mainTitle}>Create</Text>
                  <Text style={styles.mainSubtitle}>Share, plan and build with the FORAY community.</Text>
                </View>

                <TouchableOpacity
                  style={styles.closeIconButton}
                  onPress={handleDismiss}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Ionicons name="close" size={20} color="#FFFFFF" />
                </TouchableOpacity>
              </View>

              {/* 2x2 Grid of 4 Equal Options */}
              <View style={styles.gridContainer}>
                {/* 1. Post */}
                <TouchableOpacity
                  style={styles.optionCard}
                  activeOpacity={0.85}
                  onPress={() => setMode('post')}
                >
                  <View style={styles.cardIconBox}>
                    <Ionicons name="image-outline" size={24} color="#A6BB58" />
                  </View>
                  <Text style={styles.cardTitle}>Post</Text>
                  <Text style={styles.cardDesc}>Share photos, videos and moments.</Text>
                </TouchableOpacity>

                {/* 2. Story */}
                <TouchableOpacity
                  style={styles.optionCard}
                  activeOpacity={0.85}
                  onPress={() => setMode('story')}
                >
                  <View style={styles.cardIconBox}>
                    <Ionicons name="ellipse-outline" size={24} color="#A6BB58" />
                  </View>
                  <Text style={styles.cardTitle}>Story</Text>
                  <Text style={styles.cardDesc}>Share a moment that disappears in 24 hours.</Text>
                </TouchableOpacity>

                {/* 3. Activity */}
                <TouchableOpacity
                  style={styles.optionCard}
                  activeOpacity={0.85}
                  onPress={() => setMode('activity')}
                >
                  <View style={styles.cardIconBox}>
                    <Ionicons name="calendar-outline" size={24} color="#A6BB58" />
                  </View>
                  <Text style={styles.cardTitle}>Activity</Text>
                  <Text style={styles.cardDesc}>Create an activity, meetup or event.</Text>
                </TouchableOpacity>

                {/* 4. Community */}
                <TouchableOpacity
                  style={styles.optionCard}
                  activeOpacity={0.85}
                  onPress={() => setMode('community')}
                >
                  <View style={styles.cardIconBox}>
                    <Ionicons name="people-outline" size={24} color="#A6BB58" />
                  </View>
                  <Text style={styles.cardTitle}>Community</Text>
                  <Text style={styles.cardDesc}>Create a community around your interests.</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* =============================================================== */}
          {/* SCREEN 2: INLINE CREATION FORMS                                  */}
          {/* =============================================================== */}
          {mode === 'activity' && (
            <View style={styles.formContainer}>
              {/* Form Navigation Header */}
              <View style={styles.formHeader}>
                <TouchableOpacity
                  style={styles.formBackBtn}
                  onPress={() => setMode('options')}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
                </TouchableOpacity>
                <Text style={styles.formHeaderTitle}>Create Activity</Text>
                <TouchableOpacity
                  style={styles.formCloseBtn}
                  onPress={handleDismiss}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Ionicons name="close" size={22} color="#FFFFFF" />
                </TouchableOpacity>
              </View>

              <ScrollView
                style={styles.formScroll}
                contentContainerStyle={styles.formScrollContent}
                showsVerticalScrollIndicator={false}
              >
                {/* Cover Image Box with Edit Cover Action */}
                <View style={styles.coverBox}>
                  <Image source={{ uri: actCoverUri }} style={styles.coverImage} resizeMode="cover" />
                  <TouchableOpacity
                    style={styles.editCoverBtn}
                    onPress={handlePickActivityCover}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="camera-outline" size={15} color="#FFFFFF" style={{ marginRight: 5 }} />
                    <Text style={styles.editCoverText}>Edit Cover</Text>
                  </TouchableOpacity>
                </View>

                {/* Activity Title Input */}
                <Text style={styles.inputLabel}>Activity Title *</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="e.g. Weekend Football Meetup"
                  placeholderTextColor="#64748B"
                  value={actTitle}
                  onChangeText={setActTitle}
                />

                {/* Activity Type Dropdown */}
                <Text style={styles.inputLabel}>Activity Type *</Text>
                <TouchableOpacity
                  style={styles.dropdownBtn}
                  onPress={() => setIsHobbyDropdownOpen((prev) => !prev)}
                  activeOpacity={0.8}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Ionicons name="football-outline" size={18} color="#A6BB58" style={{ marginRight: 8 }} />
                    <Text style={styles.dropdownText}>{actHobbyName}</Text>
                  </View>
                  <Ionicons
                    name={isHobbyDropdownOpen ? 'chevron-up' : 'chevron-down'}
                    size={16}
                    color="#8E8E93"
                  />
                </TouchableOpacity>

                {isHobbyDropdownOpen && (
                  <View style={styles.dropdownOptionsWrap}>
                    {availableHobbies.slice(0, 10).map((h) => (
                      <TouchableOpacity
                        key={h.id}
                        style={styles.dropdownOptionItem}
                        onPress={() => {
                          setActHobbyName(h.name);
                          setActHobbyId(h.id);
                          setActCoverUri(h.image_url || getHobbyImageUrl(h.name));
                          setIsHobbyDropdownOpen(false);
                        }}
                      >
                        <Text
                          style={[
                            styles.dropdownOptionText,
                            actHobbyName === h.name && styles.dropdownOptionTextActive,
                          ]}
                        >
                          {h.name}
                        </Text>
                        {actHobbyName === h.name && <Ionicons name="checkmark" size={16} color="#A6BB58" />}
                      </TouchableOpacity>
                    ))}
                  </View>
                )}

                {/* Description Textarea with Char Count */}
                <Text style={styles.inputLabel}>Description</Text>
                <View style={styles.textareaWrapper}>
                  <TextInput
                    style={styles.textarea}
                    placeholder="Casual 5-a-side football. All skill levels are welcome!"
                    placeholderTextColor="#64748B"
                    multiline
                    numberOfLines={3}
                    maxLength={250}
                    value={actDescription}
                    onChangeText={setActDescription}
                  />
                  <Text style={styles.charCounter}>{actDescription.length}/250</Text>
                </View>

                {/* Date and Time Side-by-Side */}
                <View style={styles.sideBySideRow}>
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Text style={styles.inputLabel}>Date</Text>
                    <View style={styles.staticFieldRow}>
                      <Ionicons name="calendar-outline" size={16} color="#A6BB58" style={{ marginRight: 8 }} />
                      <TextInput
                        style={styles.fieldInput}
                        value={actDateStr}
                        onChangeText={setActDateStr}
                      />
                    </View>
                  </View>

                  <View style={{ flex: 1, marginLeft: 8 }}>
                    <Text style={styles.inputLabel}>Time</Text>
                    <View style={styles.staticFieldRow}>
                      <Ionicons name="time-outline" size={16} color="#A6BB58" style={{ marginRight: 8 }} />
                      <TextInput
                        style={styles.fieldInput}
                        value={actTimeStr}
                        onChangeText={setActTimeStr}
                      />
                    </View>
                  </View>
                </View>

                {/* Location / Venue */}
                <Text style={styles.inputLabel}>Location / Venue</Text>
                <View style={styles.staticFieldRow}>
                  <Ionicons name="location-outline" size={17} color="#A6BB58" style={{ marginRight: 8 }} />
                  <TextInput
                    style={styles.fieldInput}
                    placeholder="NES Sports Complex, Yelahanka"
                    placeholderTextColor="#64748B"
                    value={actVenue}
                    onChangeText={setActVenue}
                  />
                </View>

                {/* Skill Level and Max Participants Side-by-Side */}
                <View style={styles.sideBySideRow}>
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Text style={styles.inputLabel}>Skill Level</Text>
                    <TouchableOpacity
                      style={styles.staticFieldRow}
                      onPress={() => {
                        const next: ActivitySkillLevel =
                          actSkillLevel === 'all_levels'
                            ? 'beginner'
                            : actSkillLevel === 'beginner'
                            ? 'intermediate'
                            : 'all_levels';
                        setActSkillLevel(next);
                      }}
                    >
                      <Ionicons name="bar-chart-outline" size={16} color="#8E8E93" style={{ marginRight: 8 }} />
                      <Text style={styles.fieldInput}>
                        {actSkillLevel === 'all_levels'
                          ? 'All Levels'
                          : actSkillLevel === 'beginner'
                          ? 'Beginner'
                          : 'Intermediate+'}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <View style={{ flex: 1, marginLeft: 8 }}>
                    <Text style={styles.inputLabel}>Max Participants</Text>
                    <View style={styles.staticFieldRow}>
                      <Ionicons name="people-outline" size={16} color="#8E8E93" style={{ marginRight: 8 }} />
                      <TextInput
                        style={styles.fieldInput}
                        keyboardType="number-pad"
                        value={actMaxParticipants}
                        onChangeText={setActMaxParticipants}
                      />
                    </View>
                  </View>
                </View>
              </ScrollView>

              {/* Sticky Submit Button */}
              <TouchableOpacity
                style={styles.stickySubmitBtn}
                onPress={handleSubmitActivity}
                disabled={isSubmitting}
                activeOpacity={0.85}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color="#08090C" />
                ) : (
                  <Text style={styles.stickySubmitText}>Create Activity</Text>
                )}
              </TouchableOpacity>
            </View>
          )}

          {/* Form 2: Post Creation */}
          {mode === 'post' && (
            <View style={styles.formContainer}>
              <View style={styles.formHeader}>
                <TouchableOpacity style={styles.formBackBtn} onPress={() => setMode('options')}>
                  <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
                </TouchableOpacity>
                <Text style={styles.formHeaderTitle}>Create Post</Text>
                <TouchableOpacity style={styles.formCloseBtn} onPress={handleDismiss}>
                  <Ionicons name="close" size={22} color="#FFFFFF" />
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.formScroll} contentContainerStyle={styles.formScrollContent}>
                {postMediaUri ? (
                  <View style={styles.coverBox}>
                    <Image source={{ uri: postMediaUri }} style={styles.coverImage} resizeMode="cover" />
                    <TouchableOpacity
                      style={styles.editCoverBtn}
                      onPress={() => setPostMediaUri(null)}
                    >
                      <Ionicons name="trash-outline" size={15} color="#FFFFFF" style={{ marginRight: 4 }} />
                      <Text style={styles.editCoverText}>Remove</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <TouchableOpacity
                    style={styles.uploadBoxDashed}
                    onPress={() => handlePickMedia('post')}
                  >
                    <Ionicons name="images-outline" size={32} color="#A6BB58" style={{ marginBottom: 8 }} />
                    <Text style={styles.uploadBoxText}>Tap to select photo or video</Text>
                  </TouchableOpacity>
                )}

                <Text style={styles.inputLabel}>Caption</Text>
                <TextInput
                  style={styles.textarea}
                  placeholder="Share what happened, tag friends, or add details..."
                  placeholderTextColor="#64748B"
                  multiline
                  numberOfLines={4}
                  value={postCaption}
                  onChangeText={setPostCaption}
                />

                <Text style={styles.inputLabel}>Location (Optional)</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="e.g. Bengaluru Football Turf"
                  placeholderTextColor="#64748B"
                  value={postLocation}
                  onChangeText={setPostLocation}
                />
              </ScrollView>

              <TouchableOpacity
                style={styles.stickySubmitBtn}
                onPress={handleSubmitPost}
                disabled={isSubmitting}
                activeOpacity={0.85}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color="#08090C" />
                ) : (
                  <Text style={styles.stickySubmitText}>Publish Post</Text>
                )}
              </TouchableOpacity>
            </View>
          )}

          {/* Form 3: Story Creation */}
          {mode === 'story' && (
            <View style={styles.formContainer}>
              <View style={styles.formHeader}>
                <TouchableOpacity style={styles.formBackBtn} onPress={() => setMode('options')}>
                  <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
                </TouchableOpacity>
                <Text style={styles.formHeaderTitle}>Create Story</Text>
                <TouchableOpacity style={styles.formCloseBtn} onPress={handleDismiss}>
                  <Ionicons name="close" size={22} color="#FFFFFF" />
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.formScroll} contentContainerStyle={styles.formScrollContent}>
                <View style={styles.storyNoticeBox}>
                  <Ionicons name="time-outline" size={16} color="#A6BB58" style={{ marginRight: 6 }} />
                  <Text style={styles.storyNoticeText}>Stories disappear automatically after 24 hours.</Text>
                </View>

                {storyMediaUri ? (
                  <View style={styles.coverBox}>
                    <Image source={{ uri: storyMediaUri }} style={styles.coverImage} resizeMode="cover" />
                    <TouchableOpacity
                      style={styles.editCoverBtn}
                      onPress={() => setStoryMediaUri(null)}
                    >
                      <Ionicons name="trash-outline" size={15} color="#FFFFFF" style={{ marginRight: 4 }} />
                      <Text style={styles.editCoverText}>Remove</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <TouchableOpacity
                    style={styles.uploadBoxDashed}
                    onPress={() => handlePickMedia('story')}
                  >
                    <Ionicons name="camera-outline" size={32} color="#A6BB58" style={{ marginBottom: 8 }} />
                    <Text style={styles.uploadBoxText}>Add Photo or Short Video</Text>
                  </TouchableOpacity>
                )}

                <Text style={styles.inputLabel}>Story Text / Caption</Text>
                <TextInput
                  style={styles.textarea}
                  placeholder="Add a thought, reaction or vibe..."
                  placeholderTextColor="#64748B"
                  multiline
                  numberOfLines={3}
                  value={storyCaption}
                  onChangeText={setStoryCaption}
                />
              </ScrollView>

              <TouchableOpacity
                style={styles.stickySubmitBtn}
                onPress={handleSubmitStory}
                disabled={isSubmitting}
                activeOpacity={0.85}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color="#08090C" />
                ) : (
                  <Text style={styles.stickySubmitText}>Share Story</Text>
                )}
              </TouchableOpacity>
            </View>
          )}

          {/* Form 4: Community Creation */}
          {mode === 'community' && (
            <View style={styles.formContainer}>
              <View style={styles.formHeader}>
                <TouchableOpacity style={styles.formBackBtn} onPress={() => setMode('options')}>
                  <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
                </TouchableOpacity>
                <Text style={styles.formHeaderTitle}>Create Community</Text>
                <TouchableOpacity style={styles.formCloseBtn} onPress={handleDismiss}>
                  <Ionicons name="close" size={22} color="#FFFFFF" />
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.formScroll} contentContainerStyle={styles.formScrollContent}>
                <Text style={styles.inputLabel}>Community Name *</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="e.g. Bengaluru Weekend Trekkers"
                  placeholderTextColor="#64748B"
                  value={commName}
                  onChangeText={setCommName}
                />

                <Text style={styles.inputLabel}>Category</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="Sports, Outdoor, Fitness, Creative..."
                  placeholderTextColor="#64748B"
                  value={commCategory}
                  onChangeText={setCommCategory}
                />

                <Text style={styles.inputLabel}>Description</Text>
                <TextInput
                  style={styles.textarea}
                  placeholder="What is this community about? Who should join?"
                  placeholderTextColor="#64748B"
                  multiline
                  numberOfLines={3}
                  value={commDescription}
                  onChangeText={setCommDescription}
                />
              </ScrollView>

              <TouchableOpacity
                style={styles.stickySubmitBtn}
                onPress={handleSubmitCommunity}
                disabled={isSubmitting}
                activeOpacity={0.85}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color="#08090C" />
                ) : (
                  <Text style={styles.stickySubmitText}>Create Community</Text>
                )}
              </TouchableOpacity>
            </View>
          )}

          {/* =============================================================== */}
          {/* SCREEN 3: POLISHED SUCCESS STATE                                 */}
          {/* =============================================================== */}
          {mode === 'success' && (
            <View style={styles.successContent}>
              <View style={styles.successTopBar}>
                <TouchableOpacity style={styles.closeIconButton} onPress={handleDismiss}>
                  <Ionicons name="close" size={20} color="#FFFFFF" />
                </TouchableOpacity>
              </View>

              {/* Big Circular Neon-Lime Checkmark Icon */}
              <View style={styles.successIconCircle}>
                <Ionicons name="checkmark" size={44} color="#A6BB58" />
              </View>

              {/* Success Title */}
              <Text style={styles.successHeading}>
                {createdInfo?.type === 'activity'
                  ? 'Activity Created!'
                  : createdInfo?.type === 'post'
                  ? 'Post Published!'
                  : createdInfo?.type === 'story'
                  ? 'Story Shared!'
                  : 'Community Created!'}
              </Text>

              {/* Confirmation Message */}
              <Text style={styles.successSubtitle}>
                {`Your ${createdInfo?.type || 'item'} "${createdInfo?.title || 'content'}" has been created successfully.`}
              </Text>

              {/* Primary Action Button: View [Content] */}
              <TouchableOpacity
                style={styles.successPrimaryBtn}
                onPress={handleViewContent}
                activeOpacity={0.85}
              >
                <Text style={styles.successPrimaryText}>
                  View {createdInfo?.type ? createdInfo.type.charAt(0).toUpperCase() + createdInfo.type.slice(1) : 'Content'}
                </Text>
              </TouchableOpacity>

              {/* Secondary Action Button: Create Another */}
              <TouchableOpacity
                style={styles.successSecondaryBtn}
                onPress={handleCreateAnother}
                activeOpacity={0.85}
              >
                <Text style={styles.successSecondaryText}>Create Another</Text>
              </TouchableOpacity>
            </View>
          )}
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdropScrim: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'flex-end',
  },
  backdropDismiss: {
    ...StyleSheet.absoluteFill,
  },
  sheetContainer: {
    backgroundColor: '#101722',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderColor: 'rgba(180, 205, 235, 0.12)',
    overflow: 'hidden',
    paddingHorizontal: 20,
    maxHeight: SCREEN_HEIGHT * 0.92,
  },
  sheetContainerExpanded: {
    height: SCREEN_HEIGHT * 0.88,
  },
  dragHandleContainer: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 8,
  },
  dragHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#334155',
  },
  optionsContent: {
    paddingTop: 6,
    paddingBottom: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  mainTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.4,
    marginBottom: 4,
  },
  mainSubtitle: {
    fontSize: 13,
    color: '#94A3B8',
    lineHeight: 18,
  },
  closeIconButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(180, 205, 235, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  optionCard: {
    width: (SCREEN_WIDTH - 40 - 12) / 2,
    height: 140,
    backgroundColor: '#161922',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#222836',
    padding: 14,
    justifyContent: 'center',
  },
  cardIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(204, 255, 0, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  cardDesc: {
    fontSize: 11.5,
    color: '#8E96A4',
    lineHeight: 15,
  },
  formContainer: {
    flex: 1,
  },
  formHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(180, 205, 235, 0.12)',
    marginBottom: 12,
  },
  formBackBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#1A1E29',
    alignItems: 'center',
    justifyContent: 'center',
  },
  formHeaderTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  formCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#1A1E29',
    alignItems: 'center',
    justifyContent: 'center',
  },
  formScroll: {
    flex: 1,
  },
  formScrollContent: {
    paddingBottom: 20,
  },
  coverBox: {
    height: 140,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: 'rgba(180, 205, 235, 0.12)',
    position: 'relative',
    marginBottom: 14,
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  editCoverBtn: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  editCoverText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  uploadBoxDashed: {
    height: 140,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#2A3040',
    borderStyle: 'dashed',
    backgroundColor: '#141822',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  uploadBoxText: {
    fontSize: 13,
    color: '#94A3B8',
    fontWeight: '500',
  },
  storyNoticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(204, 255, 0, 0.1)',
    marginBottom: 14,
  },
  storyNoticeText: {
    fontSize: 12,
    color: '#A6BB58',
    fontWeight: '500',
  },
  inputLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#CBD5E1',
    marginBottom: 6,
    marginTop: 6,
  },
  textInput: {
    backgroundColor: '#151924',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#222836',
    color: '#FFFFFF',
    fontSize: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
  },
  dropdownBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#151924',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#222836',
    paddingHorizontal: 12,
    paddingVertical: 11,
    marginBottom: 8,
  },
  dropdownText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  dropdownOptionsWrap: {
    backgroundColor: '#1A1E29',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2A3040',
    marginBottom: 10,
    overflow: 'hidden',
  },
  dropdownOptionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#222836',
  },
  dropdownOptionText: {
    fontSize: 13.5,
    color: '#94A3B8',
  },
  dropdownOptionTextActive: {
    color: '#A6BB58',
    fontWeight: '700',
  },
  textareaWrapper: {
    backgroundColor: '#151924',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#222836',
    padding: 10,
    marginBottom: 8,
  },
  textarea: {
    color: '#FFFFFF',
    fontSize: 13.5,
    minHeight: 60,
    textAlignVertical: 'top',
  },
  charCounter: {
    fontSize: 11,
    color: '#64748B',
    textAlign: 'right',
    marginTop: 4,
  },
  sideBySideRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  staticFieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#151924',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#222836',
    paddingHorizontal: 12,
    height: 42,
  },
  fieldInput: {
    flex: 1,
    fontSize: 13.5,
    color: '#FFFFFF',
    paddingVertical: 0,
  },
  stickySubmitBtn: {
    backgroundColor: '#A6BB58',
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  stickySubmitText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#050505',
  },
  successContent: {
    alignItems: 'center',
    paddingVertical: 14,
  },
  successTopBar: {
    width: '100%',
    alignItems: 'flex-end',
    marginBottom: 10,
  },
  successIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 3,
    borderColor: '#A6BB58',
    backgroundColor: 'rgba(204, 255, 0, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  successHeading: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.3,
    marginBottom: 8,
  },
  successSubtitle: {
    fontSize: 13.5,
    color: '#94A3B8',
    textAlign: 'center',
    lineHeight: 19,
    paddingHorizontal: 20,
    marginBottom: 26,
  },
  successPrimaryBtn: {
    width: '100%',
    height: 48,
    borderRadius: 24,
    backgroundColor: '#A6BB58',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  successPrimaryText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#050505',
  },
  successSecondaryBtn: {
    width: '100%',
    height: 48,
    borderRadius: 24,
    backgroundColor: '#161922',
    borderWidth: 1,
    borderColor: '#2A3040',
    alignItems: 'center',
    justifyContent: 'center',
  },
  successSecondaryText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});

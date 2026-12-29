// src/screens/tracker/ActivityShareComposerModal.tsx
// HobbyCircle Universal Hobby Tracking Engine — Activity Share Composer
// Turns genuinely recorded or logged hobby sessions into polished social posts
// Supports:
// - All supported hobbies (GPS, Match Results, Gym/Structured Metrics, Timed Practice, Creative, Custom)
// - Pre-fills canonical session data without forcing re-entry
// - Caption editing without altering canonical session records
// - Optional photo/video attachments with aspect-ratio preservation
// - Display toggles (Show Route Map, Show Key Metrics)
// - Audience selector (Connections & Followers, Public, Community)
// - Live Post Preview powered by AdaptiveHobbyCard
// - Duplicate-submission protection & ownership validation
// - Strict HobbyCircle Monochrome UI (#000000, #141414, #202020, #FFFFFF, #8E8E93, #00E676)

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Image,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { FontFamily, FontSize, Radii, Spacing } from '../../theme';
import type { HobbySession } from '../../types/hobby-session';
import { AdaptiveHobbyCard } from '../../components/social/AdaptiveHobbyCard';
import { PostService, type PostItem } from '../../services/post.service';
import { AppDialog } from '../../components/ui';
import { formatDuration } from '../../services/tracker/gps-math';
import { getTemplateForHobby } from '../../services/tracker/hobby-templates';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export interface ActivityShareComposerModalProps {
  visible: boolean;
  session?: HobbySession | null;
  userId: string;
  onClose: () => void;
  onPublished?: (post: PostItem) => void;
}

type AudienceType = 'followers' | 'public' | 'private';

interface AttachedMediaItem {
  uri: string;
  base64?: string | null;
  aspectRatio?: number;
}

export function ActivityShareComposerModal({
  visible,
  session: initialSession,
  userId,
  onClose,
  onPublished,
}: ActivityShareComposerModalProps) {
  const insets = useSafeAreaInsets();

  // Selected session state (pre-filled or picked from history)
  const [session, setSession] = useState<HobbySession | null>(initialSession || null);
  const [availableSessions, setAvailableSessions] = useState<HobbySession[]>([]);
  const [isLoadingSessions, setIsLoadingSessions] = useState(false);

  // Composer fields
  const [caption, setCaption] = useState('');
  const [audience, setAudience] = useState<AudienceType>('followers');
  const [showRouteMap, setShowRouteMap] = useState(true);
  const [showMetrics, setShowMetrics] = useState(true);
  const [attachedMedia, setAttachedMedia] = useState<AttachedMediaItem[]>([]);
  const [isPublishing, setIsPublishing] = useState(false);
  const [activeTab, setActiveTab] = useState<'composer' | 'preview'>('composer');

  // Idempotency / duplicate submit protection ref
  const lastPublishTimeRef = useRef<number>(0);

  // Reset or load session on modal open
  useEffect(() => {
    if (visible) {
      if (initialSession) {
        initComposerWithSession(initialSession);
      } else {
        setSession(null);
        loadUserSessions();
      }
    }
  }, [visible, initialSession]);

  const initComposerWithSession = (s: HobbySession) => {
    setSession(s);
    setCaption(s.notes?.trim() || `Completed ${s.title}`);
    setAudience(s.visibility === 'public' ? 'public' : 'followers');
    setShowRouteMap(Boolean(s.route_summary?.coordinates && s.route_summary.coordinates.length > 1));
    setShowMetrics(true);

    if (s.media_urls && s.media_urls.length > 0) {
      setAttachedMedia(
        s.media_urls.map((url) => ({
          uri: url,
          aspectRatio: 1,
        }))
      );
    } else {
      setAttachedMedia([]);
    }
  };

  const loadUserSessions = async () => {
    try {
      setIsLoadingSessions(true);
      const raw = await AsyncStorage.getItem('@hobbicircle:hobby_sessions_history');
      if (raw) {
        const list: HobbySession[] = JSON.parse(raw);
        setAvailableSessions(list);
      } else {
        setAvailableSessions([]);
      }
    } catch {
      setAvailableSessions([]);
    } finally {
      setIsLoadingSessions(false);
    }
  };

  // Add / pick image with aspect ratio calculation
  const handlePickMedia = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false, // Preserves natural aspect ratio!
        quality: 0.85,
        base64: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        const ratio = asset.width && asset.height ? asset.width / asset.height : 1;
        setAttachedMedia((prev) => [
          ...prev,
          {
            uri: asset.uri,
            base64: asset.base64 || null,
            aspectRatio: ratio,
          },
        ]);
      }
    } catch (err: any) {
      AppDialog.error('Media Picker Error', err?.message || 'Could not select photo.');
    }
  };

  const handleRemoveMedia = (index: number) => {
    setAttachedMedia((prev) => prev.filter((_, i) => i !== index));
  };

  // Publish session as post
  const handlePublish = async () => {
    if (!session) {
      AppDialog.warning('No Session Selected', 'Please select a session to share.');
      return;
    }

    // Idempotency lock: prevent double tap within 5 seconds
    const now = Date.now();
    if (now - lastPublishTimeRef.current < 5000 || isPublishing) {
      return;
    }
    lastPublishTimeRef.current = now;

    try {
      setIsPublishing(true);

      const primaryMedia = attachedMedia.length > 0 ? attachedMedia[0] : undefined;

      const createdPost = await PostService.createHobbySessionPost({
        userId,
        session,
        caption: caption.trim() || undefined,
        mediaUri: primaryMedia?.uri,
        base64Data: primaryMedia?.base64 || undefined,
        audience,
        showRoute: showRouteMap,
        showMetrics,
        aspectRatio: primaryMedia?.aspectRatio || 1,
      });

      AppDialog.success('Activity Shared!', 'Your session highlight is now live on Foray.');
      onPublished?.(createdPost);
      onClose();
    } catch (err: any) {
      console.warn('[ActivityShareComposerModal] publish error:', err);
      AppDialog.error('Publish Failed', err?.message || 'Could not share activity.');
    } finally {
      setIsPublishing(false);
    }
  };

  if (!visible) return null;

  // Selected session template info
  const template = session ? getTemplateForHobby(session.hobby_name) : null;
  const isGpsActivity =
    session?.tracking_mode === 'gps' || (session?.distance_meters != null && session.distance_meters > 0);
  const primaryMediaItem = attachedMedia.length > 0 ? attachedMedia[0] : null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <StatusBar barStyle="light-content" backgroundColor="#050505" />

        {/* Navigation Bar */}
        <View style={styles.navBar}>
          <TouchableOpacity
            style={styles.navCloseBtn}
            onPress={onClose}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="close" size={24} color="#FFFFFF" />
          </TouchableOpacity>

          <View style={styles.navTitleWrap}>
            <Text style={styles.navTitle}>Share Activity</Text>
            {session && (
              <Text style={styles.navSubtitle} numberOfLines={1}>
                {session.title}
              </Text>
            )}
          </View>

          {session ? (
            <TouchableOpacity
              style={[styles.publishBtn, isPublishing && { opacity: 0.5 }]}
              onPress={handlePublish}
              disabled={isPublishing}
              activeOpacity={0.85}
            >
              {isPublishing ? (
                <ActivityIndicator size="small" color="#050505" />
              ) : (
                <Text style={styles.publishBtnText}>Publish</Text>
              )}
            </TouchableOpacity>
          ) : (
            <View style={{ width: 44 }} />
          )}
        </View>

        {/* If no session selected yet, show session picker list */}
        {!session ? (
          <View style={styles.sessionPickerContainer}>
            <Text style={styles.sessionPickerHeading}>Select a Saved Activity</Text>
            <Text style={styles.sessionPickerSub}>
              Choose from your recorded or logged hobby sessions to share.
            </Text>

            {isLoadingSessions ? (
              <View style={styles.centerContainer}>
                <ActivityIndicator size="small" color="#00E676" />
              </View>
            ) : availableSessions.length === 0 ? (
              <View style={styles.emptySessionBox}>
                <Ionicons name="pulse-outline" size={48} color="#64748B" style={{ marginBottom: 12 }} />
                <Text style={styles.emptySessionTitle}>No Saved Sessions Yet</Text>
                <Text style={styles.emptySessionText}>
                  Record a live session or log a workout, match, or practice first.
                </Text>
              </View>
            ) : (
              <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={styles.sessionList}
                showsVerticalScrollIndicator={false}
              >
                {availableSessions.map((s) => {
                  const tmpl = getTemplateForHobby(s.hobby_name);
                  const durStr = formatDuration(s.duration_seconds || 0);
                  const distStr =
                    s.distance_meters > 0
                      ? `${(s.distance_meters / 1000).toFixed(2)} km`
                      : null;
                  const dateStr = new Date(s.started_at).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                  });

                  return (
                    <TouchableOpacity
                      key={s.id}
                      style={styles.sessionCardItem}
                      onPress={() => initComposerWithSession(s)}
                      activeOpacity={0.8}
                    >
                      <View style={[styles.sessionIconWrap, { backgroundColor: '#101722' }]}>
                        <Ionicons name={(tmpl.icon as any) || 'pulse'} size={20} color="#00E676" />
                      </View>
                      <View style={styles.sessionItemMeta}>
                        <View style={styles.sessionItemRow}>
                          <Text style={styles.sessionItemTitle} numberOfLines={1}>
                            {s.title}
                          </Text>
                          <Text style={styles.sessionItemDate}>{dateStr}</Text>
                        </View>
                        <View style={styles.sessionSubRow}>
                          <Text style={styles.sessionItemHobby}>{s.hobby_name}</Text>
                          <Text style={styles.dotSeparator}>•</Text>
                          <Text style={styles.sessionItemStats}>
                            {durStr}
                            {distStr ? ` • ${distStr}` : ''}
                          </Text>
                        </View>
                      </View>
                      <Ionicons name="chevron-forward" size={18} color="#666666" />
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}
          </View>
        ) : (
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            {/* View Tabs: Composer vs Preview */}
            <View style={styles.tabRow}>
              <TouchableOpacity
                style={[styles.tabBtn, activeTab === 'composer' && styles.tabBtnActive]}
                onPress={() => setActiveTab('composer')}
                activeOpacity={0.8}
              >
                <Ionicons
                  name="create-outline"
                  size={16}
                  color={activeTab === 'composer' ? '#00E676' : '#8E8E93'}
                  style={{ marginRight: 6 }}
                />
                <Text style={[styles.tabText, activeTab === 'composer' && styles.tabTextActive]}>
                  Customize Post
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.tabBtn, activeTab === 'preview' && styles.tabBtnActive]}
                onPress={() => setActiveTab('preview')}
                activeOpacity={0.8}
              >
                <Ionicons
                  name="eye-outline"
                  size={16}
                  color={activeTab === 'preview' ? '#00E676' : '#8E8E93'}
                  style={{ marginRight: 6 }}
                />
                <Text style={[styles.tabText, activeTab === 'preview' && styles.tabTextActive]}>
                  Feed Preview
                </Text>
              </TouchableOpacity>
            </View>

            {activeTab === 'composer' ? (
              <ScrollView
                style={styles.scroll}
                contentContainerStyle={styles.scrollContent}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                {/* Switch Session Chip */}
                <TouchableOpacity
                  style={styles.selectedSessionBanner}
                  onPress={() => setSession(null)}
                  activeOpacity={0.8}
                >
                  <View style={styles.bannerInfo}>
                    <Ionicons name={(template?.icon as any) || 'pulse'} size={18} color="#00E676" />
                    <Text style={styles.bannerTitle} numberOfLines={1}>
                      {session.hobby_name}: {session.title}
                    </Text>
                  </View>
                  <Text style={styles.changeSessionLink}>Change</Text>
                </TouchableOpacity>

                {/* Caption Input */}
                <View style={styles.sectionBox}>
                  <Text style={styles.sectionLabel}>CAPTION</Text>
                  <TextInput
                    style={styles.captionInput}
                    placeholder="Share what made this session memorable..."
                    placeholderTextColor="#64748B"
                    multiline
                    value={caption}
                    onChangeText={setCaption}
                    maxLength={500}
                  />
                  <Text style={styles.characterCount}>{caption.length}/500</Text>
                </View>

                {/* Presentation Options / Display Toggles */}
                <View style={styles.sectionBox}>
                  <Text style={styles.sectionLabel}>DISPLAY OPTIONS</Text>

                  {/* Route Map Toggle (Only for GPS activities) */}
                  {isGpsActivity && (
                    <TouchableOpacity
                      style={styles.toggleRow}
                      onPress={() => setShowRouteMap(!showRouteMap)}
                      activeOpacity={0.8}
                    >
                      <View style={styles.toggleTextCol}>
                        <Text style={styles.toggleTitle}>Show Route Preview</Text>
                        <Text style={styles.toggleSub}>
                          Displays a privacy-processed route summary map
                        </Text>
                      </View>
                      <View style={[styles.switchTrack, showRouteMap && styles.switchTrackOn]}>
                        <View style={[styles.switchThumb, showRouteMap && styles.switchThumbOn]} />
                      </View>
                    </TouchableOpacity>
                  )}

                  {/* Metrics Strip Toggle */}
                  <TouchableOpacity
                    style={[styles.toggleRow, isGpsActivity && { borderTopWidth: 1, borderTopColor: '#101722' }]}
                    onPress={() => setShowMetrics(!showMetrics)}
                    activeOpacity={0.8}
                  >
                    <View style={styles.toggleTextCol}>
                      <Text style={styles.toggleTitle}>Display Key Metrics</Text>
                      <Text style={styles.toggleSub}>
                        Includes distance, duration, sets, or scores
                      </Text>
                    </View>
                    <View style={[styles.switchTrack, showMetrics && styles.switchTrackOn]}>
                      <View style={[styles.switchThumb, showMetrics && styles.switchThumbOn]} />
                    </View>
                  </TouchableOpacity>
                </View>

                {/* Photos & Media Attachments */}
                <View style={styles.sectionBox}>
                  <View style={styles.sectionHeaderRow}>
                    <Text style={styles.sectionLabel}>ATTACH PHOTOS & VIDEOS</Text>
                    <TouchableOpacity style={styles.addMediaLink} onPress={handlePickMedia}>
                      <Ionicons name="camera" size={14} color="#00E676" style={{ marginRight: 4 }} />
                      <Text style={styles.addMediaLinkText}>Add Photo</Text>
                    </TouchableOpacity>
                  </View>

                  {attachedMedia.length === 0 ? (
                    <TouchableOpacity
                      style={styles.emptyMediaBox}
                      onPress={handlePickMedia}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="image-outline" size={32} color="#64748B" style={{ marginBottom: 6 }} />
                      <Text style={styles.emptyMediaText}>Add a photo from your session</Text>
                      <Text style={styles.emptyMediaSub}>
                        Preserves natural portrait and landscape aspect ratios
                      </Text>
                    </TouchableOpacity>
                  ) : (
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.mediaRow}>
                      {attachedMedia.map((m, idx) => (
                        <View key={idx} style={styles.mediaThumbWrap}>
                          <Image source={{ uri: m.uri }} style={styles.mediaThumb} resizeMode="cover" />
                          <TouchableOpacity
                            style={styles.mediaRemoveBtn}
                            onPress={() => handleRemoveMedia(idx)}
                            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                          >
                            <Ionicons name="close" size={14} color="#FFFFFF" />
                          </TouchableOpacity>
                        </View>
                      ))}
                    </ScrollView>
                  )}
                </View>

                {/* Audience Selector */}
                <View style={styles.sectionBox}>
                  <Text style={styles.sectionLabel}>AUDIENCE & PRIVACY</Text>

                  <TouchableOpacity
                    style={[styles.audienceRow, audience === 'followers' && styles.audienceRowActive]}
                    onPress={() => setAudience('followers')}
                    activeOpacity={0.8}
                  >
                    <View style={styles.radioCircle}>
                      {audience === 'followers' && <View style={styles.radioDot} />}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.audienceTitle}>Circle & Connections (Recommended)</Text>
                      <Text style={styles.audienceSub}>
                        Visible in the feed to people you follow and connect with
                      </Text>
                    </View>
                    <Ionicons name="people-outline" size={18} color="#00E676" />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.audienceRow, audience === 'public' && styles.audienceRowActive]}
                    onPress={() => setAudience('public')}
                    activeOpacity={0.8}
                  >
                    <View style={styles.radioCircle}>
                      {audience === 'public' && <View style={styles.radioDot} />}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.audienceTitle}>Public on Foray</Text>
                      <Text style={styles.audienceSub}>
                        Discoverable by all hobbyists across the platform
                      </Text>
                    </View>
                    <Ionicons name="globe-outline" size={18} color="#38BDF8" />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.audienceRow, audience === 'private' && styles.audienceRowActive]}
                    onPress={() => setAudience('private')}
                    activeOpacity={0.8}
                  >
                    <View style={styles.radioCircle}>
                      {audience === 'private' && <View style={styles.radioDot} />}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.audienceTitle}>Private Session Only</Text>
                      <Text style={styles.audienceSub}>
                        Keeps session in your personal history without a public feed post
                      </Text>
                    </View>
                    <Ionicons name="lock-closed-outline" size={18} color="#8E8E93" />
                  </TouchableOpacity>
                </View>
              </ScrollView>
            ) : (
              /* Live Feed Preview Tab */
              <ScrollView
                style={styles.scroll}
                contentContainerStyle={styles.previewScrollContent}
                showsVerticalScrollIndicator={false}
              >
                <View style={styles.previewBanner}>
                  <Ionicons name="information-circle-outline" size={16} color="#00E676" style={{ marginRight: 6 }} />
                  <Text style={styles.previewBannerText}>
                    This is how your post will look to members in their Home feed.
                  </Text>
                </View>

                {/* Mock Feed Card Container */}
                <View style={styles.previewCardOuter}>
                  {/* Mock Author Header */}
                  <View style={styles.previewAuthorRow}>
                    <View style={styles.mockAvatar}>
                      <Ionicons name="person" size={16} color="#CCCCCC" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.previewAuthorName}>You</Text>
                      <Text style={styles.previewAuthorSub}>
                        {audience === 'public' ? 'Public' : 'Connections'} • Just now
                      </Text>
                    </View>
                  </View>

                  {/* Adaptive Hobby Card Preview */}
                  <AdaptiveHobbyCard
                    session={session}
                    showRouteMap={showRouteMap}
                    showMetrics={showMetrics}
                    mediaUrls={attachedMedia.map((m) => m.uri)}
                    aspectRatio={primaryMediaItem?.aspectRatio || 1}
                  />

                  {/* Mock Caption Preview */}
                  {caption.trim().length > 0 && (
                    <View style={styles.previewCaptionBlock}>
                      <Text style={styles.previewCaptionText}>
                        <Text style={styles.previewCaptionAuthor}>You </Text>
                        {caption}
                      </Text>
                    </View>
                  )}
                </View>
              </ScrollView>
            )}
          </KeyboardAvoidingView>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050505',
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#1E2330',
  },
  navCloseBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    backgroundColor: '#12141C',
  },
  navTitleWrap: {
    alignItems: 'center',
    flex: 1,
  },
  navTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.md,
    color: '#FFFFFF',
  },
  navSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#8E8E93',
    marginTop: 1,
  },
  publishBtn: {
    backgroundColor: '#00E676',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 18,
    minWidth: 70,
    alignItems: 'center',
    justifyContent: 'center',
  },
  publishBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#050505',
  },

  // Session Picker State
  sessionPickerContainer: {
    flex: 1,
    padding: Spacing.lg,
  },
  sessionPickerHeading: {
    fontFamily: FontFamily.bold,
    fontSize: 20,
    color: '#FFFFFF',
    marginBottom: 4,
  },
  sessionPickerSub: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    color: '#8E8E93',
    marginBottom: Spacing.lg,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptySessionBox: {
    backgroundColor: '#12141C',
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: '#1E2330',
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 40,
  },
  emptySessionTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.md,
    color: '#FFFFFF',
    marginBottom: 6,
  },
  emptySessionText: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    color: '#8E8E93',
    textAlign: 'center',
  },
  sessionList: {
    gap: 10,
    paddingBottom: 40,
  },
  sessionCardItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12141C',
    padding: Spacing.md,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: '#101722',
  },
  sessionIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  sessionItemMeta: {
    flex: 1,
  },
  sessionItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  sessionItemTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.sm,
    color: '#FFFFFF',
    flex: 1,
    marginRight: 8,
  },
  sessionItemDate: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#8E8E93',
  },
  sessionSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sessionItemHobby: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#00E676',
  },
  dotSeparator: {
    color: '#64748B',
    marginHorizontal: 6,
    fontSize: 10,
  },
  sessionItemStats: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#8E8E93',
  },

  // View Tabs
  tabRow: {
    flexDirection: 'row',
    backgroundColor: '#12141C',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#1E2330',
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabBtnActive: {
    borderBottomColor: '#00E676',
  },
  tabText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#8E8E93',
  },
  tabTextActive: {
    color: '#FFFFFF',
    fontFamily: FontFamily.semiBold,
  },

  // Scroll Content
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.lg,
    gap: 16,
    paddingBottom: 40,
  },
  selectedSessionBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#12141C',
    borderRadius: Radii.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#101722',
  },
  bannerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 8,
  },
  bannerTitle: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#FFFFFF',
    flex: 1,
  },
  changeSessionLink: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
    color: '#00E676',
    marginLeft: 8,
  },

  // Form Sections
  sectionBox: {
    backgroundColor: '#12141C',
    borderRadius: Radii.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: '#1E2330',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  sectionLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: 10,
    color: '#8E8E93',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  captionInput: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    color: '#FFFFFF',
    minHeight: 80,
    textAlignVertical: 'top',
    padding: 0,
  },
  characterCount: {
    alignSelf: 'flex-end',
    fontFamily: FontFamily.regular,
    fontSize: 10,
    color: '#64748B',
    marginTop: 4,
  },

  // Display Toggles
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  toggleTextCol: {
    flex: 1,
    marginRight: 16,
  },
  toggleTitle: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#FFFFFF',
  },
  toggleSub: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#8E8E93',
    marginTop: 2,
  },
  switchTrack: {
    width: 44,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#262626',
    padding: 2,
    justifyContent: 'center',
  },
  switchTrackOn: {
    backgroundColor: '#00E676',
  },
  switchThumb: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#8E8E93',
  },
  switchThumbOn: {
    backgroundColor: '#050505',
    alignSelf: 'flex-end',
  },

  // Media
  addMediaLink: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  addMediaLinkText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#00E676',
  },
  emptyMediaBox: {
    borderWidth: 1,
    borderColor: '#262626',
    borderStyle: 'dashed',
    borderRadius: Radii.md,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#12141C',
  },
  emptyMediaText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#CCCCCC',
  },
  emptyMediaSub: {
    fontFamily: FontFamily.regular,
    fontSize: 10,
    color: '#666666',
    marginTop: 2,
  },
  mediaRow: {
    flexDirection: 'row',
    gap: 10,
    paddingVertical: 4,
  },
  mediaThumbWrap: {
    width: 80,
    height: 80,
    borderRadius: Radii.sm,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 1,
    borderColor: '#1E2330',
  },
  mediaThumb: {
    width: '100%',
    height: '100%',
  },
  mediaRemoveBtn: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(0,0,0,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Audience
  audienceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#12141C',
  },
  audienceRowActive: {
    backgroundColor: 'rgba(255,255,255,0.02)',
  },
  radioCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: '#64748B',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  radioDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: '#00E676',
  },
  audienceTitle: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#FFFFFF',
  },
  audienceSub: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#8E8E93',
    marginTop: 2,
  },

  // Feed Preview Tab
  previewScrollContent: {
    padding: Spacing.lg,
    paddingBottom: 40,
  },
  previewBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 230, 118, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(0, 230, 118, 0.2)',
    borderRadius: Radii.md,
    padding: 10,
    marginBottom: 16,
  },
  previewBannerText: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#00E676',
    flex: 1,
  },
  previewCardOuter: {
    backgroundColor: '#12141C',
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: '#101722',
    overflow: 'hidden',
  },
  previewAuthorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 10,
  },
  mockAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#1E2330',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewAuthorName: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#FFFFFF',
  },
  previewAuthorSub: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#8E8E93',
  },
  previewCaptionBlock: {
    padding: 12,
    paddingTop: 8,
  },
  previewCaptionText: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#E0E0E0',
    lineHeight: 18,
  },
  previewCaptionAuthor: {
    fontFamily: FontFamily.semiBold,
    color: '#FFFFFF',
  },
});

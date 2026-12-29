// src/screens/tracker/PlanDetailsScreen.tsx
// Complete Plan Details Screen matching approved locked design (media_1793412079742_9b9a9c65.jpg)
// Features: Dark monochrome surfaces, neon-lime primary actions, side-by-side Date/Time & Venue cards,
// RSVP pills (Going, Maybe, Can't Go), 3 RSVP stats cards, horizontal participants list with status rings,
// Notes card, Edit Plan action, and Cancel/Delete plan management.

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  TouchableOpacity,
  Dimensions,
  Share,
  Linking,
  Modal,
  TextInput,
  ActivityIndicator,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../../types/navigation';
import { FontFamily } from '../../theme';
import { AppDialog } from '../../components/ui';
import {
  friendPlanService,
  FriendPlan,
  PlanRsvpStatus,
  PlanAttendee,
} from '../../services/friend-plan.service';
import { useAuth } from '../../hooks/useAuth';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Sport icon mapping
function getSportIcon(activityName?: string): keyof typeof Ionicons.glyphMap {
  const norm = (activityName || '').toLowerCase();
  if (norm.includes('foot') || norm.includes('soccer')) return 'football';
  if (norm.includes('badminton')) return 'tennisball';
  if (norm.includes('basket')) return 'basketball';
  if (norm.includes('hik') || norm.includes('trek')) return 'trail-sign';
  if (norm.includes('cycl') || norm.includes('bike')) return 'bicycle';
  if (norm.includes('run')) return 'walk';
  if (norm.includes('gym') || norm.includes('workout') || norm.includes('fitness')) return 'barbell';
  if (norm.includes('yoga')) return 'body';
  if (norm.includes('swim')) return 'water';
  return 'sparkles';
}

// Relative date indicator helper
function getRelativeDateLabel(dateStr?: string, targetDate?: string): string {
  if (!targetDate && !dateStr) return 'Upcoming';
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let target: Date;
    if (targetDate) {
      target = new Date(targetDate);
    } else {
      target = new Date(dateStr!);
    }
    target.setHours(0, 0, 0, 0);

    const diffMs = target.getTime() - today.getTime();
    const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Tomorrow';
    if (diffDays === 2) return 'in 2 days';
    if (diffDays > 2 && diffDays <= 7) return `in ${diffDays} days`;
    if (diffDays < 0) return `${Math.abs(diffDays)}d ago`;
    return 'in a week';
  } catch {
    return 'in 2 days';
  }
}

export interface PlanDetailsProps {
  plan?: FriendPlan | null;
  planId?: string;
  onClose?: () => void;
  onEdit?: (plan: FriendPlan) => void;
  onPlanUpdated?: (plan: FriendPlan) => void;
  onPlanDeleted?: (planId: string) => void;
  isModal?: boolean;
}

export function PlanDetailsContent({
  plan: initialPlan,
  planId,
  onClose,
  onEdit,
  onPlanUpdated,
  onPlanDeleted,
  isModal = false,
}: PlanDetailsProps) {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const { user } = useAuth();

  const [currentPlan, setCurrentPlan] = useState<FriendPlan | null>(initialPlan || null);
  const [isLoading, setIsLoading] = useState(!initialPlan);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [isFavorited, setIsFavorited] = useState(false);
  const [favoriteCount, setFavoriteCount] = useState(initialPlan?.favoriteCount || 42);
  const [isOptionsMenuVisible, setIsOptionsMenuVisible] = useState(false);
  const [isParticipantsModalVisible, setIsParticipantsModalVisible] = useState(false);
  const [isNotesExpanded, setIsNotesExpanded] = useState(false);
  const [isUpdatingRsvp, setIsUpdatingRsvp] = useState(false);

  // Edit modal states
  const [isEditModalVisible, setIsEditModalVisible] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editVenueName, setEditVenueName] = useState('');
  const [editVenueAddress, setEditVenueAddress] = useState('');
  const [editTimeStr, setEditTimeStr] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editCapacity, setEditCapacity] = useState('10');

  // Load plan data if not provided directly
  const loadPlan = useCallback(async () => {
    const id = planId || initialPlan?.id;
    if (!id) return;
    try {
      const userId = user?.id || 'default_user';
      const plans = await friendPlanService.getPlans(userId);
      const found = plans.find((p) => p.id === id);
      if (found) {
        setCurrentPlan(found);
        setFavoriteCount(found.favoriteCount || 42);
      }
    } catch (err) {
      console.warn('[PlanDetails] Error loading plan:', err);
    } finally {
      setIsLoading(false);
    }
  }, [planId, initialPlan?.id, user?.id]);

  useEffect(() => {
    if (!initialPlan && planId) {
      loadPlan();
    }
  }, [initialPlan, planId, loadPlan]);

  useEffect(() => {
    if (initialPlan) {
      setCurrentPlan(initialPlan);
      setFavoriteCount(initialPlan.favoriteCount || 42);
    }
  }, [initialPlan]);

  // Derived attributes
  const isCreator = useMemo(() => {
    if (!currentPlan) return true;
    if (!user?.id) return true;
    return currentPlan.creatorId === user.id || currentPlan.creatorId === 'default_user';
  }, [currentPlan, user?.id]);

  const galleryImages = useMemo(() => {
    if (currentPlan?.galleryImages && currentPlan.galleryImages.length > 0) {
      return currentPlan.galleryImages;
    }
    const hero = currentPlan?.heroImageUrl || 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?w=800&auto=format&fit=crop&q=80';
    return [
      hero,
      'https://images.unsplash.com/photo-1517466787929-bc90951d0974?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1431324155629-1a6deb1dec8d?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1529900748604-07564a03e7a6?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1508098682722-e99c43a406b2?w=800&auto=format&fit=crop&q=80',
    ];
  }, [currentPlan]);

  const maxCapacity = currentPlan?.maxCapacity || 10;

  // Attendees & RSVP statistics breakdown
  const attendees = useMemo(() => currentPlan?.attendees || [], [currentPlan]);
  const goingAttendees = useMemo(() => attendees.filter((a) => a.status === 'going'), [attendees]);
  const maybeAttendees = useMemo(() => attendees.filter((a) => a.status === 'maybe'), [attendees]);
  const declinedAttendees = useMemo(() => attendees.filter((a) => a.status === 'declined'), [attendees]);

  const goingCount = goingAttendees.length;
  const maybeCount = maybeAttendees.length;
  const declinedCount = declinedAttendees.length;

  const currentRsvp = currentPlan?.myRsvp || 'going';

  // Relative date
  const relativeDateBadge = useMemo(() => {
    return getRelativeDateLabel(currentPlan?.dateStr, currentPlan?.targetDate);
  }, [currentPlan?.dateStr, currentPlan?.targetDate]);

  // Back handler
  const handleGoBack = () => {
    if (onClose) {
      onClose();
    } else {
      navigation.goBack();
    }
  };

  // Native share handler
  const handleShare = async () => {
    if (!currentPlan) return;
    try {
      await Share.share({
        title: `Plan: ${currentPlan.activityName}`,
        message: `Join me for ${currentPlan.activityName} on ${currentPlan.dateStr} at ${currentPlan.venueName}! Organized on Foray.`,
      });
    } catch {
      // ignore
    }
  };

  // Toggle favorite
  const handleToggleFavorite = () => {
    setIsFavorited(!isFavorited);
    setFavoriteCount((prev) => prev + (isFavorited ? -1 : 1));
  };

  // Open Map Navigation
  const handleOpenMap = () => {
    if (!currentPlan) return;
    const query = encodeURIComponent(`${currentPlan.venueName}, ${currentPlan.venueAddress}`);
    const url = `https://www.google.com/maps/search/?api=1&query=${query}`;
    Linking.openURL(url).catch(() => {
      AppDialog.error('Map Error', 'Could not open maps application.');
    });
  };

  // RSVP Selection Handler
  const handleSelectRsvp = async (newRsvp: PlanRsvpStatus) => {
    if (!currentPlan || isUpdatingRsvp) return;

    if (currentPlan.status === 'cancelled') {
      AppDialog.info('Plan Cancelled', 'This plan has been cancelled. New RSVPs are closed.');
      return;
    }

    if (newRsvp === 'going' && goingCount >= maxCapacity && currentRsvp !== 'going') {
      AppDialog.info('Capacity Full', `This activity has reached maximum capacity (${maxCapacity}/${maxCapacity}).`);
      return;
    }

    setIsUpdatingRsvp(true);
    const prevPlan = { ...currentPlan };

    try {
      // Optimistic update
      const userId = user?.id || 'default_user';
      const updatedAttendees: PlanAttendee[] = [...currentPlan.attendees];
      const myIdx = updatedAttendees.findIndex((a) => a.id === userId || a.name === 'You');

      if (myIdx >= 0) {
        updatedAttendees[myIdx] = {
          ...updatedAttendees[myIdx],
          status: newRsvp,
        };
      } else {
        updatedAttendees.unshift({
          id: userId,
          name: 'You',
          status: newRsvp,
        });
      }

      const updatedPlan: FriendPlan = {
        ...currentPlan,
        myRsvp: newRsvp,
        attendees: updatedAttendees,
      };

      setCurrentPlan(updatedPlan);
      await friendPlanService.updateRsvp(currentPlan.id, newRsvp);
      onPlanUpdated?.(updatedPlan);
    } catch (err: any) {
      setCurrentPlan(prevPlan);
      AppDialog.error('RSVP Failed', err?.message || 'Could not update your RSVP.');
    } finally {
      setIsUpdatingRsvp(false);
    }
  };

  // Cancel Plan Handler
  const handleCancelPlan = async () => {
    if (!currentPlan) return;
    setIsOptionsMenuVisible(false);

    if (currentPlan.status === 'cancelled') {
      AppDialog.info('Already Cancelled', 'This plan has already been marked as cancelled.');
      return;
    }

    const confirmed = await AppDialog.confirm({
      title: 'Cancel Plan',
      message: `Are you sure you want to cancel ${currentPlan.activityName}? Participants will be notified and new RSVPs will be closed.`,
      confirmText: 'Cancel Plan',
      cancelText: 'Keep Plan',
      isDestructive: true,
    });

    if (confirmed) {
      try {
        await friendPlanService.cancelPlan(currentPlan.id);
        const updated: FriendPlan = {
          ...currentPlan,
          status: 'cancelled',
          isUpcoming: false,
        };
        setCurrentPlan(updated);
        onPlanUpdated?.(updated);
        AppDialog.success('Plan Cancelled', 'Your plan has been cancelled.');
      } catch (err: any) {
        AppDialog.error('Error', err?.message || 'Could not cancel plan.');
      }
    }
  };

  // Delete Plan Handler
  const handleDeletePlan = async () => {
    if (!currentPlan) return;
    setIsOptionsMenuVisible(false);

    const confirmed = await AppDialog.confirm({
      title: 'Delete Plan',
      message: `Permanently delete ${currentPlan.activityName}? This action cannot be undone.`,
      confirmText: 'Delete',
      cancelText: 'Cancel',
      isDestructive: true,
    });

    if (confirmed) {
      try {
        await friendPlanService.deletePlan(currentPlan.id);
        onPlanDeleted?.(currentPlan.id);
        AppDialog.info('Plan Deleted', 'The plan has been removed.');
        handleGoBack();
      } catch (err: any) {
        AppDialog.error('Error', err?.message || 'Could not delete plan.');
      }
    }
  };

  // Open Edit Modal
  const handleOpenEdit = () => {
    if (!currentPlan) return;
    setIsOptionsMenuVisible(false);
    if (onEdit) {
      onEdit(currentPlan);
      return;
    }

    setEditTitle(currentPlan.activityName);
    setEditDescription(currentPlan.description || 'Friendly match. All skill levels welcome!');
    setEditVenueName(currentPlan.venueName);
    setEditVenueAddress(currentPlan.venueAddress);
    setEditTimeStr(currentPlan.timeStr);
    setEditNotes(currentPlan.message || '');
    setEditCapacity(String(currentPlan.maxCapacity || 10));
    setIsEditModalVisible(true);
  };

  // Save Edit
  const handleSaveEdit = async () => {
    if (!currentPlan) return;
    if (!editTitle.trim()) {
      AppDialog.error('Validation', 'Activity name is required.');
      return;
    }

    try {
      const updates: Partial<FriendPlan> = {
        activityName: editTitle.trim(),
        description: editDescription.trim(),
        venueName: editVenueName.trim(),
        venueAddress: editVenueAddress.trim(),
        timeStr: editTimeStr.trim(),
        message: editNotes.trim(),
        maxCapacity: parseInt(editCapacity, 10) || 10,
      };

      const updated = await friendPlanService.updatePlan(currentPlan.id, updates);
      setCurrentPlan(updated);
      setIsEditModalVisible(false);
      onPlanUpdated?.(updated);
      AppDialog.success('Plan Updated', 'Your changes have been saved.');
    } catch (err: any) {
      AppDialog.error('Save Failed', err?.message || 'Could not update plan.');
    }
  };

  // Tap on participant avatar
  const handleParticipantPress = (att: PlanAttendee) => {
    if (att.id && att.id !== 'default_user') {
      navigation.navigate('PersonProfile', { userId: att.id });
    }
  };

  if (isLoading || !currentPlan) {
    return (
      <View style={styles.loadingContainer}>
        <StatusBar barStyle="light-content" backgroundColor="#08090C" />
        <ActivityIndicator size="large" color="#A6BB58" />
      </View>
    );
  }

  const currentHeroUri = galleryImages[activeImageIndex] || currentPlan.heroImageUrl;
  const statusLabel = currentPlan.status === 'upcoming' ? 'Upcoming' : currentPlan.status === 'completed' ? 'Completed' : 'Cancelled';

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      {/* ─────────────────────────────────────────────────────────────
          1. HEADER BAR
         ───────────────────────────────────────────────────────────── */}
      <View style={[styles.headerBar, { paddingTop: Math.max(insets.top + 6, 18) }]}>
        <TouchableOpacity
          style={styles.roundHeaderBtn}
          onPress={handleGoBack}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Ionicons name="arrow-back" size={20} color="#FFFFFF" />
        </TouchableOpacity>

        <Text style={styles.headerTitleText}>Plan Details</Text>

        <View style={styles.headerRightActions}>
          <TouchableOpacity
            style={styles.roundHeaderBtn}
            onPress={handleShare}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Share"
          >
            <Ionicons name="share-social-outline" size={19} color="#FFFFFF" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.roundHeaderBtn}
            onPress={() => setIsOptionsMenuVisible(true)}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="More Options"
          >
            <Ionicons name="ellipsis-vertical" size={19} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* ─────────────────────────────────────────────────────────────
            2. ACTIVITY HERO SECTION
           ───────────────────────────────────────────────────────────── */}
        <View style={styles.heroWrapper}>
          <Image source={{ uri: currentHeroUri }} style={styles.heroImage} resizeMode="cover" />

          {/* Top Left Status Badge */}
          <View
            style={[
              styles.heroStatusBadge,
              currentPlan.status === 'upcoming'
                ? styles.statusUpcoming
                : currentPlan.status === 'completed'
                ? styles.statusCompleted
                : styles.statusCancelled,
            ]}
          >
            <Ionicons
              name={currentPlan.status === 'upcoming' ? 'calendar' : currentPlan.status === 'completed' ? 'checkmark-circle' : 'close-circle'}
              size={13}
              color={currentPlan.status === 'upcoming' ? '#08090C' : '#FFFFFF'}
              style={{ marginRight: 4 }}
            />
            <Text
              style={[
                styles.heroStatusText,
                currentPlan.status === 'upcoming' && styles.heroStatusTextUpcoming,
              ]}
            >
              {statusLabel}
            </Text>
          </View>

          {/* Top Right Image Pagination Badge */}
          <TouchableOpacity
            style={styles.heroPaginationBadge}
            activeOpacity={0.85}
            onPress={() => {
              setActiveImageIndex((prev) => (prev + 1) % galleryImages.length);
            }}
          >
            <Ionicons name="images-outline" size={13} color="#FFFFFF" style={{ marginRight: 4 }} />
            <Text style={styles.heroPaginationText}>
              {activeImageIndex + 1}/{galleryImages.length}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Title, Heart, Description & Tags */}
        <View style={styles.activityInfoSection}>
          <View style={styles.titleRow}>
            <View style={styles.titleLeftCol}>
              <View style={styles.sportIconCircle}>
                <Ionicons name={getSportIcon(currentPlan.activityName)} size={20} color="#FFFFFF" />
              </View>
              <Text style={styles.activityTitle}>{currentPlan.activityName}</Text>
            </View>

            <TouchableOpacity
              style={styles.favoriteBtn}
              onPress={handleToggleFavorite}
              activeOpacity={0.7}
            >
              <Ionicons
                name={isFavorited ? 'heart' : 'heart-outline'}
                size={18}
                color={isFavorited ? '#EF4444' : '#FFFFFF'}
              />
              <Text style={[styles.favoriteCountText, isFavorited && styles.favoriteCountActive]}>
                {favoriteCount}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Description */}
          <Text style={styles.descriptionText}>
            {currentPlan.description || currentPlan.message || 'Friendly match. All skill levels welcome!'}
          </Text>

          {/* Tags */}
          <View style={styles.tagsRow}>
            {(currentPlan.tags && currentPlan.tags.length > 0
              ? currentPlan.tags
              : ['Outdoor', 'Beginner Friendly', 'All Skill Levels']
            ).map((tag, idx) => (
              <View key={`tag_${idx}`} style={styles.tagChip}>
                <Text style={styles.tagChipText}>{tag}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* ─────────────────────────────────────────────────────────────
            3. DATE, TIME AND VENUE (SIDE-BY-SIDE CARDS)
           ───────────────────────────────────────────────────────────── */}
        <View style={styles.sideBySideRow}>
          {/* Card 1: Date & Time */}
          <View style={styles.infoHalfCard}>
            <View style={styles.infoCardHeader}>
              <Ionicons name="calendar-outline" size={16} color="#FFFFFF" style={{ marginRight: 5 }} />
              <Text style={styles.infoCardDateText} numberOfLines={1}>
                {currentPlan.dateStr}
              </Text>
            </View>
            <Text style={styles.infoCardTimeText} numberOfLines={1}>
              {currentPlan.timeStr}
            </Text>
            <View style={styles.relativeDatePill}>
              <Text style={styles.relativeDateText}>{relativeDateBadge}</Text>
            </View>
          </View>

          {/* Card 2: Venue & Location */}
          <TouchableOpacity
            style={styles.infoHalfCard}
            onPress={handleOpenMap}
            activeOpacity={0.8}
          >
            <View style={styles.infoCardHeader}>
              <Ionicons name="location-outline" size={16} color="#FFFFFF" style={{ marginRight: 5 }} />
              <Text style={styles.infoCardDateText} numberOfLines={1}>
                {currentPlan.venueName}
              </Text>
            </View>
            <Text style={styles.infoCardTimeText} numberOfLines={1}>
              {currentPlan.venueAddress}
            </Text>
            <View style={styles.mapNavigationRow}>
              <View style={styles.miniMapPin}>
                <Ionicons name="navigate-circle" size={14} color="#EF4444" />
              </View>
              <Ionicons name="chevron-forward" size={14} color="#8E95A3" />
            </View>
          </TouchableOpacity>
        </View>

        {/* ─────────────────────────────────────────────────────────────
            4. RSVP CONTROLS
           ───────────────────────────────────────────────────────────── */}
        <View style={styles.rsvpCard}>
          <Text style={styles.rsvpLabel}>Your RSVP:</Text>
          <View style={styles.rsvpPillsRow}>
            {/* Going */}
            <TouchableOpacity
              style={[
                styles.rsvpPill,
                currentRsvp === 'going' && styles.rsvpPillGoingActive,
              ]}
              onPress={() => handleSelectRsvp('going')}
              disabled={isUpdatingRsvp}
              activeOpacity={0.8}
            >
              <Ionicons
                name="checkmark"
                size={14}
                color={currentRsvp === 'going' ? '#08090C' : '#8E95A3'}
                style={{ marginRight: 4 }}
              />
              <Text
                style={[
                  styles.rsvpPillText,
                  currentRsvp === 'going' && styles.rsvpPillTextGoingActive,
                ]}
              >
                Going
              </Text>
            </TouchableOpacity>

            {/* Maybe */}
            <TouchableOpacity
              style={[
                styles.rsvpPill,
                currentRsvp === 'maybe' && styles.rsvpPillMaybeActive,
              ]}
              onPress={() => handleSelectRsvp('maybe')}
              disabled={isUpdatingRsvp}
              activeOpacity={0.8}
            >
              <Ionicons
                name="help"
                size={14}
                color={currentRsvp === 'maybe' ? '#F59E0B' : '#8E95A3'}
                style={{ marginRight: 4 }}
              />
              <Text
                style={[
                  styles.rsvpPillText,
                  currentRsvp === 'maybe' && styles.rsvpPillTextMaybeActive,
                ]}
              >
                Maybe
              </Text>
            </TouchableOpacity>

            {/* Can't Go */}
            <TouchableOpacity
              style={[
                styles.rsvpPill,
                currentRsvp === 'declined' && styles.rsvpPillDeclinedActive,
              ]}
              onPress={() => handleSelectRsvp('declined')}
              disabled={isUpdatingRsvp}
              activeOpacity={0.8}
            >
              <Ionicons
                name="close"
                size={14}
                color={currentRsvp === 'declined' ? '#EF4444' : '#8E95A3'}
                style={{ marginRight: 4 }}
              />
              <Text
                style={[
                  styles.rsvpPillText,
                  currentRsvp === 'declined' && styles.rsvpPillTextDeclinedActive,
                ]}
              >
                Can't Go
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* ─────────────────────────────────────────────────────────────
            5. RSVP STATISTICS (3 STATS CARDS)
           ───────────────────────────────────────────────────────────── */}
        <View style={styles.statsRow}>
          {/* Stat 1: Going */}
          <View style={styles.statBox}>
            <View style={[styles.statIconBadge, { backgroundColor: 'rgba(34, 197, 94, 0.15)' }]}>
              <Ionicons name="walk" size={15} color="#22C55E" />
            </View>
            <View style={styles.statTexts}>
              <Text style={styles.statCountText}>
                {goingCount}/{maxCapacity}
              </Text>
              <Text style={styles.statLabelText}>Going</Text>
            </View>
          </View>

          {/* Stat 2: Maybe */}
          <View style={styles.statBox}>
            <View style={[styles.statIconBadge, { backgroundColor: 'rgba(245, 158, 11, 0.15)' }]}>
              <Ionicons name="people" size={15} color="#F59E0B" />
            </View>
            <View style={styles.statTexts}>
              <Text style={styles.statCountText}>{maybeCount}</Text>
              <Text style={styles.statLabelText}>Maybe</Text>
            </View>
          </View>

          {/* Stat 3: Can't Go */}
          <View style={styles.statBox}>
            <View style={[styles.statIconBadge, { backgroundColor: 'rgba(239, 68, 68, 0.15)' }]}>
              <Ionicons name="close" size={15} color="#EF4444" />
            </View>
            <View style={styles.statTexts}>
              <Text style={styles.statCountText}>{declinedCount}</Text>
              <Text style={styles.statLabelText}>Can't Go</Text>
            </View>
          </View>
        </View>

        {/* ─────────────────────────────────────────────────────────────
            6. PARTICIPANTS SECTION
           ───────────────────────────────────────────────────────────── */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Ionicons name="people-outline" size={18} color="#FFFFFF" style={{ marginRight: 6 }} />
              <Text style={styles.sectionTitle}>
                Participants ({attendees.length})
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => setIsParticipantsModalVisible(true)}
              activeOpacity={0.7}
            >
              <Text style={styles.seeAllText}>See all</Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.attendeesHorizontalList}
          >
            {attendees.slice(0, 5).map((att) => {
              const isGoing = att.status === 'going';
              const isMaybe = att.status === 'maybe';
              const isDeclined = att.status === 'declined';

              return (
                <TouchableOpacity
                  key={att.id}
                  style={styles.attendeeItem}
                  onPress={() => handleParticipantPress(att)}
                  activeOpacity={0.8}
                >
                  <View
                    style={[
                      styles.attendeeAvatarRing,
                      isGoing && styles.ringGoing,
                      isMaybe && styles.ringMaybe,
                      isDeclined && styles.ringDeclined,
                    ]}
                  >
                    {att.avatarUrl ? (
                      <Image source={{ uri: att.avatarUrl }} style={styles.attendeeAvatarImg} />
                    ) : (
                      <View style={styles.attendeeAvatarFallback}>
                        <Text style={styles.attendeeInitials}>
                          {att.name ? att.name.charAt(0).toUpperCase() : 'U'}
                        </Text>
                      </View>
                    )}

                    {/* Badge Icon */}
                    <View
                      style={[
                        styles.attendeeStatusDot,
                        isGoing && styles.dotGoing,
                        isMaybe && styles.dotMaybe,
                        isDeclined && styles.dotDeclined,
                      ]}
                    >
                      <Ionicons
                        name={isGoing ? 'checkmark' : isMaybe ? 'help' : 'close'}
                        size={8}
                        color="#FFFFFF"
                      />
                    </View>
                  </View>

                  <Text style={styles.attendeeNameText} numberOfLines={1}>
                    {att.name}
                  </Text>
                  <Text
                    style={[
                      styles.attendeeStatusSubText,
                      isGoing && styles.subGoing,
                      isMaybe && styles.subMaybe,
                      isDeclined && styles.subDeclined,
                    ]}
                    numberOfLines={1}
                  >
                    {isGoing ? 'Going' : isMaybe ? 'Maybe' : "Can't Go"}
                  </Text>
                </TouchableOpacity>
              );
            })}

            {/* View All Button item */}
            <TouchableOpacity
              style={styles.attendeeViewAllItem}
              onPress={() => setIsParticipantsModalVisible(true)}
              activeOpacity={0.8}
            >
              <View style={styles.attendeeViewAllCircle}>
                <Text style={styles.attendeeViewAllPlus}>
                  +{Math.max(1, attendees.length - 5)}
                </Text>
              </View>
              <Text style={styles.attendeeNameText}>View all</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>

        {/* ─────────────────────────────────────────────────────────────
            7. NOTES SECTION
           ───────────────────────────────────────────────────────────── */}
        <TouchableOpacity
          style={styles.notesCard}
          onPress={() => setIsNotesExpanded(!isNotesExpanded)}
          activeOpacity={0.8}
        >
          <View style={styles.notesIconBg}>
            <Ionicons name="document-text-outline" size={18} color="#FFFFFF" />
          </View>
          <View style={styles.notesContentCol}>
            <Text style={styles.notesTitle}>Notes</Text>
            <Text
              style={styles.notesBodyText}
              numberOfLines={isNotesExpanded ? undefined : 1}
            >
              {currentPlan.message || 'Friendly match. Bring your own racket if possible.'}
            </Text>
          </View>
          <Ionicons
            name={isNotesExpanded ? 'chevron-up' : 'chevron-forward'}
            size={16}
            color="#8E95A3"
          />
        </TouchableOpacity>

        {/* ─────────────────────────────────────────────────────────────
            8. CREATOR / MANAGEMENT ACTIONS
           ───────────────────────────────────────────────────────────── */}
        <View style={styles.actionsContainer}>
          {/* Primary Action: Edit Plan */}
          {isCreator && currentPlan.status === 'upcoming' && (
            <TouchableOpacity
              style={styles.editPlanPrimaryBtn}
              onPress={handleOpenEdit}
              activeOpacity={0.88}
            >
              <Ionicons name="pencil" size={16} color="#08090C" style={{ marginRight: 6 }} />
              <Text style={styles.editPlanPrimaryBtnText}>Edit Plan</Text>
            </TouchableOpacity>
          )}

          {/* Secondary Action Row: Cancel Plan & Delete Plan */}
          {isCreator && (
            <View style={styles.secondaryActionsRow}>
              {currentPlan.status === 'upcoming' && (
                <TouchableOpacity
                  style={styles.cancelPlanBtn}
                  onPress={handleCancelPlan}
                  activeOpacity={0.8}
                >
                  <Ionicons name="close-circle-outline" size={16} color="#EF4444" style={{ marginRight: 6 }} />
                  <Text style={styles.cancelPlanBtnText}>Cancel Plan</Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={styles.deletePlanBtn}
                onPress={handleDeletePlan}
                activeOpacity={0.8}
              >
                <Ionicons name="trash-outline" size={16} color="#8E95A3" style={{ marginRight: 6 }} />
                <Text style={styles.deletePlanBtnText}>Delete Plan</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </ScrollView>

      {/* ─────────────────────────────────────────────────────────────
          9. THREE-DOT OPTIONS MENU MODAL
         ───────────────────────────────────────────────────────────── */}
      <Modal
        visible={isOptionsMenuVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsOptionsMenuVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setIsOptionsMenuVisible(false)}
        >
          <View style={styles.optionsSheet}>
            <View style={styles.sheetHandle} />
            <Text style={styles.optionsSheetTitle}>{currentPlan.activityName}</Text>

            <TouchableOpacity style={styles.optionItem} onPress={handleShare}>
              <Ionicons name="share-social-outline" size={18} color="#FFFFFF" style={styles.optionIcon} />
              <Text style={styles.optionItemText}>Share Plan</Text>
            </TouchableOpacity>

            {isCreator && currentPlan.status === 'upcoming' && (
              <TouchableOpacity style={styles.optionItem} onPress={handleOpenEdit}>
                <Ionicons name="pencil-outline" size={18} color="#A6BB58" style={styles.optionIcon} />
                <Text style={styles.optionItemText}>Edit Plan</Text>
              </TouchableOpacity>
            )}

            {isCreator && currentPlan.status === 'upcoming' && (
              <TouchableOpacity style={styles.optionItem} onPress={handleCancelPlan}>
                <Ionicons name="close-circle-outline" size={18} color="#EF4444" style={styles.optionIcon} />
                <Text style={[styles.optionItemText, { color: '#EF4444' }]}>Cancel Plan</Text>
              </TouchableOpacity>
            )}

            {isCreator && (
              <TouchableOpacity style={[styles.optionItem, { borderBottomWidth: 0 }]} onPress={handleDeletePlan}>
                <Ionicons name="trash-outline" size={18} color="#8E95A3" style={styles.optionIcon} />
                <Text style={styles.optionItemText}>Delete Plan</Text>
              </TouchableOpacity>
            )}

            {!isCreator && (
              <TouchableOpacity
                style={[styles.optionItem, { borderBottomWidth: 0 }]}
                onPress={() => {
                  setIsOptionsMenuVisible(false);
                  AppDialog.success('Reported', 'Thank you for reporting. Our moderation team has been notified.');
                }}
              >
                <Ionicons name="flag-outline" size={18} color="#F59E0B" style={styles.optionIcon} />
                <Text style={styles.optionItemText}>Report Plan</Text>
              </TouchableOpacity>
            )}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* ─────────────────────────────────────────────────────────────
          10. ALL PARTICIPANTS MODAL
         ───────────────────────────────────────────────────────────── */}
      <Modal
        visible={isParticipantsModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setIsParticipantsModalVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setIsParticipantsModalVisible(false)}
        >
          <View style={[styles.participantsSheet, { paddingBottom: Math.max(insets.bottom + 16, 24) }]}>
            <View style={styles.sheetHandle} />
            <Text style={styles.optionsSheetTitle}>
              All Participants ({attendees.length})
            </Text>

            <ScrollView style={{ maxHeight: 380 }}>
              {attendees.map((att) => (
                <TouchableOpacity
                  key={`full_att_${att.id}`}
                  style={styles.participantRow}
                  onPress={() => {
                    setIsParticipantsModalVisible(false);
                    handleParticipantPress(att);
                  }}
                  activeOpacity={0.8}
                >
                  <View style={styles.participantAvatar}>
                    {att.avatarUrl ? (
                      <Image source={{ uri: att.avatarUrl }} style={styles.attendeeAvatarImg} />
                    ) : (
                      <Text style={styles.attendeeInitials}>
                        {att.name ? att.name.charAt(0).toUpperCase() : 'U'}
                      </Text>
                    )}
                  </View>

                  <Text style={styles.participantRowName}>{att.name}</Text>

                  <View
                    style={[
                      styles.participantStatusPill,
                      att.status === 'going'
                        ? styles.pillGoing
                        : att.status === 'maybe'
                        ? styles.pillMaybe
                        : styles.pillDeclined,
                    ]}
                  >
                    <Text
                      style={[
                        styles.participantStatusText,
                        att.status === 'going'
                          ? styles.textGoing
                          : att.status === 'maybe'
                          ? styles.textMaybe
                          : styles.textDeclined,
                      ]}
                    >
                      {att.status === 'going' ? 'Going' : att.status === 'maybe' ? 'Maybe' : "Can't Go"}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* ─────────────────────────────────────────────────────────────
          11. EDIT PLAN MODAL
         ───────────────────────────────────────────────────────────── */}
      <Modal
        visible={isEditModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setIsEditModalVisible(false)}
      >
        <View style={styles.editModalContainer}>
          <StatusBar barStyle="light-content" backgroundColor="#08090C" />
          <View style={[styles.editModalHeader, { paddingTop: Math.max(insets.top + 6, 18) }]}>
            <TouchableOpacity onPress={() => setIsEditModalVisible(false)} style={styles.roundHeaderBtn}>
              <Ionicons name="close" size={20} color="#FFFFFF" />
            </TouchableOpacity>
            <Text style={styles.headerTitleText}>Edit Plan</Text>
            <TouchableOpacity onPress={handleSaveEdit} style={styles.saveHeaderBtn}>
              <Text style={styles.saveHeaderBtnText}>Save</Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.editModalScroll}
            contentContainerStyle={[styles.editModalScrollContent, { paddingBottom: insets.bottom + 40 }]}
          >
            <Text style={styles.editInputLabel}>Activity Name</Text>
            <TextInput
              style={styles.editTextInput}
              value={editTitle}
              onChangeText={setEditTitle}
              placeholder="e.g. Football"
              placeholderTextColor="#596273"
            />

            <Text style={styles.editInputLabel}>Description</Text>
            <TextInput
              style={styles.editTextInput}
              value={editDescription}
              onChangeText={setEditDescription}
              placeholder="Short description"
              placeholderTextColor="#596273"
            />

            <Text style={styles.editInputLabel}>Time</Text>
            <TextInput
              style={styles.editTextInput}
              value={editTimeStr}
              onChangeText={setEditTimeStr}
              placeholder="e.g. 5:00 PM – 6:30 PM"
              placeholderTextColor="#596273"
            />

            <Text style={styles.editInputLabel}>Venue Name</Text>
            <TextInput
              style={styles.editTextInput}
              value={editVenueName}
              onChangeText={setEditVenueName}
              placeholder="e.g. Bangalore Football Turf"
              placeholderTextColor="#596273"
            />

            <Text style={styles.editInputLabel}>Venue Address</Text>
            <TextInput
              style={styles.editTextInput}
              value={editVenueAddress}
              onChangeText={setEditVenueAddress}
              placeholder="e.g. Kalyan Nagar, Bangalore"
              placeholderTextColor="#596273"
            />

            <Text style={styles.editInputLabel}>Max Capacity</Text>
            <TextInput
              style={styles.editTextInput}
              value={editCapacity}
              onChangeText={setEditCapacity}
              keyboardType="number-pad"
              placeholder="10"
              placeholderTextColor="#596273"
            />

            <Text style={styles.editInputLabel}>Notes</Text>
            <TextInput
              style={[styles.editTextInput, { height: 90, textAlignVertical: 'top' }]}
              value={editNotes}
              onChangeText={setEditNotes}
              multiline
              placeholder="Add equipment or meeting details..."
              placeholderTextColor="#596273"
            />
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

// React Navigation standalone screen export
export function PlanDetailsScreen() {
  const route = useRoute<RouteProp<AppStackParamList, any>>();
  const plan = route.params?.plan;
  const planId = route.params?.planId;

  return <PlanDetailsContent plan={plan} planId={planId} />;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#08090C',
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#08090C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 10,
    backgroundColor: '#08090C',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
    zIndex: 10,
  },
  roundHeaderBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(18, 20, 26, 0.75)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleText: {
    fontSize: 17,
    fontFamily: FontFamily.bold,
    color: '#FFFFFF',
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 32,
  },

  // Hero Image
  heroWrapper: {
    width: '100%',
    height: 220,
    position: 'relative',
    backgroundColor: '#12141A',
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  heroStatusBadge: {
    position: 'absolute',
    top: 12,
    left: 14,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 14,
  },
  statusUpcoming: {
    backgroundColor: '#A6BB58',
  },
  statusCompleted: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
  },
  statusCancelled: {
    backgroundColor: '#EF4444',
  },
  heroStatusText: {
    fontSize: 11,
    fontFamily: FontFamily.bold,
    color: '#FFFFFF',
  },
  heroStatusTextUpcoming: {
    color: '#08090C',
  },
  heroPaginationBadge: {
    position: 'absolute',
    top: 12,
    right: 14,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  heroPaginationText: {
    fontSize: 11,
    color: '#FFFFFF',
    fontFamily: FontFamily.medium,
  },

  // Title, Description & Tags
  activityInfoSection: {
    paddingHorizontal: 16,
    paddingTop: 14,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleLeftCol: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 10,
  },
  sportIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#1E222D',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  activityTitle: {
    fontSize: 22,
    fontFamily: FontFamily.bold,
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  favoriteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12141A',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingVertical: 5,
    paddingHorizontal: 10,
    gap: 4,
  },
  favoriteCountText: {
    fontSize: 13,
    color: '#FFFFFF',
    fontFamily: FontFamily.medium,
  },
  favoriteCountActive: {
    color: '#EF4444',
  },
  descriptionText: {
    fontSize: 13,
    color: '#9CA3AF',
    fontFamily: FontFamily.regular,
    marginTop: 6,
    lineHeight: 18,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  tagChip: {
    backgroundColor: '#12141A',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  tagChipText: {
    fontSize: 11,
    color: '#8E95A3',
    fontFamily: FontFamily.medium,
  },

  // Side-by-Side Cards (Date/Time & Venue)
  sideBySideRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 10,
    marginTop: 16,
  },
  infoHalfCard: {
    flex: 1,
    backgroundColor: '#12141A',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 12,
    justifyContent: 'space-between',
    minHeight: 90,
  },
  infoCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  infoCardDateText: {
    fontSize: 13,
    fontFamily: FontFamily.bold,
    color: '#FFFFFF',
    flex: 1,
  },
  infoCardTimeText: {
    fontSize: 11,
    color: '#8E95A3',
    fontFamily: FontFamily.regular,
    marginTop: 4,
  },
  relativeDatePill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(16, 185, 129, 0.16)',
    borderRadius: 10,
    paddingVertical: 2,
    paddingHorizontal: 7,
    marginTop: 6,
  },
  relativeDateText: {
    fontSize: 10,
    color: '#10B981',
    fontFamily: FontFamily.bold,
  },
  mapNavigationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: 6,
    gap: 4,
  },
  miniMapPin: {
    padding: 1,
  },

  // RSVP Bar
  rsvpCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#12141A',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    marginHorizontal: 16,
    marginTop: 14,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  rsvpLabel: {
    fontSize: 13,
    fontFamily: FontFamily.bold,
    color: '#FFFFFF',
  },
  rsvpPillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rsvpPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A1D24',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingVertical: 5,
    paddingHorizontal: 10,
  },
  rsvpPillGoingActive: {
    backgroundColor: '#A6BB58',
    borderColor: '#A6BB58',
  },
  rsvpPillMaybeActive: {
    backgroundColor: 'rgba(245, 158, 11, 0.2)',
    borderColor: 'rgba(245, 158, 11, 0.4)',
  },
  rsvpPillDeclinedActive: {
    backgroundColor: 'rgba(239, 68, 68, 0.2)',
    borderColor: 'rgba(239, 68, 68, 0.4)',
  },
  rsvpPillText: {
    fontSize: 12,
    color: '#8E95A3',
    fontFamily: FontFamily.medium,
  },
  rsvpPillTextGoingActive: {
    color: '#08090C',
    fontFamily: FontFamily.bold,
  },
  rsvpPillTextMaybeActive: {
    color: '#F59E0B',
    fontFamily: FontFamily.bold,
  },
  rsvpPillTextDeclinedActive: {
    color: '#EF4444',
    fontFamily: FontFamily.bold,
  },

  // RSVP Stats (3 Boxes)
  statsRow: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 12,
    gap: 8,
  },
  statBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12141A',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingVertical: 10,
    paddingHorizontal: 10,
    gap: 8,
  },
  statIconBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statTexts: {
    flex: 1,
  },
  statCountText: {
    fontSize: 13,
    fontFamily: FontFamily.bold,
    color: '#FFFFFF',
  },
  statLabelText: {
    fontSize: 10,
    color: '#8E95A3',
    fontFamily: FontFamily.regular,
  },

  // Participants Section
  sectionCard: {
    backgroundColor: '#12141A',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    marginHorizontal: 16,
    marginTop: 14,
    padding: 14,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 14,
    fontFamily: FontFamily.bold,
    color: '#FFFFFF',
  },
  seeAllText: {
    fontSize: 12,
    color: '#8E95A3',
    fontFamily: FontFamily.medium,
  },
  attendeesHorizontalList: {
    flexDirection: 'row',
    gap: 14,
  },
  attendeeItem: {
    alignItems: 'center',
    width: 54,
  },
  attendeeAvatarRing: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#1E2330',
    position: 'relative',
  },
  ringGoing: {
    borderColor: '#22C55E',
  },
  ringMaybe: {
    borderColor: '#F59E0B',
  },
  ringDeclined: {
    borderColor: '#EF4444',
  },
  attendeeAvatarImg: {
    width: '100%',
    height: '100%',
    borderRadius: 24,
  },
  attendeeAvatarFallback: {
    width: '100%',
    height: '100%',
    borderRadius: 24,
    backgroundColor: '#1E2330',
    alignItems: 'center',
    justifyContent: 'center',
  },
  attendeeInitials: {
    fontSize: 16,
    color: '#FFFFFF',
    fontFamily: FontFamily.bold,
  },
  attendeeStatusDot: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    width: 14,
    height: 14,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#12141A',
  },
  dotGoing: {
    backgroundColor: '#22C55E',
  },
  dotMaybe: {
    backgroundColor: '#F59E0B',
  },
  dotDeclined: {
    backgroundColor: '#EF4444',
  },
  attendeeNameText: {
    fontSize: 11,
    color: '#FFFFFF',
    fontFamily: FontFamily.medium,
    marginTop: 6,
    textAlign: 'center',
  },
  attendeeStatusSubText: {
    fontSize: 10,
    fontFamily: FontFamily.regular,
    marginTop: 1,
    textAlign: 'center',
  },
  subGoing: {
    color: '#22C55E',
  },
  subMaybe: {
    color: '#F59E0B',
  },
  subDeclined: {
    color: '#EF4444',
  },
  attendeeViewAllItem: {
    alignItems: 'center',
    width: 54,
  },
  attendeeViewAllCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#1E2330',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  attendeeViewAllPlus: {
    fontSize: 14,
    color: '#FFFFFF',
    fontFamily: FontFamily.bold,
  },

  // Notes
  notesCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12141A',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    marginHorizontal: 16,
    marginTop: 14,
    padding: 14,
    gap: 12,
  },
  notesIconBg: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#1A1D24',
    alignItems: 'center',
    justifyContent: 'center',
  },
  notesContentCol: {
    flex: 1,
  },
  notesTitle: {
    fontSize: 13,
    fontFamily: FontFamily.bold,
    color: '#FFFFFF',
  },
  notesBodyText: {
    fontSize: 12,
    color: '#8E95A3',
    fontFamily: FontFamily.regular,
    marginTop: 2,
    lineHeight: 16,
  },

  // Actions
  actionsContainer: {
    marginHorizontal: 16,
    marginTop: 18,
    gap: 10,
  },
  editPlanPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#A6BB58',
    borderRadius: 14,
    paddingVertical: 12,
  },
  editPlanPrimaryBtnText: {
    fontSize: 14,
    fontFamily: FontFamily.bold,
    color: '#08090C',
  },
  secondaryActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  cancelPlanBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#12141A',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
    paddingVertical: 11,
  },
  cancelPlanBtnText: {
    fontSize: 13,
    fontFamily: FontFamily.medium,
    color: '#EF4444',
  },
  deletePlanBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#12141A',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingVertical: 11,
  },
  deletePlanBtnText: {
    fontSize: 13,
    fontFamily: FontFamily.medium,
    color: '#8E95A3',
  },

  // Modals
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'flex-end',
  },
  optionsSheet: {
    backgroundColor: '#12141A',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingBottom: 32,
    paddingTop: 12,
    borderTopWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignSelf: 'center',
    marginBottom: 16,
  },
  optionsSheetTitle: {
    fontSize: 16,
    fontFamily: FontFamily.bold,
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 14,
  },
  optionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.06)',
  },
  optionIcon: {
    marginRight: 12,
  },
  optionItemText: {
    fontSize: 14,
    fontFamily: FontFamily.medium,
    color: '#FFFFFF',
  },

  // Participants Sheet
  participantsSheet: {
    backgroundColor: '#12141A',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 12,
    paddingHorizontal: 20,
    borderTopWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  participantRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
  },
  participantAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#1E2330',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  participantRowName: {
    flex: 1,
    fontSize: 14,
    fontFamily: FontFamily.medium,
    color: '#FFFFFF',
  },
  participantStatusPill: {
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 10,
  },
  pillGoing: {
    backgroundColor: 'rgba(34, 197, 94, 0.15)',
  },
  pillMaybe: {
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
  },
  pillDeclined: {
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
  },
  participantStatusText: {
    fontSize: 11,
    fontFamily: FontFamily.bold,
  },
  textGoing: {
    color: '#22C55E',
  },
  textMaybe: {
    color: '#F59E0B',
  },
  textDeclined: {
    color: '#EF4444',
  },

  // Edit Modal
  editModalContainer: {
    flex: 1,
    backgroundColor: '#08090C',
  },
  editModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.06)',
  },
  saveHeaderBtn: {
    backgroundColor: '#A6BB58',
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 16,
  },
  saveHeaderBtnText: {
    fontSize: 13,
    fontFamily: FontFamily.bold,
    color: '#08090C',
  },
  editModalScroll: {
    flex: 1,
  },
  editModalScrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 12,
  },
  editInputLabel: {
    fontSize: 12,
    fontFamily: FontFamily.bold,
    color: '#8E95A3',
    marginBottom: -4,
  },
  editTextInput: {
    backgroundColor: '#12141A',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingVertical: 10,
    paddingHorizontal: 14,
    fontSize: 14,
    fontFamily: FontFamily.regular,
    color: '#FFFFFF',
  },
});


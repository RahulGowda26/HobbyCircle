// PlanSomethingModal — Core Product Workflow
// Transforms a connection into an organized real-world hobby plan in under 60s.
// Strict compliance with Phase 4 final corrections:
// - 1-to-1 & small group support
// - Period-level availability ("Saturday evening — everyone is available")
// - Partner acceptance happens before final turf booking
// - Confirmation says "Invitation sent" / "Waiting for [Name]"
// - Established primary purple CTA

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontFamily, FontSize, Spacing, BorderRadius, Shadows } from '../../theme';
import { Button, Avatar, Chip, AppAlert } from '../ui';
import { PlanService, type PlanningContext, type AvailabilityPeriodSlot } from '../../services/plan.service';
import { getHobbyImageUrl, getAvatarImageUrl } from '../../constants/images';
import type { ProfileRow, HobbyRow, ActivityWithDetails } from '../../types/database';
import type { RewardPartner } from '../../types/rewards';

export interface PlanSomethingModalProps {
  visible: boolean;
  targetUser: {
    id: string;
    first_name: string;
    avatar_url?: string | null;
  } | null;
  connectionId?: string | null;
  currentUserId: string;
  onClose: () => void;
  onPlanCreated?: (activity: ActivityWithDetails) => void;
  onViewActivity?: (activity: ActivityWithDetails) => void;
}

const BOOKABLE_SPORTS = ['badminton', 'football', 'tennis', 'cricket', 'volleyball', 'table tennis'];

// Local lookup only; the database still compares the persisted activity fields
// before accepting a duplicate-key response. Never persist the raw form data.
function planAttemptFingerprint(value: string): string {
  let first = 2166136261;
  let second = 2246822519;
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    first = Math.imul(first ^ code, 16777619);
    second = Math.imul(second ^ (code + index), 3266489917);
  }
  return `${(first >>> 0).toString(16)}${(second >>> 0).toString(16)}`;
}

export function PlanSomethingModal({
  visible,
  targetUser,
  connectionId,
  currentUserId,
  onClose,
  onPlanCreated,
  onViewActivity,
}: PlanSomethingModalProps) {
  // Context state
  const [isLoading, setIsLoading] = useState(true);
  const [context, setContext] = useState<PlanningContext | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Form state
  const [selectedHobby, setSelectedHobby] = useState<HobbyRow | null>(null);
  const [additionalParticipants, setAdditionalParticipants] = useState<ProfileRow[]>([]);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<AvailabilityPeriodSlot | null>(null);
  const [selectedHour, setSelectedHour] = useState<number>(18);
  const [selectedMinute, setSelectedMinute] = useState<number>(0);
  const [durationHours, setDurationHours] = useState<number>(1);
  type WhereChoice = 'decide_later' | 'turf' | 'place' | 'custom';
  const [whereChoice, setWhereChoice] = useState<WhereChoice>('decide_later');
  const [selectedVenue, setSelectedVenue] = useState<RewardPartner | null>(null);
  const [selectedPlace, setSelectedPlace] = useState<{ name: string; area: string } | null>(null);
  const [customLocation, setCustomLocation] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  // Submission state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdActivity, setCreatedActivity] = useState<ActivityWithDetails | null>(null);
  const [failedInviteeIds, setFailedInviteeIds] = useState<string[]>([]);
  const creationAttemptRef = useRef<{ signature: string; requestId: string } | null>(null);
  const submissionLockRef = useRef(false);

  // Load planning context when modal becomes visible
  const loadContext = useCallback(async () => {
    if (!targetUser?.id || !currentUserId) return;
    setIsLoading(true);
    setErrorMessage(null);
    setCreatedActivity(null);
    setFailedInviteeIds([]);

    try {
      const data = await PlanService.getPlanningContext(currentUserId, targetUser.id);
      setContext(data);

      // 1. Auto-select hobby: if exactly 1 shared, default to it; else if shared exist, pick first
      if (data.sharedHobbies.length > 0) {
        setSelectedHobby(data.sharedHobbies[0]);
      } else if (data.allHostHobbies.length > 0) {
        setSelectedHobby(data.allHostHobbies[0]);
      }

      // 2. Auto-select availability: default to the first mutual overlap period if available
      if (data.availabilitySlots.length > 0) {
        const firstMutual = data.availabilitySlots.find((s) => s.isOverlap) || data.availabilitySlots[0];
        setSelectedSlot(firstMutual);
        setSelectedHour(firstMutual.defaultHour);
      }

      // 3. Where is optional — defaults to 'decide_later' so user is never blocked or forced to pick
      setWhereChoice('decide_later');
      setSelectedVenue(null);
      setSelectedPlace(null);
      setCustomLocation('');
    } catch (err: any) {
      console.warn('[PlanSomethingModal] load error:', err);
      setErrorMessage(err?.message || 'Could not load shared planning context.');
    } finally {
      setIsLoading(false);
    }
  }, [targetUser?.id, currentUserId]);

  useEffect(() => {
    if (visible) {
      loadContext();
    } else {
      // Reset form
      setCreatedActivity(null);
      setAdditionalParticipants([]);
      setIsPickerOpen(false);
    }
  }, [visible, loadContext]);

  // Is bookable sport?
  const isBookableSport = useMemo(() => {
    if (!selectedHobby?.name) return false;
    return BOOKABLE_SPORTS.includes(selectedHobby.name.toLowerCase().trim());
  }, [selectedHobby?.name]);

  // Dynamic Where label
  const whereDisplay = useMemo(() => {
    if (whereChoice === 'decide_later') return 'Decide later';
    if (whereChoice === 'turf' && selectedVenue) return selectedVenue.venue_name;
    if (whereChoice === 'place' && (selectedPlace || selectedVenue)) return selectedPlace?.name || selectedVenue?.venue_name || 'Decide later';
    if (whereChoice === 'custom' && customLocation.trim()) return customLocation.trim();
    return 'Decide later';
  }, [whereChoice, selectedVenue, selectedPlace, customLocation]);

  // Toggle small-group participant
  const toggleParticipant = (person: ProfileRow) => {
    setAdditionalParticipants((prev) => {
      const exists = prev.some((p) => p.id === person.id);
      if (exists) {
        return prev.filter((p) => p.id !== person.id);
      } else {
        if (prev.length >= 6) {
          AppAlert.alert('Group Size Limit', 'Small-group planning is limited to 8 participants total.');
          return prev;
        }
        return [...prev, person];
      }
    });
  };

  // Compute final scheduled date
  const finalScheduledDate = useMemo(() => {
    if (!selectedSlot) return new Date();
    const d = new Date(selectedSlot.date);
    d.setHours(selectedHour, selectedMinute, 0, 0);
    return d;
  }, [selectedSlot, selectedHour, selectedMinute]);

  // Submit plan & send invitation
  const handleSendInvite = async () => {
    if (!selectedHobby || !context?.targetUser) return;

    let loc = 'Decide later';
    let venuePartnerId: string | null = null;

    if (whereChoice === 'turf' && selectedVenue) {
      loc = selectedVenue.venue_name;
      venuePartnerId = selectedVenue.id || null;
    } else if (whereChoice === 'place' && (selectedPlace || selectedVenue)) {
      loc = selectedPlace?.name || selectedVenue?.venue_name || 'Selected Place';
      venuePartnerId = selectedVenue?.id || null;
    } else if (whereChoice === 'custom' && customLocation.trim()) {
      loc = customLocation.trim();
    } else {
      loc = 'Decide later';
    }

    if (submissionLockRef.current) return;

    // Keep one persisted key for this exact form submission across uncertain
    // failures, including app restarts. Editing an input starts a new attempt.
    const attemptSignature = JSON.stringify([
      currentUserId,
      context.targetUser.id,
      context.targetUser.first_name,
      additionalParticipants.map((person) => person.id),
      selectedHobby.id,
      selectedHobby.name,
      finalScheduledDate.toISOString(),
      durationHours,
      loc,
      venuePartnerId,
      notes.trim(),
    ]);
    const fingerprint = planAttemptFingerprint(attemptSignature);
    const storageKey = `plan-create-attempt:${currentUserId}`;
    submissionLockRef.current = true;
    setIsSubmitting(true);
    try {
      if (creationAttemptRef.current?.signature !== attemptSignature) {
        let storedAttempts: Record<string, string> = {};
        const rawAttempt = await AsyncStorage.getItem(storageKey);
        if (rawAttempt) {
          try {
            const parsed = JSON.parse(rawAttempt);
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
              storedAttempts = parsed;
            }
          } catch {
            storedAttempts = {};
          }
        }

        const randomPart = () => Math.random().toString(36).slice(2);
        const requestId = storedAttempts[fingerprint]
          ? storedAttempts[fingerprint]
          : `${Date.now().toString(36)}-${randomPart()}-${randomPart()}`;
        storedAttempts[fingerprint] = requestId;
        await AsyncStorage.setItem(storageKey, JSON.stringify(storedAttempts));
        creationAttemptRef.current = { signature: attemptSignature, requestId };
      }
      const creationRequestId = creationAttemptRef.current.requestId;
      const result = await PlanService.createPlan({
        hostId: currentUserId,
        creationRequestId,
        targetUser: context.targetUser,
        additionalParticipants,
        hobbyId: selectedHobby.id,
        hobbyName: selectedHobby.name,
        scheduledAt: finalScheduledDate,
        durationHours,
        locationName: loc,
        venuePartnerId,
        customNotes: notes.trim() || undefined,
        connectionId,
      });

      setCreatedActivity(result.activity);
      setFailedInviteeIds(result.failedInviteeIds);
      try {
        const rawAttempts = await AsyncStorage.getItem(storageKey);
        if (rawAttempts) {
          const storedAttempts = JSON.parse(rawAttempts) as Record<string, string>;
          if (storedAttempts[fingerprint] === creationRequestId) {
            delete storedAttempts[fingerprint];
            if (Object.keys(storedAttempts).length === 0) {
              await AsyncStorage.removeItem(storageKey);
            } else {
              await AsyncStorage.setItem(storageKey, JSON.stringify(storedAttempts));
            }
          }
        }
      } catch {
        // Local cleanup failure must not turn a saved activity into a failure.
      }
      creationAttemptRef.current = null;
      try {
        onPlanCreated?.(result.activity);
      } catch (callbackError) {
        // The plan and invitation processing have already completed; a
        // consumer callback failure must not misreport creation as failed.
        console.warn('[PlanSomethingModal] post-create callback warning:', callbackError);
      }
    } catch (err: any) {
      console.warn('[PlanSomethingModal] submit error:', err);
      AppAlert.alert('Unable to Send Plan', err?.message || 'Failed to schedule plan. Please try again.');
    } finally {
      submissionLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleRetryInvitations = async () => {
    if (!createdActivity || failedInviteeIds.length === 0) return;
    try {
      setIsSubmitting(true);
      const stillFailed = await PlanService.retryActivityInvitations(
        createdActivity.id,
        failedInviteeIds
      );
      setFailedInviteeIds(stillFailed);
      if (stillFailed.length > 0) {
        AppAlert.alert(
          'Some Invitations Still Need Attention',
          `${stillFailed.length} invitation(s) could not be confirmed. You can retry again or invite those people from the activity.`
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.safeArea}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.closeButton}
            onPress={onClose}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Ionicons name="close" size={24} color={Colors.neutral.charcoal} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Plan Something</Text>
          <View style={{ width: 40 }} />
        </View>

        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#F5F7FA" />
            <Text style={styles.loadingText}>Finding shared hobbies & times...</Text>
          </View>
        ) : errorMessage ? (
          <View style={styles.errorContainer}>
            <Ionicons name="alert-circle-outline" size={40} color={Colors.semantic.error} />
            <Text style={styles.errorTitle}>Unable to Start Planning</Text>
            <Text style={styles.errorSubtitle}>{errorMessage}</Text>
            <Button title="Try Again" variant="primary" size="sm" onPress={loadContext} style={{ marginTop: 12 }} />
          </View>
        ) : createdActivity ? (
          /* ================================================================= */
          /* SENT STATE — "Invitation sent / Waiting for [Name]"               */
          /* ================================================================= */
          <View style={styles.sentContainer}>
            <View style={styles.sentIconCircle}>
              <Ionicons name="mail-outline" size={40} color="#F5F7FA" />
            </View>
            <Text style={styles.sentTitle}>
              {failedInviteeIds.length > 0 ? 'Plan created' : 'Invitation sent!'}
            </Text>
            <Text style={styles.sentSubtitle}>
              {failedInviteeIds.length > 0
                ? `The activity was created. ${failedInviteeIds.length} invitation(s) could not be confirmed yet.`
                : `Waiting for ${context?.targetUser.first_name || 'your friend'} to accept your invitation.`}
            </Text>
            {failedInviteeIds.length > 0 && (
              <View style={styles.sentTurfNotice}>
                <Text style={styles.sentTurfNoticeText}>
                  Failed invitation(s): {[context?.targetUser, ...additionalParticipants]
                    .filter((person) => person && failedInviteeIds.includes(person.id))
                    .map((person) => person!.first_name)
                    .join(', ') || 'Some participants'}
                </Text>
              </View>
            )}

            <View style={styles.sentSummaryCard}>
              <View style={styles.sentSummaryRow}>
                <Ionicons name="calendar-outline" size={18} color="#087BFF" />
                <Text style={styles.sentSummaryText}>
                  {finalScheduledDate.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })} at{' '}
                  {finalScheduledDate.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                </Text>
              </View>
              <View style={styles.sentSummaryRow}>
                <Ionicons name="location-outline" size={18} color="#087BFF" />
                <Text style={styles.sentSummaryText} numberOfLines={1}>
                  Where: {whereDisplay}
                </Text>
              </View>
              {whereChoice === 'decide_later' ? (
                <View style={styles.sentTurfNotice}>
                  <Ionicons name="information-circle-outline" size={15} color={Colors.neutral.gray600} />
                  <Text style={styles.sentTurfNoticeText}>
                    Where: Decide later. You and participants can agree on a place or book a court later.
                  </Text>
                </View>
              ) : isBookableSport && selectedVenue ? (
                <View style={styles.sentTurfNotice}>
                  <Ionicons name="information-circle-outline" size={15} color={Colors.neutral.gray600} />
                  <Text style={styles.sentTurfNoticeText}>
                    Court booking at {selectedVenue.venue_name} unlocks once{' '}
                    {context?.targetUser.first_name || 'your friend'} accepts.
                  </Text>
                </View>
              ) : null}
            </View>

            <View style={styles.sentActionCol}>
              {failedInviteeIds.length > 0 && (
                <Button
                  title={isSubmitting ? 'Retrying…' : 'Retry Invitations'}
                  variant="primary"
                  size="lg"
                  onPress={handleRetryInvitations}
                  disabled={isSubmitting}
                  style={{ marginBottom: 10, width: '100%' }}
                />
              )}
              {onViewActivity && (
                <Button
                  title="View Activity"
                  variant="primary"
                  size="lg"
                  onPress={() => {
                    onClose();
                    onViewActivity(createdActivity);
                  }}
                  style={{ marginBottom: 10, width: '100%' }}
                />
              )}
              <Button
                title="Done"
                variant="outline"
                size="md"
                onPress={onClose}
                style={{ width: '100%' }}
              />
            </View>
          </View>
        ) : (
          /* ================================================================= */
          /* PLANNING FORM                                                     */
          /* ================================================================= */
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* 1. Target Connection Card */}
            <View style={styles.connectionCard}>
              <Avatar
                source={
                  context?.targetUser.avatar_url
                    ? { uri: context.targetUser.avatar_url }
                    : { uri: getAvatarImageUrl(context?.targetUser.first_name) }
                }
                name={context?.targetUser.first_name || 'Friend'}
                size={48}
              />
              <View style={styles.connectionTextCol}>
                <Text style={styles.connectionPrompt}>Planning a session with</Text>
                <Text style={styles.connectionName}>{context?.targetUser.first_name}</Text>
              </View>
            </View>

            {/* 2. Step: Shared Hobby */}
            <View style={styles.sectionBlock}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>Shared Hobby</Text>
                {context && context.sharedHobbies.length === 1 && (
                  <View style={styles.sharedBadge}>
                    <Ionicons name="checkmark-circle" size={13} color={Colors.brand.green} />
                    <Text style={styles.sharedBadgeText}>You both play</Text>
                  </View>
                )}
              </View>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hobbyRow}>
                {(context?.sharedHobbies.length ? context.sharedHobbies : context?.allHostHobbies || []).map((h) => {
                  const isSelected = selectedHobby?.id === h.id;
                  const isMutual = context?.sharedHobbies.some((sh) => sh.id === h.id);
                  return (
                    <TouchableOpacity
                      key={h.id}
                      style={[styles.hobbyChip, isSelected && styles.hobbyChipSelected]}
                      onPress={() => setSelectedHobby(h)}
                      activeOpacity={0.8}
                    >
                      <Image
                        source={{ uri: getHobbyImageUrl(h.name) }}
                        style={styles.hobbyChipThumb}
                      />
                      <Text style={[styles.hobbyChipText, isSelected && styles.hobbyChipTextSelected]}>
                        {h.name}
                      </Text>
                      {isMutual && (
                        <View style={styles.mutualDot} />
                      )}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>

            {/* 3. Step: Participants (1-to-1 + Small Group) */}
            <View style={styles.sectionBlock}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>Participants</Text>
                <Text style={styles.participantCountText}>
                  {2 + additionalParticipants.length} people
                </Text>
              </View>

              <View style={styles.participantAvatarsRow}>
                {/* Host */}
                <View style={styles.participantItem}>
                  <Avatar
                    source={
                      context?.currentUser.avatar_url
                        ? { uri: context.currentUser.avatar_url }
                        : { uri: getAvatarImageUrl(context?.currentUser.first_name) }
                    }
                    name={context?.currentUser.first_name || 'You'}
                    size={42}
                  />
                  <Text style={styles.participantName} numberOfLines={1}>You (Host)</Text>
                </View>

                {/* Target User */}
                <View style={styles.participantItem}>
                  <Avatar
                    source={
                      context?.targetUser.avatar_url
                        ? { uri: context.targetUser.avatar_url }
                        : { uri: getAvatarImageUrl(context?.targetUser.first_name) }
                    }
                    name={context?.targetUser.first_name || 'Friend'}
                    size={42}
                  />
                  <Text style={styles.participantName} numberOfLines={1}>{context?.targetUser.first_name}</Text>
                </View>

                {/* Additional Participants */}
                {additionalParticipants.map((p) => (
                  <TouchableOpacity
                    key={p.id}
                    style={styles.participantItem}
                    onPress={() => toggleParticipant(p)}
                    activeOpacity={0.8}
                  >
                    <Avatar
                      source={
                        p.avatar_url ? { uri: p.avatar_url } : { uri: getAvatarImageUrl(p.first_name) }
                      }
                      name={p.first_name}
                      size={42}
                    />
                    <Text style={styles.participantName} numberOfLines={1}>{p.first_name}</Text>
                    <View style={styles.removeParticipantBadge}>
                      <Ionicons name="close" size={10} color={Colors.neutral.white} />
                    </View>
                  </TouchableOpacity>
                ))}

                {/* Add People Button */}
                {context && context.eligibleConnections.length > 0 && (
                  <TouchableOpacity
                    style={styles.addParticipantBtn}
                    onPress={() => setIsPickerOpen(!isPickerOpen)}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="add" size={20} color="#F5F7FA" />
                    <Text style={styles.addParticipantText}>+ Add</Text>
                  </TouchableOpacity>
                )}
              </View>

              {/* Expandable small-group connection picker */}
              {isPickerOpen && (
                <View style={styles.pickerBox}>
                  <Text style={styles.pickerTitle}>Add other connections</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pickerList}>
                    {context?.eligibleConnections.map((person) => {
                      const isAdded = additionalParticipants.some((p) => p.id === person.id);
                      return (
                        <TouchableOpacity
                          key={person.id}
                          style={[styles.pickerItem, isAdded && styles.pickerItemSelected]}
                          onPress={() => toggleParticipant(person)}
                        >
                          <Avatar
                            source={
                              person.avatar_url
                                ? { uri: person.avatar_url }
                                : { uri: getAvatarImageUrl(person.first_name) }
                            }
                            name={person.first_name}
                            size={36}
                          />
                          <Text style={styles.pickerName} numberOfLines={1}>{person.first_name}</Text>
                          {isAdded && (
                            <View style={styles.addedBadge}>
                              <Ionicons name="checkmark" size={10} color={Colors.neutral.white} />
                            </View>
                          )}
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              )}
            </View>

            {/* 4. Step: Shared Availability (Period-Level) */}
            <View style={styles.sectionBlock}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>When</Text>
                <Text style={styles.sectionHelper}>Period overlap</Text>
              </View>

              {context && context.availabilitySlots.length > 0 ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.slotsRow}>
                  {context.availabilitySlots.slice(0, 8).map((slot) => {
                    const isSelected = selectedSlot?.id === slot.id;
                    return (
                      <TouchableOpacity
                        key={slot.id}
                        style={[
                          styles.slotCard,
                          isSelected && styles.slotCardSelected,
                          slot.isOverlap && styles.slotCardOverlap,
                        ]}
                        onPress={() => {
                          setSelectedSlot(slot);
                          setSelectedHour(slot.defaultHour);
                        }}
                        activeOpacity={0.8}
                      >
                        <View style={styles.slotTopRow}>
                          <Text style={[styles.slotDateText, isSelected && styles.slotDateTextSelected]}>
                            {slot.dateLabel}
                          </Text>
                          {slot.isOverlap && (
                            <View style={styles.overlapPill}>
                              <Ionicons name="sparkles" size={10} color={Colors.brand.green} />
                              <Text style={styles.overlapPillText}>Mutual</Text>
                            </View>
                          )}
                        </View>
                        <Text style={[styles.slotPeriodText, isSelected && styles.slotPeriodTextSelected]}>
                          {slot.period.charAt(0).toUpperCase() + slot.period.slice(1)}
                        </Text>
                        <Text style={styles.slotDescText} numberOfLines={1}>
                          {slot.description}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              ) : (
                <Text style={styles.emptySlotText}>No recurring availability found. Pick a time below.</Text>
              )}

              {/* Concrete Time Selection */}
              <View style={styles.timeChipsRow}>
                <Text style={styles.timeRowLabel}>Start time:</Text>
                {[
                  { label: '7:00 AM', h: 7, m: 0 },
                  { label: '9:00 AM', h: 9, m: 0 },
                  { label: '4:30 PM', h: 16, m: 30 },
                  { label: '6:30 PM', h: 18, m: 30 },
                  { label: '8:00 PM', h: 20, m: 0 },
                ].map((t) => {
                  const isTimeSelected = selectedHour === t.h && selectedMinute === t.m;
                  return (
                    <TouchableOpacity
                      key={t.label}
                      style={[styles.timeChip, isTimeSelected && styles.timeChipSelected]}
                      onPress={() => {
                        setSelectedHour(t.h);
                        setSelectedMinute(t.m);
                      }}
                    >
                      <Text style={[styles.timeChipText, isTimeSelected && styles.timeChipTextSelected]}>
                        {t.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* 5. Step: Venue / Location (OPTIONAL) */}
            <View style={styles.sectionBlock}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>Where to Play</Text>
                <Text style={styles.sectionHelper}>Optional · Decide now or later</Text>
              </View>

              {/* 4 Practical Choices Tabs */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.whereTabsScroll}
              >
                {[
                  { key: 'decide_later', label: 'Decide Later', icon: 'time-outline' },
                  { key: 'turf', label: 'Book a Turf', icon: 'football-outline' },
                  { key: 'place', label: 'Choose a Place', icon: 'business-outline' },
                  { key: 'custom', label: 'Add Location', icon: 'location-outline' },
                ].map((tab) => {
                  const isTabActive = whereChoice === tab.key;
                  return (
                    <TouchableOpacity
                      key={tab.key}
                      style={[styles.whereTabPill, isTabActive && styles.whereTabPillActive]}
                      onPress={() => {
                        setWhereChoice(tab.key as any);
                        if (tab.key === 'decide_later') {
                          setSelectedVenue(null);
                          setSelectedPlace(null);
                        } else if (tab.key === 'turf' && context?.turfVenues.length && !selectedVenue) {
                          setSelectedVenue(context.turfVenues[0]);
                          setSelectedPlace(null);
                        }
                      }}
                      activeOpacity={0.8}
                    >
                      <Ionicons
                        name={tab.icon as any}
                        size={14}
                        color={isTabActive ? '#F5F7FA' : Colors.neutral.gray600}
                        style={{ marginRight: 6 }}
                      />
                      <Text style={[styles.whereTabText, isTabActive && styles.whereTabTextActive]}>
                        {tab.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {/* Tab 1: Decide Later */}
              {whereChoice === 'decide_later' && (
                <View style={styles.decideLaterBox}>
                  <View style={styles.decideLaterIconCircle}>
                    <Ionicons name="time-outline" size={22} color="#F5F7FA" />
                  </View>
                  <View style={{ flex: 1, marginLeft: Spacing[3] }}>
                    <Text style={styles.decideLaterTitle}>Where: Decide later</Text>
                    <Text style={styles.decideLaterSubtitle}>
                      No venue required right now. You and participants can pick a spot or book a court later once everyone confirms.
                    </Text>
                  </View>
                </View>
              )}

              {/* Tab 2: Book a Turf / Court */}
              {whereChoice === 'turf' && (
                <View>
                  {context && context.turfVenues.length > 0 ? (
                    <View style={styles.turfList}>
                      {context.turfVenues.slice(0, 3).map((partner) => {
                        const isVenueSelected = selectedVenue?.id === partner.id;
                        return (
                          <TouchableOpacity
                            key={partner.id}
                            style={[styles.turfCard, isVenueSelected && styles.turfCardSelected]}
                            onPress={() => {
                              setSelectedVenue(partner);
                              setSelectedPlace(null);
                            }}
                            activeOpacity={0.85}
                          >
                            <Image
                              source={{ uri: partner.photos?.[0] || getHobbyImageUrl(selectedHobby?.name) }}
                              style={styles.turfThumb}
                            />
                            <View style={styles.turfInfo}>
                              <Text style={styles.turfTitle} numberOfLines={1}>{partner.venue_name}</Text>
                              <Text style={styles.turfMeta}>{partner.address || 'Bengaluru'}</Text>
                              <Text style={styles.turfPrice}>Courts available · Book after acceptance</Text>
                            </View>
                            <Ionicons
                              name={isVenueSelected ? 'radio-button-on' : 'radio-button-off'}
                              size={20}
                              color={isVenueSelected ? '#F5F7FA' : Colors.neutral.gray400}
                            />
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  ) : (
                    <Text style={styles.emptySlotText}>No partner turfs nearby for this hobby. Use Add Location below.</Text>
                  )}
                </View>
              )}

              {/* Tab 3: Choose a Place */}
              {whereChoice === 'place' && (
                <View style={styles.placeList}>
                  {[
                    { name: 'Cubbon Park Grounds', area: 'Central Bengaluru · Public Park' },
                    { name: 'Kanteerava Sports Hub', area: 'Sampangi Rama Nagara · Sports Complex' },
                    { name: 'Agara Lake Sports Ground', area: 'HSR Layout · Community Ground' },
                    { name: 'Indiranagar Club Arena', area: 'Indiranagar · Sports Hub' },
                  ].map((p) => {
                    const isSelected = selectedPlace?.name === p.name;
                    return (
                      <TouchableOpacity
                        key={p.name}
                        style={[styles.placeCard, isSelected && styles.placeCardSelected]}
                        onPress={() => {
                          setSelectedPlace(p);
                          setSelectedVenue(null);
                        }}
                        activeOpacity={0.85}
                      >
                        <Ionicons
                          name="location"
                          size={18}
                          color={isSelected ? '#F5F7FA' : Colors.neutral.gray500}
                          style={{ marginRight: 8 }}
                        />
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.placeName, isSelected && styles.placeNameSelected]}>
                            {p.name}
                          </Text>
                          <Text style={styles.placeMeta}>{p.area}</Text>
                        </View>
                        <Ionicons
                          name={isSelected ? 'radio-button-on' : 'radio-button-off'}
                          size={18}
                          color={isSelected ? '#F5F7FA' : Colors.neutral.gray400}
                        />
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}

              {/* Tab 4: Add Location */}
              {whereChoice === 'custom' && (
                <View style={styles.locationInputBox}>
                  <Ionicons name="location-outline" size={18} color={Colors.neutral.gray500} style={{ marginRight: 8 }} />
                  <TextInput
                    style={styles.locationInput}
                    placeholder="Enter meetup spot (e.g. Society clubhouse, Cubbon park gate 2)"
                    placeholderTextColor={Colors.neutral.gray400}
                    value={customLocation}
                    onChangeText={(txt) => setCustomLocation(txt)}
                  />
                  {customLocation.length > 0 && (
                    <TouchableOpacity onPress={() => setCustomLocation('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                      <Ionicons name="close-circle" size={16} color={Colors.neutral.gray400} />
                    </TouchableOpacity>
                  )}
                </View>
              )}
            </View>

            {/* 6. Review Summary & CTA */}
            <View style={styles.reviewCard}>
              <View style={styles.reviewHeader}>
                <Ionicons name="document-text-outline" size={16} color="#087BFF" />
                <Text style={styles.reviewTitle}>Plan Summary</Text>
              </View>
              <Text style={styles.reviewDetail}>
                • {selectedHobby?.name || 'Hobby'} with {context?.targetUser.first_name}
                {additionalParticipants.length > 0 ? ` and ${additionalParticipants.length} others` : ''}
              </Text>
              <Text style={styles.reviewDetail}>
                • {finalScheduledDate.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}{' '}
                at {finalScheduledDate.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
              </Text>
              <Text style={styles.reviewDetail}>
                • Where: {whereDisplay}
              </Text>
              {whereChoice === 'turf' && selectedVenue && (
                <Text style={styles.reviewTurfNote}>
                  🛡️ Court hold & payment can be finalized once {context?.targetUser.first_name} confirms.
                </Text>
              )}
              {whereChoice === 'decide_later' && (
                <Text style={styles.reviewTurfNote}>
                  💡 Location can be finalized or a court booked later once participants accept.
                </Text>
              )}
            </View>
          </ScrollView>
        )}

        {/* Footer CTA */}
        {!isLoading && !errorMessage && !createdActivity && (
          <View style={styles.footer}>
            <Button
              title="Send Invitation"
              variant="primary"
              size="lg"
              isLoading={isSubmitting}
              onPress={handleSendInvite}
              style={{ width: '100%' }}
            />
          </View>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.neutral.offWhite,
  },
  header: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing[4],
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.neutral.gray200,
    backgroundColor: Colors.surface.card,
  },
  closeButton: {
    padding: Spacing[1],
  },
  headerTitle: {
    fontSize: FontSize.lg,
    fontFamily: FontFamily.bold,
    color: Colors.neutral.charcoal,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing[6],
  },
  loadingText: {
    marginTop: Spacing[3],
    fontSize: FontSize.md,
    fontFamily: FontFamily.medium,
    color: Colors.neutral.gray500,
  },
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing[6],
  },
  errorTitle: {
    fontSize: FontSize.lg,
    fontFamily: FontFamily.bold,
    color: Colors.neutral.charcoal,
    marginTop: Spacing[2],
  },
  errorSubtitle: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.neutral.gray500,
    textAlign: 'center',
    marginTop: Spacing[1],
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing[4],
    paddingBottom: Spacing[10],
  },
  connectionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface.card,
    borderRadius: BorderRadius.lg,
    padding: Spacing[3.5],
    borderWidth: 1,
    borderColor: Colors.neutral.gray200,
    marginBottom: Spacing[5],
  },
  connectionTextCol: {
    marginLeft: Spacing[3],
  },
  connectionPrompt: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.medium,
    color: Colors.neutral.gray500,
  },
  connectionName: {
    fontSize: FontSize.md,
    fontFamily: FontFamily.bold,
    color: Colors.neutral.charcoal,
    marginTop: 1,
  },
  sectionBlock: {
    marginBottom: Spacing[5],
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing[2.5],
  },
  sectionTitle: {
    fontSize: FontSize.md,
    fontFamily: FontFamily.bold,
    color: Colors.neutral.charcoal,
  },
  sectionHelper: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.medium,
    color: Colors.neutral.gray500,
  },
  sharedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: BorderRadius.full,
    gap: 4,
  },
  sharedBadgeText: {
    fontSize: 11,
    fontFamily: FontFamily.medium,
    color: Colors.brand.green,
  },
  hobbyRow: {
    gap: Spacing[2.5],
    paddingVertical: 2,
  },
  hobbyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface.card,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Colors.neutral.gray200,
    gap: 8,
  },
  hobbyChipSelected: {
    backgroundColor: '#252A33',
    borderColor: '#303A49',
  },
  hobbyChipThumb: {
    width: 22,
    height: 22,
    borderRadius: 11,
  },
  hobbyChipText: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.medium,
    color: Colors.neutral.charcoal,
  },
  hobbyChipTextSelected: {
    color: '#F5F7FA',
    fontFamily: FontFamily.bold,
  },
  mutualDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.brand.green,
  },
  participantCountText: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.medium,
    color: Colors.neutral.gray500,
  },
  participantAvatarsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing[3],
  },
  participantItem: {
    alignItems: 'center',
    width: 58,
    position: 'relative',
  },
  participantName: {
    fontSize: 11,
    fontFamily: FontFamily.medium,
    color: Colors.neutral.charcoal,
    marginTop: 4,
    textAlign: 'center',
  },
  removeParticipantBadge: {
    position: 'absolute',
    top: -2,
    right: 6,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: Colors.neutral.gray600,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addParticipantBtn: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 1.5,
    borderColor: '#303A49',
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#252A33',
  },
  addParticipantText: {
    fontSize: 10,
    fontFamily: FontFamily.medium,
    color: '#F5F7FA',
    marginTop: 1,
  },
  pickerBox: {
    marginTop: Spacing[3],
    backgroundColor: Colors.surface.card,
    borderRadius: BorderRadius.md,
    padding: Spacing[3],
    borderWidth: 1,
    borderColor: Colors.neutral.gray200,
  },
  pickerTitle: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.bold,
    color: Colors.neutral.gray500,
    marginBottom: Spacing[2],
  },
  pickerList: {
    gap: Spacing[3],
  },
  pickerItem: {
    alignItems: 'center',
    width: 54,
    position: 'relative',
  },
  pickerItemSelected: {
    opacity: 0.6,
  },
  pickerName: {
    fontSize: 10,
    fontFamily: FontFamily.medium,
    color: Colors.neutral.charcoal,
    marginTop: 3,
    textAlign: 'center',
  },
  addedBadge: {
    position: 'absolute',
    top: -2,
    right: 4,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: Colors.brand.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotsRow: {
    gap: Spacing[2.5],
    paddingVertical: 2,
  },
  slotCard: {
    width: 128,
    padding: Spacing[3],
    backgroundColor: Colors.surface.card,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.neutral.gray200,
  },
  slotCardSelected: {
    borderColor: '#303A49',
    backgroundColor: '#252A33',
  },
  slotCardOverlap: {
    borderColor: 'rgba(16, 185, 129, 0.3)',
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
  },
  slotTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  slotDateText: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.bold,
    color: Colors.neutral.charcoal,
  },
  slotDateTextSelected: {
    color: '#F5F7FA',
  },
  overlapPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.2)',
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: 4,
    gap: 2,
  },
  overlapPillText: {
    fontSize: 9,
    fontFamily: FontFamily.bold,
    color: Colors.brand.green,
  },
  slotPeriodText: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.bold,
    color: Colors.neutral.charcoal,
    marginBottom: 2,
  },
  slotPeriodTextSelected: {
    color: '#F5F7FA',
  },
  slotDescText: {
    fontSize: 10,
    fontFamily: FontFamily.regular,
    color: Colors.neutral.gray500,
  },
  emptySlotText: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.neutral.gray500,
  },
  timeChipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: Spacing[3],
  },
  timeRowLabel: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.medium,
    color: Colors.neutral.gray500,
  },
  timeChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: BorderRadius.sm,
    backgroundColor: Colors.surface.card,
    borderWidth: 1,
    borderColor: Colors.neutral.gray200,
  },
  timeChipSelected: {
    backgroundColor: '#252A33',
    borderColor: '#303A49',
  },
  timeChipText: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.medium,
    color: Colors.neutral.charcoal,
  },
  timeChipTextSelected: {
    color: '#F5F7FA',
    fontFamily: FontFamily.bold,
  },
  whereTabsScroll: {
    gap: Spacing[2],
    paddingBottom: Spacing[1],
    marginBottom: Spacing[3],
  },
  whereTabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surface.card,
    borderWidth: 1,
    borderColor: Colors.neutral.gray200,
  },
  whereTabPillActive: {
    backgroundColor: '#252A33',
    borderColor: '#303A49',
  },
  whereTabText: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.medium,
    color: Colors.neutral.gray500,
  },
  whereTabTextActive: {
    color: '#F5F7FA',
    fontFamily: FontFamily.bold,
  },
  decideLaterBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface.card,
    borderRadius: BorderRadius.md,
    padding: Spacing[3.5],
    borderWidth: 1,
    borderColor: Colors.neutral.gray200,
    marginBottom: Spacing[3],
  },
  decideLaterIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    alignItems: 'center',
    justifyContent: 'center',
  },
  decideLaterTitle: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.bold,
    color: Colors.neutral.charcoal,
  },
  decideLaterSubtitle: {
    fontSize: 11,
    fontFamily: FontFamily.regular,
    color: Colors.neutral.gray500,
    marginTop: 2,
    lineHeight: 16,
  },
  placeList: {
    gap: Spacing[2],
    marginBottom: Spacing[3],
  },
  placeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing[3],
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.neutral.gray200,
    backgroundColor: Colors.surface.card,
  },
  placeCardSelected: {
    borderColor: '#303A49',
    backgroundColor: '#252A33',
  },
  placeName: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.bold,
    color: Colors.neutral.charcoal,
  },
  placeNameSelected: {
    color: '#F5F7FA',
  },
  placeMeta: {
    fontSize: 11,
    fontFamily: FontFamily.regular,
    color: Colors.neutral.gray500,
    marginTop: 1,
  },
  turfList: {
    gap: Spacing[2.5],
    marginBottom: Spacing[3],
  },
  turfCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing[2.5],
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.neutral.gray200,
    backgroundColor: Colors.surface.card,
    gap: Spacing[2.5],
  },
  turfCardSelected: {
    borderColor: '#303A49',
    backgroundColor: '#252A33',
  },
  turfThumb: {
    width: 48,
    height: 48,
    borderRadius: BorderRadius.sm,
  },
  turfInfo: {
    flex: 1,
  },
  turfTitle: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.bold,
    color: Colors.neutral.charcoal,
  },
  turfMeta: {
    fontSize: 11,
    fontFamily: FontFamily.regular,
    color: Colors.neutral.gray500,
    marginTop: 1,
  },
  turfPrice: {
    fontSize: 11,
    fontFamily: FontFamily.medium,
    color: '#94A3B8',
    marginTop: 2,
  },
  locationInputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface.card,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.neutral.gray200,
    paddingHorizontal: Spacing[3],
    height: 44,
  },
  locationInput: {
    flex: 1,
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.neutral.charcoal,
  },
  reviewCard: {
    backgroundColor: Colors.surface.card,
    borderRadius: BorderRadius.md,
    padding: Spacing[3.5],
    borderWidth: 1,
    borderColor: Colors.neutral.gray200,
    gap: 4,
  },
  reviewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  reviewTitle: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.bold,
    color: '#F5F7FA',
    textTransform: 'uppercase',
  },
  reviewDetail: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.neutral.charcoal,
  },
  reviewTurfNote: {
    fontSize: 11,
    fontFamily: FontFamily.medium,
    color: Colors.neutral.gray500,
    marginTop: 4,
  },
  footer: {
    padding: Spacing[4],
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.neutral.gray200,
    backgroundColor: Colors.surface.card,
  },
  sentContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing[6],
  },
  sentIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing[4],
  },
  sentTitle: {
    fontSize: FontSize.h2,
    fontFamily: FontFamily.bold,
    color: Colors.neutral.charcoal,
    marginBottom: Spacing[1],
  },
  sentSubtitle: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.neutral.gray500,
    textAlign: 'center',
    marginBottom: Spacing[5],
    paddingHorizontal: Spacing[4],
  },
  sentSummaryCard: {
    width: '100%',
    backgroundColor: Colors.surface.card,
    borderRadius: BorderRadius.lg,
    padding: Spacing[4],
    borderWidth: 1,
    borderColor: Colors.neutral.gray200,
    gap: 8,
    marginBottom: Spacing[6],
  },
  sentSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing[2.5],
  },
  sentSummaryText: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.medium,
    color: Colors.neutral.charcoal,
    flex: 1,
  },
  sentTurfNotice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#18191B',
    padding: Spacing[2.5],
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    borderColor: Colors.neutral.gray200,
    gap: 6,
    marginTop: 4,
  },
  sentTurfNoticeText: {
    fontSize: 11,
    fontFamily: FontFamily.regular,
    color: Colors.neutral.gray500,
    flex: 1,
  },
  sentActionCol: {
    width: '100%',
    alignItems: 'center',
  },
});

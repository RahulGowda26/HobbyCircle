// CreateCommunityActivityModal — Form to schedule a community activity session
// Scoped to community_id; handles admin approval rules and contextual venue presets

import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontFamily, FontSize, Radii, Spacing } from '../../../theme';
import type { CommunityWithDetails, CommunityPlaceWithVenue } from '../../../types/community';
import type { ActivitySkillLevel, ActivityApprovalStatus } from '../../../types/database';
import { ActivityService } from '../../../services/activity.service';
import { HobbyPosterPicker } from '../../../components/ui/HobbyPosterPicker';
import { getDefaultHobbyPoster } from '../../../constants/hobbyPosters';

interface CreateCommunityActivityModalProps {
  visible: boolean;
  community: CommunityWithDetails;
  currentUserId: string;
  isLeader: boolean;
  preferredVenues?: CommunityPlaceWithVenue[];
  onClose: () => void;
  onSuccess: (activityId: string) => void;
}

const SKILL_LEVELS: { key: ActivitySkillLevel; label: string }[] = [
  { key: 'all_levels', label: 'All Levels' },
  { key: 'beginner', label: 'Beginner' },
  { key: 'intermediate', label: 'Intermediate' },
  { key: 'advanced', label: 'Advanced' },
];

export const CreateCommunityActivityModal = React.memo(function CreateCommunityActivityModal({
  visible,
  community,
  currentUserId,
  isLeader,
  preferredVenues = [],
  onClose,
  onSuccess,
}: CreateCommunityActivityModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [locationName, setLocationName] = useState(community.location_name || '');
  const [scheduledDateStr, setScheduledDateStr] = useState(() => {
    // Tomorrow at 10:00 AM default
    const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
    d.setHours(10, 0, 0, 0);
    return d.toISOString().slice(0, 16); // YYYY-MM-DDTHH:MM
  });
  const [durationHours, setDurationHours] = useState('2');
  const [maxParticipants, setMaxParticipants] = useState('');
  const [skillLevel, setSkillLevel] = useState<ActivitySkillLevel>('all_levels');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const creationRequestIdRef = useRef<string | null>(null);

  const hobbyName = community.hobby?.name || community.name || 'General';
  const [posterUrl, setPosterUrl] = useState<string | null>(() =>
    getDefaultHobbyPoster(hobbyName)
  );
  const [isCustomPoster, setIsCustomPoster] = useState(false);

  const requiresApproval = !isLeader && community.admin_activities_require_approval;

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setLocationName(community.location_name || '');
    setMaxParticipants('');
    setSkillLevel('all_levels');
    setErrorText(null);
    setPosterUrl(getDefaultHobbyPoster(hobbyName));
    setIsCustomPoster(false);
  };

  const handleClose = () => {
    if (isSubmitting) return;
    resetForm();
    onClose();
  };

  const handleSubmit = async () => {
    setErrorText(null);
    const cleanTitle = title.trim();
    const cleanLocation = locationName.trim();

    if (cleanTitle.length < 3) {
      setErrorText('Please enter a descriptive activity title.');
      return;
    }
    if (!cleanLocation) {
      setErrorText('Please specify a location or venue.');
      return;
    }

    const scheduledDate = new Date(scheduledDateStr);
    if (isNaN(scheduledDate.getTime()) || scheduledDate.getTime() <= Date.now()) {
      setErrorText('Please schedule the activity for a future time.');
      return;
    }

    const hours = parseFloat(durationHours) || 2;
    const endDate = new Date(scheduledDate.getTime() + hours * 60 * 60 * 1000);

    const maxPart = maxParticipants.trim() ? parseInt(maxParticipants, 10) : null;
    if (maxPart !== null && (isNaN(maxPart) || maxPart < 2)) {
      setErrorText('Participant limit must be at least 2.');
      return;
    }

    setIsSubmitting(true);
    try {
      const approvalStatus: ActivityApprovalStatus = requiresApproval
        ? 'pending_approval'
        : 'published';

      // Reuse the same request ID when retrying an uncertain submission.
      if (!creationRequestIdRef.current) {
        const randomPart = () => Math.random().toString(36).slice(2);
        creationRequestIdRef.current =
          `${Date.now().toString(36)}-${randomPart()}-${randomPart()}`;
      }

      const activity = await ActivityService.createActivity(currentUserId, {
        creation_request_id: creationRequestIdRef.current,
        hobby_id: community.hobby_id || 'running',
        title: cleanTitle,
        description: description.trim() || undefined,
        scheduled_at: scheduledDate.toISOString(),
        end_at: endDate.toISOString(),
        location_name: cleanLocation,
        max_participants: maxPart,
        skill_level: skillLevel,
        who_can_join: 'everyone',
        community_id: community.id,
        approval_status: approvalStatus,
        photo_url: isCustomPoster ? null : posterUrl,
      });

      if (isCustomPoster && posterUrl && activity?.id) {
        try {
          await ActivityService.uploadActivityPhoto(activity.id, posterUrl);
        } catch (e) {
          console.warn('[CreateCommunityActivityModal] uploadActivityPhoto error:', e);
        }
      }

      // Activity creation succeeded; the next activity needs a new request ID.
      creationRequestIdRef.current = null;
      resetForm();
      onSuccess(activity.id);
      onClose();
    } catch (err: any) {
      setErrorText(err?.message || 'Failed to create community activity.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={handleClose}>
      <KeyboardAvoidingView
        style={styles.modalOverlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.sheetContainer}>
          {/* Header */}
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Host Community Activity</Text>
            <TouchableOpacity onPress={handleClose} disabled={isSubmitting} style={styles.closeBtn}>
              <Ionicons name="close" size={22} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.formScroll} showsVerticalScrollIndicator={false}>
            {/* Error Banner */}
            {errorText ? (
              <View style={styles.errorBanner}>
                <Ionicons name="alert-circle-outline" size={16} color="#DC2626" style={{ marginRight: 6 }} />
                <Text style={styles.errorBannerText}>{errorText}</Text>
              </View>
            ) : null}

            {/* Admin Approval Notice */}
            {requiresApproval && (
              <View style={styles.noticeBanner}>
                <Ionicons name="information-circle-outline" size={16} color="#D97706" style={{ marginRight: 6 }} />
                <Text style={styles.noticeBannerText}>
                  This community requires admin approval. Your activity will be visible once reviewed by leadership.
                </Text>
              </View>
            )}

            {/* Title */}
            <Text style={styles.inputLabel}>Activity Title</Text>
            <TextInput
              style={styles.textInput}
              placeholder="e.g. Weekend 5K Trail Run or 5-a-side Turf Game"
              placeholderTextColor="#94A3B8"
              value={title}
              onChangeText={setTitle}
              maxLength={100}
            />

            {/* Description */}
            <Text style={styles.inputLabel}>Description (Optional)</Text>
            <TextInput
              style={[styles.textInput, styles.textArea]}
              placeholder="What should members bring or know beforehand?"
              placeholderTextColor="#94A3B8"
              value={description}
              onChangeText={setDescription}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
            />

            {/* Poster Picker */}
            <HobbyPosterPicker
              hobbyName={hobbyName}
              selectedPosterUrl={posterUrl}
              onSelectPoster={(url, isCustom) => {
                setPosterUrl(url);
                setIsCustomPoster(isCustom);
              }}
              title="Activity Poster"
              subtitle="Pick a curated poster or upload your own"
            />

            {/* Venue / Location */}
            <Text style={styles.inputLabel}>Location / Venue</Text>
            {preferredVenues.length > 0 && (
              <View style={styles.presetVenuesRow}>
                <Text style={styles.presetVenuesLabel}>Preferred spots:</Text>
                {preferredVenues.map((pv) => (
                  <TouchableOpacity
                    key={pv.id}
                    style={styles.presetVenueChip}
                    onPress={() => setLocationName(pv.venue?.venue_name || pv.notes || '')}
                  >
                    <Ionicons name="location" size={11} color="#F5F7FA" style={{ marginRight: 3 }} />
                    <Text style={styles.presetVenueChipText} numberOfLines={1}>
                      {pv.venue?.venue_name || 'Venue'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
            <TextInput
              style={styles.textInput}
              placeholder="e.g. Cubbon Park Gate 2 or Urban Turf"
              placeholderTextColor="#94A3B8"
              value={locationName}
              onChangeText={setLocationName}
              maxLength={100}
            />

            {/* Date / Time */}
            <Text style={styles.inputLabel}>Scheduled Start (ISO YYYY-MM-DDTHH:MM)</Text>
            <TextInput
              style={styles.textInput}
              placeholder="2026-09-28T10:00"
              placeholderTextColor="#94A3B8"
              value={scheduledDateStr}
              onChangeText={setScheduledDateStr}
            />

            {/* Duration & Max Participants */}
            <View style={styles.rowInputs}>
              <View style={{ flex: 1, marginRight: 8 }}>
                <Text style={styles.inputLabel}>Duration (Hours)</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="2"
                  placeholderTextColor="#94A3B8"
                  keyboardType="numeric"
                  value={durationHours}
                  onChangeText={setDurationHours}
                />
              </View>

              <View style={{ flex: 1, marginLeft: 8 }}>
                <Text style={styles.inputLabel}>Capacity Limit</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="Unlimited"
                  placeholderTextColor="#94A3B8"
                  keyboardType="numeric"
                  value={maxParticipants}
                  onChangeText={setMaxParticipants}
                />
              </View>
            </View>

            {/* Skill Level */}
            <Text style={styles.inputLabel}>Skill Level</Text>
            <View style={styles.skillLevelRow}>
              {SKILL_LEVELS.map((sl) => {
                const isSelected = skillLevel === sl.key;
                return (
                  <TouchableOpacity
                    key={sl.key}
                    style={[styles.skillPill, isSelected && styles.skillPillSelected]}
                    onPress={() => setSkillLevel(sl.key)}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.skillPillText, isSelected && styles.skillPillTextSelected]}>
                      {sl.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={{ height: Spacing.xl }} />
          </ScrollView>

          {/* Submit CTA */}
          <View style={styles.footerContainer}>
            <TouchableOpacity
              style={[styles.submitButton, isSubmitting && styles.submitButtonDisabled]}
              onPress={handleSubmit}
              disabled={isSubmitting}
              activeOpacity={0.8}
            >
              {isSubmitting ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.submitButtonText}>
                  {requiresApproval ? 'Submit for Approval' : 'Publish Activity'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
});

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    backgroundColor: '#0C111A',
    borderTopLeftRadius: Radii.xl,
    borderTopRightRadius: Radii.xl,
    maxHeight: '90%',
    paddingBottom: Spacing.lg,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  sheetTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.md + 2,
    color: '#F5F7FA',
  },
  closeBtn: {
    padding: 4,
  },
  formScroll: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
    padding: Spacing.sm,
    borderRadius: Radii.md,
    marginBottom: Spacing.sm,
  },
  errorBannerText: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    color: '#EF4444',
    flex: 1,
  },
  noticeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
    padding: Spacing.sm,
    borderRadius: Radii.md,
    marginBottom: Spacing.sm,
  },
  noticeBannerText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#F59E0B',
    flex: 1,
    lineHeight: 17,
  },
  inputLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12.5,
    color: '#F5F7FA',
    marginTop: Spacing.sm,
    marginBottom: 6,
  },
  textInput: {
    backgroundColor: '#050505',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: Radii.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: '#F5F7FA',
  },
  textArea: {
    minHeight: 75,
  },
  presetVenuesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8,
  },
  presetVenuesLabel: {
    fontFamily: FontFamily.regular,
    fontSize: 11.5,
    color: '#A4AFBF',
  },
  presetVenueChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#101722',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.full,
  },
  presetVenueChipText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#F5F7FA',
  },
  rowInputs: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  skillLevelRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 2,
  },
  skillPill: {
    backgroundColor: '#050505',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.full,
  },
  skillPillSelected: {
    backgroundColor: '#101722',
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  skillPillText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#A4AFBF',
  },
  skillPillTextSelected: {
    fontFamily: FontFamily.semiBold,
    color: '#F5F7FA',
  },
  footerContainer: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
  },
  submitButton: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radii.full,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.sm + 1,
    color: '#050505',
  },
});

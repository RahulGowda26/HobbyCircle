// CreateDiscussionModal — Modal form supporting all 5 discussion types
// Conforms to human-built design system: Post, Question, Poll (2-6 options), Recommendation, Announcement

import React, { useState } from 'react';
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
import type { DiscussionType } from '../../../types/community';
import { CommunityDiscussionService } from '../../../services/community-discussion.service';

interface CreateDiscussionModalProps {
  visible: boolean;
  communityId: string;
  currentUserId: string;
  isLeader: boolean; // Owner or Admin
  onClose: () => void;
  onSuccess: (discussionId: string) => void;
}

const DISCUSSION_TYPES: { type: DiscussionType; label: string; desc: string; adminOnly?: boolean }[] = [
  { type: 'post', label: 'Post', desc: 'General discussion or update' },
  { type: 'question', label: 'Question', desc: 'Ask the community for advice' },
  { type: 'poll', label: 'Poll', desc: 'Gather votes on choices' },
  { type: 'recommendation', label: 'Rec', desc: 'Share a spot, gear, or tip' },
  { type: 'announcement', label: 'Announce', desc: 'Important community alert', adminOnly: true },
];

export const CreateDiscussionModal = React.memo(function CreateDiscussionModal({
  visible,
  communityId,
  currentUserId,
  isLeader,
  onClose,
  onSuccess,
}: CreateDiscussionModalProps) {
  const [selectedType, setSelectedType] = useState<DiscussionType>('post');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const resetForm = () => {
    setSelectedType('post');
    setTitle('');
    setContent('');
    setPollOptions(['', '']);
    setErrorText(null);
  };

  const handleClose = () => {
    if (isSubmitting) return;
    resetForm();
    onClose();
  };

  const handleAddPollOption = () => {
    if (pollOptions.length >= 6) return;
    setPollOptions([...pollOptions, '']);
  };

  const handleRemovePollOption = (index: number) => {
    if (pollOptions.length <= 2) return;
    const updated = pollOptions.filter((_, idx) => idx !== index);
    setPollOptions(updated);
  };

  const handlePollOptionChange = (text: string, index: number) => {
    const updated = [...pollOptions];
    updated[index] = text;
    setPollOptions(updated);
  };

  const handleSubmit = async () => {
    setErrorText(null);

    const cleanTitle = title.trim();
    const cleanContent = content.trim();

    if (cleanTitle.length < 3) {
      setErrorText('Title must be at least 3 characters long.');
      return;
    }
    if (cleanContent.length === 0) {
      setErrorText('Please provide a description or body.');
      return;
    }

    if (selectedType === 'poll') {
      const validOptions = pollOptions.map((o) => o.trim()).filter((o) => o.length > 0);
      if (validOptions.length < 2) {
        setErrorText('Polls must have at least 2 non-empty options.');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const res = await CommunityDiscussionService.createDiscussion(
        {
          community_id: communityId,
          type: selectedType,
          title: cleanTitle,
          content: cleanContent,
          poll_options:
            selectedType === 'poll'
              ? pollOptions.map((o) => o.trim()).filter((o) => o.length > 0)
              : undefined,
        },
        currentUserId
      );

      if (!res.success || !res.discussionId) {
        setErrorText(res.error || 'Failed to create discussion.');
        return;
      }

      resetForm();
      onSuccess(res.discussionId);
      onClose();
    } catch (err: any) {
      setErrorText(err?.message || 'An unexpected error occurred.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      statusBarTranslucent
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView
        style={styles.modalOverlay}
        behavior="padding"
      >
        <View style={styles.sheetContainer}>
          {/* Header */}
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>New Discussion</Text>
            <TouchableOpacity onPress={handleClose} disabled={isSubmitting} style={styles.closeBtn}>
              <Ionicons name="close" size={22} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.formScroll}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Error Banner */}
            {errorText ? (
              <View style={styles.errorBanner}>
                <Ionicons name="alert-circle-outline" size={16} color="#DC2626" style={{ marginRight: 6 }} />
                <Text style={styles.errorBannerText}>{errorText}</Text>
              </View>
            ) : null}

            {/* Type Selector (5 Types) */}
            <Text style={styles.inputLabel}>Type</Text>
            <View style={styles.typesRow}>
              {DISCUSSION_TYPES.map((t) => {
                if (t.adminOnly && !isLeader) return null;
                const isSelected = selectedType === t.type;
                return (
                  <TouchableOpacity
                    key={t.type}
                    style={[styles.typePill, isSelected && styles.typePillSelected]}
                    onPress={() => setSelectedType(t.type)}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.typePillText, isSelected && styles.typePillTextSelected]}>
                      {t.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Title Input */}
            <Text style={styles.inputLabel}>Topic Title</Text>
            <TextInput
              style={styles.textInput}
              placeholder="e.g. Saturday morning route ideas..."
              placeholderTextColor="#64748B"
              value={title}
              onChangeText={setTitle}
              maxLength={120}
            />

            {/* Content Input */}
            <Text style={styles.inputLabel}>Description / Body</Text>
            <TextInput
              style={[styles.textInput, styles.textArea]}
              placeholder="Share context, question details, or guidelines..."
              placeholderTextColor="#64748B"
              value={content}
              onChangeText={setContent}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
            />

            {/* Poll Options (If type is Poll) */}
            {selectedType === 'poll' && (
              <View style={styles.pollSection}>
                <View style={styles.pollSectionHeader}>
                  <Text style={styles.inputLabel}>Poll Options (2 to 6)</Text>
                  {pollOptions.length < 6 && (
                    <TouchableOpacity onPress={handleAddPollOption} activeOpacity={0.7}>
                      <Text style={styles.addOptionBtnText}>+ Add Option</Text>
                    </TouchableOpacity>
                  )}
                </View>

                {pollOptions.map((opt, idx) => (
                  <View key={idx} style={styles.pollOptionInputRow}>
                    <Text style={styles.optionIndexNumber}>{idx + 1}.</Text>
                    <TextInput
                      style={[styles.textInput, styles.pollInput]}
                      placeholder={`Option ${idx + 1}`}
                      placeholderTextColor="#64748B"
                      value={opt}
                      onChangeText={(val) => handlePollOptionChange(val, idx)}
                      maxLength={80}
                    />
                    {pollOptions.length > 2 && (
                      <TouchableOpacity
                        onPress={() => handleRemovePollOption(idx)}
                        style={styles.removeOptionBtn}
                        activeOpacity={0.7}
                      >
                        <Ionicons name="trash-outline" size={18} color="#EF4444" />
                      </TouchableOpacity>
                    )}
                  </View>
                ))}
              </View>
            )}

            <View style={{ height: Spacing.xl }} />
          </ScrollView>

          {/* Footer Submit Button */}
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
                  {selectedType === 'poll' ? 'Create Poll' : selectedType === 'announcement' ? 'Publish Announcement' : 'Post Topic'}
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
    backgroundColor: 'rgba(0,0,0,0.65)',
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
  inputLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12.5,
    color: '#F5F7FA',
    marginTop: Spacing.sm,
    marginBottom: 6,
  },
  typesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: Spacing.xs,
  },
  typePill: {
    backgroundColor: '#050505',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.full,
  },
  typePillSelected: {
    backgroundColor: '#101722',
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  typePillText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#A4AFBF',
  },
  typePillTextSelected: {
    fontFamily: FontFamily.semiBold,
    color: '#F5F7FA',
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
    minHeight: 90,
  },
  pollSection: {
    marginTop: 4,
  },
  pollSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  addOptionBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12.5,
    color: '#F5F7FA',
  },
  pollOptionInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  optionIndexNumber: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#A4AFBF',
    width: 20,
  },
  pollInput: {
    flex: 1,
  },
  removeOptionBtn: {
    padding: 8,
    marginLeft: 4,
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

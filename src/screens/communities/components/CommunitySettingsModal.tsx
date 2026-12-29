// CommunitySettingsModal — Management modal for community settings, leaving, and deletion
// Enforces server-authoritative RPCs for update, leave, and delete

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
  Alert,
  ActivityIndicator,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Colors, FontFamily, FontSize, Radii, Spacing } from '../../../theme';
import { AppDialog } from '../../../components/ui';
import type { CommunityWithDetails } from '../../../types/community';

import { CommunityService } from '../../../services/community.service';

interface CommunitySettingsModalProps {
  visible: boolean;
  community: CommunityWithDetails;
  currentUserId?: string;
  isOwner: boolean;
  isAdmin: boolean;
  onClose: () => void;
  onUpdated: () => void;
  onDeletedOrLeft: () => void;
}

export const CommunitySettingsModal = React.memo(function CommunitySettingsModal({
  visible,
  community,
  currentUserId,
  isOwner,
  isAdmin,
  onClose,
  onUpdated,
  onDeletedOrLeft,
}: CommunitySettingsModalProps) {
  const [name, setName] = useState(community.name);
  const [description, setDescription] = useState(community.description || '');
  const [memberLimit, setMemberLimit] = useState(
    community.member_limit !== null ? String(community.member_limit) : ''
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);

  const handlePickAvatar = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        AppDialog.warning('Permission Required', 'Please allow access to your photo library.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
      if (!result.canceled && result.assets.length > 0) {
        const uri = result.assets[0].uri;
        setAvatarUri(uri);
        // Upload immediately
        setIsUploadingAvatar(true);
        try {
          const res = await CommunityService.uploadCommunityAvatar(community.id, uri);
          if (!res.success) {
            AppDialog.error('Upload Failed', res.error || 'Could not update community photo.');
            setAvatarUri(null);
          } else {
            AppDialog.success('Photo Updated', 'Community photo was updated successfully.');
          }
        } finally {
          setIsUploadingAvatar(false);
        }
      }
    } catch {
      AppDialog.error('Error', 'Could not open photo library.');
    }
  };

  const handleSaveSettings = async () => {
    setErrorText(null);
    const cleanName = name.trim();
    if (cleanName.length < 3) {
      setErrorText('Community name must be at least 3 characters.');
      return;
    }

    const limitNum = memberLimit.trim() ? parseInt(memberLimit.trim(), 10) : null;
    if (limitNum !== null && (isNaN(limitNum) || limitNum < 2)) {
      setErrorText('Member limit must be at least 2.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await CommunityService.updateCommunitySettings(community.id, {
        name: cleanName,
        description: description.trim() || null,
        member_limit: limitNum,
      });

      if (res.success) {
        onUpdated();
        onClose();
        AppDialog.success('Settings Saved', 'Community details have been updated.');
      } else {
        setErrorText(res.error || 'Failed to save settings.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLeaveCommunity = async () => {
    const confirmed = await AppDialog.confirm({
      title: 'Leave Community',
      message: `Are you sure you want to leave "${community.name}"? You will lose access to member discussions and chat.`,
      confirmText: 'Leave',
      cancelText: 'Cancel',
      isDestructive: true,
    });

    if (confirmed) {
      setIsSubmitting(true);
      try {
        const res = await CommunityService.leaveCommunity(community.id);
        if (res.success) {
          onDeletedOrLeft();
          onClose();
          AppDialog.info('Left Community', `You have left "${community.name}".`);
        } else {
          AppDialog.error('Error', res.error || 'Failed to leave community.');
        }
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  const handleDeleteCommunity = async () => {
    const confirmed = await AppDialog.confirm({
      title: 'Delete Community',
      message: `Are you ABSOLUTELY sure you want to permanently delete "${community.name}"? All discussions, activities, messages, and membership records will be permanently removed. This cannot be undone.`,
      confirmText: 'Delete Permanently',
      cancelText: 'Cancel',
      isDestructive: true,
    });

    if (confirmed) {
      setIsSubmitting(true);
      try {
        const res = await CommunityService.deleteCommunity(community.id);
        if (res.success) {
          onDeletedOrLeft();
          onClose();
          AppDialog.info('Community Deleted', 'The community was permanently deleted.');
        } else {
          AppDialog.error('Error', res.error || 'Failed to delete community.');
        }
      } finally {
        setIsSubmitting(false);
      }
    }
  };


  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.modalOverlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.sheetContainer}>
          {/* Header */}
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Community Settings</Text>
            <TouchableOpacity onPress={onClose} disabled={isSubmitting} style={styles.closeBtn}>
              <Ionicons name="close" size={22} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.formScroll} showsVerticalScrollIndicator={false}>
            {errorText ? (
              <View style={styles.errorBanner}>
                <Ionicons name="alert-circle-outline" size={16} color="#DC2626" style={{ marginRight: 6 }} />
                <Text style={styles.errorBannerText}>{errorText}</Text>
              </View>
            ) : null}

            {/* Owner Editable Fields */}
            {isOwner && (
              <View>
                {/* Community Photo */}
                <Text style={styles.inputLabel}>Community Photo</Text>
                <View style={styles.avatarRow}>
                  <TouchableOpacity
                    style={styles.avatarPickerBtn}
                    onPress={handlePickAvatar}
                    disabled={isUploadingAvatar}
                    activeOpacity={0.8}
                  >
                    {avatarUri || community.avatar_url ? (
                      <Image
                        source={{ uri: avatarUri || community.avatar_url! }}
                        style={styles.avatarImg}
                      />
                    ) : (
                      <View style={styles.avatarPlaceholder}>
                        <Ionicons name="people-circle-outline" size={32} color={Colors.neutral.gray400} />
                      </View>
                    )}
                    <View style={styles.avatarCamBtn}>
                      {isUploadingAvatar ? (
                        <ActivityIndicator size={10} color="#FFF" />
                      ) : (
                        <Ionicons name="camera" size={12} color="#FFFFFF" />
                      )}
                    </View>
                  </TouchableOpacity>
                  <Text style={styles.avatarHint}>
                    {isUploadingAvatar ? 'Uploading...' : avatarUri ? 'Photo updated!' : 'Tap to set a community photo'}
                  </Text>
                </View>

                <Text style={styles.inputLabel}>Community Name</Text>
                <TextInput
                  style={styles.textInput}
                  value={name}
                  onChangeText={setName}
                  maxLength={60}
                />

                <Text style={styles.inputLabel}>Description</Text>
                <TextInput
                  style={[styles.textInput, styles.textArea]}
                  value={description}
                  onChangeText={setDescription}
                  multiline
                  numberOfLines={3}
                  maxLength={500}
                />

                <Text style={styles.inputLabel}>Member Limit (Optional)</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="Unlimited"
                  placeholderTextColor="#94A3B8"
                  keyboardType="numeric"
                  value={memberLimit}
                  onChangeText={setMemberLimit}
                />

                <TouchableOpacity
                  style={[styles.saveBtn, isSubmitting && styles.saveBtnDisabled]}
                  onPress={handleSaveSettings}
                  disabled={isSubmitting}
                  activeOpacity={0.8}
                >
                  <Text style={styles.saveBtnText}>Save Changes</Text>
                </TouchableOpacity>

                <View style={styles.divider} />
              </View>
            )}

            {/* Danger Zone Actions */}
            <View style={styles.dangerZone}>
              <Text style={styles.dangerZoneTitle}>Community Actions</Text>

              {/* Leave Community (Members / Admins only, owner cannot leave without transferring) */}
              {!isOwner && (
                <TouchableOpacity
                  style={styles.dangerActionRow}
                  onPress={handleLeaveCommunity}
                  disabled={isSubmitting}
                  activeOpacity={0.7}
                >
                  <Ionicons name="exit-outline" size={20} color="#DC2626" />
                  <View style={styles.dangerActionTextContainer}>
                    <Text style={styles.dangerActionTitle}>Leave Community</Text>
                    <Text style={styles.dangerActionSubtitle}>
                      You will need to re-join or request access again
                    </Text>
                  </View>
                </TouchableOpacity>
              )}

              {/* Delete Community (Owner only) */}
              {isOwner && (
                <TouchableOpacity
                  style={styles.dangerActionRow}
                  onPress={handleDeleteCommunity}
                  disabled={isSubmitting}
                  activeOpacity={0.7}
                >
                  <Ionicons name="trash-outline" size={20} color="#DC2626" />
                  <View style={styles.dangerActionTextContainer}>
                    <Text style={styles.dangerActionTitle}>Delete Community</Text>
                    <Text style={styles.dangerActionSubtitle}>
                      Permanently remove all messages, activities, and data
                    </Text>
                  </View>
                </TouchableOpacity>
              )}
            </View>

            <View style={{ height: Spacing.xl }} />
          </ScrollView>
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
    marginBottom: 4,
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
    marginTop: 4,
  },
  avatarPickerBtn: {
    width: 64,
    height: 64,
    borderRadius: 32,
    position: 'relative',
    marginRight: Spacing.sm,
  },
  avatarImg: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#050505',
  },
  avatarPlaceholder: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#050505',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarCamBtn: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#101722',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  avatarHint: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#A4AFBF',
    flex: 1,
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
    minHeight: 80,
  },
  saveBtn: {
    backgroundColor: '#A6BB58',
    borderRadius: Radii.full,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.md,
  },
  saveBtnDisabled: {
    opacity: 0.6,
  },
  saveBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.sm + 1,
    color: '#050505',
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    marginVertical: Spacing.lg,
  },
  dangerZone: {
    marginTop: Spacing.xs,
  },
  dangerZoneTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 12.5,
    color: '#A4AFBF',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  dangerActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1E2330',
    gap: 12,
  },
  dangerActionTextContainer: {
    flex: 1,
  },
  dangerActionTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.sm,
    color: '#EF4444',
  },
  dangerActionSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 11.5,
    color: '#A4AFBF',
    marginTop: 2,
  },
});

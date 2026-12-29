// MemberActionModal — Management action sheet for Owner/Admin
// Enforces server-authoritative role updates, removals, and ownership transfers

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Image,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontFamily, FontSize, Radii, Spacing } from '../../../theme';
import { AppDialog } from '../../../components/ui';
import type { CommunityMemberWithProfile } from '../../../types/community';

import { CommunityService } from '../../../services/community.service';

interface MemberActionModalProps {
  visible: boolean;
  member: CommunityMemberWithProfile | null;
  communityId: string;
  isOwner: boolean;
  isAdmin: boolean;
  onClose: () => void;
  onActionComplete: () => void;
}

export const MemberActionModal = React.memo(function MemberActionModal({
  visible,
  member,
  communityId,
  isOwner,
  isAdmin,
  onClose,
  onActionComplete,
}: MemberActionModalProps) {
  const [isProcessing, setIsProcessing] = useState(false);

  if (!member) return null;

  const targetName = member.profile?.first_name || 'Member';
  const targetAvatar = member.profile?.avatar_url;
  const isTargetOwner = member.role === 'owner';
  const isTargetAdmin = member.role === 'admin';
  const isTargetModerator = member.role === 'moderator';
  const isTargetMember = member.role === 'member';

  const handlePromoteToAdmin = async () => {
    setIsProcessing(true);
    try {
      const res = await CommunityService.setMemberRole(communityId, member.user_id, 'admin');
      if (res.success) {
        onActionComplete();
        onClose();
        AppDialog.success('Role Updated', `${targetName} is now an admin.`);
      } else {
        AppDialog.error('Error', res.error || 'Failed to promote member.');
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handlePromoteToModerator = async () => {
    setIsProcessing(true);
    try {
      const res = await CommunityService.setMemberRole(communityId, member.user_id, 'moderator');
      if (res.success) {
        onActionComplete();
        onClose();
        AppDialog.success('Role Updated', `${targetName} is now a moderator.`);
      } else {
        AppDialog.error('Error', res.error || 'Failed to assign moderator role.');
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDemoteToMember = async () => {
    setIsProcessing(true);
    try {
      const res = await CommunityService.setMemberRole(communityId, member.user_id, 'member');
      if (res.success) {
        onActionComplete();
        onClose();
        AppDialog.info('Role Updated', `${targetName} is now a regular member.`);
      } else {
        AppDialog.error('Error', res.error || 'Failed to demote admin.');
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRemoveMember = async () => {
    const confirmed = await AppDialog.confirm({
      title: 'Remove Member',
      message: `Are you sure you want to remove ${targetName} from the community?`,
      confirmText: 'Remove',
      cancelText: 'Cancel',
      isDestructive: true,
    });

    if (confirmed) {
      setIsProcessing(true);
      try {
        const res = await CommunityService.removeMember(communityId, member.user_id);
        if (res.success) {
          onActionComplete();
          onClose();
          AppDialog.info('Member Removed', `${targetName} was removed from the community.`);
        } else {
          AppDialog.error('Error', res.error || 'Failed to remove member.');
        }
      } finally {
        setIsProcessing(false);
      }
    }
  };

  const handleTransferOwnership = async () => {
    const confirmed = await AppDialog.confirm({
      title: 'Transfer Ownership',
      message: `Warning: You will transfer full ownership of this community to ${targetName}. You will become an admin. This cannot be undone.`,
      confirmText: 'Transfer',
      cancelText: 'Cancel',
      isDestructive: true,
    });

    if (confirmed) {
      setIsProcessing(true);
      try {
        const res = await CommunityService.transferOwnership(communityId, member.user_id);
        if (res.success) {
          onActionComplete();
          onClose();
          AppDialog.success('Ownership Transferred', `${targetName} is now the community owner.`);
        } else {
          AppDialog.error('Error', res.error || 'Failed to transfer ownership.');
        }
      } finally {
        setIsProcessing(false);
      }
    }
  };


  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <TouchableOpacity
        style={styles.modalOverlay}
        activeOpacity={1}
        onPress={onClose}
        disabled={isProcessing}
      >
        <TouchableOpacity
          style={styles.sheetContainer}
          activeOpacity={1}
          onPress={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <View style={styles.sheetHeader}>
            {targetAvatar ? (
              <Image source={{ uri: targetAvatar }} style={styles.avatar} />
            ) : (
              <View style={styles.avatarFallback}>
                <Text style={styles.avatarFallbackText}>{targetName.charAt(0).toUpperCase()}</Text>
              </View>
            )}
            <View style={styles.headerInfo}>
              <Text style={styles.memberName}>{targetName}</Text>
              <Text style={styles.memberRole}>Current role: {member.role}</Text>
            </View>
            <TouchableOpacity onPress={onClose} disabled={isProcessing} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color="#F5F7FA" />
            </TouchableOpacity>
          </View>

          {isProcessing ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="small" color="#F5F7FA" />
            </View>
          ) : (
            <View style={styles.actionsList}>
              {/* Owner Actions */}
              {isOwner && isTargetMember && (
                <>
                  <TouchableOpacity
                    style={styles.actionItem}
                    onPress={handlePromoteToAdmin}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="shield-checkmark-outline" size={20} color="#F5F7FA" />
                    <Text style={styles.actionItemText}>Promote to Admin</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.actionItem}
                    onPress={handlePromoteToModerator}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="ribbon-outline" size={20} color="#F5F7FA" />
                    <Text style={styles.actionItemText}>Make Moderator</Text>
                  </TouchableOpacity>
                </>
              )}

              {isOwner && (isTargetAdmin || isTargetModerator) && (
                <TouchableOpacity
                  style={styles.actionItem}
                  onPress={handleDemoteToMember}
                  activeOpacity={0.7}
                >
                  <Ionicons name="shield-outline" size={20} color="#94A3B8" />
                  <Text style={styles.actionItemText}>Demote to Member</Text>
                </TouchableOpacity>
              )}

              {isOwner && !isTargetOwner && (
                <TouchableOpacity
                  style={styles.actionItem}
                  onPress={handleTransferOwnership}
                  activeOpacity={0.7}
                >
                  <Ionicons name="swap-horizontal" size={20} color="#D97706" />
                  <Text style={[styles.actionItemText, { color: '#D97706' }]}>
                    Transfer Ownership
                  </Text>
                </TouchableOpacity>
              )}

              {/* Remove Action (Owner can remove anyone except self, Admin can remove members) */}
              {((isOwner && !isTargetOwner) || (isAdmin && isTargetMember)) && (
                <TouchableOpacity
                  style={[styles.actionItem, styles.destructiveActionItem]}
                  onPress={handleRemoveMember}
                  activeOpacity={0.7}
                >
                  <Ionicons name="person-remove-outline" size={20} color="#DC2626" />
                  <Text style={[styles.actionItemText, { color: '#DC2626' }]}>
                    Remove from Community
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </TouchableOpacity>
      </TouchableOpacity>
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
    paddingBottom: Spacing.xl,
    paddingHorizontal: Spacing.md,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#101722',
  },
  avatarFallback: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#101722',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarFallbackText: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    color: '#F5F7FA',
  },
  headerInfo: {
    marginLeft: 12,
    flex: 1,
  },
  memberName: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.md,
    color: '#F5F7FA',
  },
  memberRole: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#A4AFBF',
    marginTop: 2,
    textTransform: 'capitalize',
  },
  closeBtn: {
    padding: 4,
  },
  loadingContainer: {
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionsList: {
    paddingTop: Spacing.sm,
  },
  actionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
    gap: 12,
  },
  destructiveActionItem: {
    borderBottomWidth: 0,
  },
  actionItemText: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.sm + 1,
    color: '#F5F7FA',
  },
});

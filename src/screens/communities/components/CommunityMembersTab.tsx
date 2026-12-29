// CommunityMembersTab — Member roster with search, leadership section, and management actions
// Enforces server-authoritative role updates and removals via MemberActionModal

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  Image,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontFamily, FontSize, Radii, Spacing } from '../../../theme';
import type { CommunityMemberWithProfile } from '../../../types/community';
import { CommunityService } from '../../../services/community.service';
import { MemberActionModal } from './MemberActionModal';
import { getCanonicalAvatarUrl, getInitials } from '../../../utils/avatar';

interface CommunityMembersTabProps {
  communityId: string;
  currentUserId?: string;
  userRole?: string | null;
}

export const CommunityMembersTab = React.memo(function CommunityMembersTab({
  communityId,
  currentUserId,
  userRole,
}: CommunityMembersTabProps) {
  const [members, setMembers] = useState<CommunityMemberWithProfile[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [selectedMember, setSelectedMember] = useState<CommunityMemberWithProfile | null>(null);

  const isOwner = userRole === 'owner';
  const isAdmin = userRole === 'admin';
  const canManageMembers = isOwner || isAdmin;

  const loadMembers = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }

    try {
      const data = await CommunityService.getCommunityMembers(communityId);
      setMembers(data);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [communityId]);

  useEffect(() => {
    loadMembers(false);
  }, [loadMembers]);

  const filteredMembers = members.filter((m) => {
    if (!searchQuery.trim()) return true;
    const name = m.profile?.first_name || '';
    return name.toLowerCase().includes(searchQuery.toLowerCase().trim());
  });

  const leadership = filteredMembers.filter((m) => m.role === 'owner' || m.role === 'admin');
  const regularMembers = filteredMembers.filter((m) => m.role === 'member');

  const renderMemberRow = (member: CommunityMemberWithProfile) => {
    const isMe = currentUserId === member.user_id;
    const name = member.profile?.first_name || 'Member';
    const avatar = getCanonicalAvatarUrl(member.profile);
    const role = member.role;
    const isTargetOwner = role === 'owner';
    const isTargetAdmin = role === 'admin';

    // Can current user act on this member?
    // Owner can act on anyone except self.
    // Admin can act on regular members.
    const canActOnMember =
      !isMe &&
      ((isOwner && !isTargetOwner) || (isAdmin && !isTargetOwner && !isTargetAdmin));

    return (
      <View key={member.id} style={styles.memberRow}>
        {avatar ? (
          <Image source={{ uri: avatar }} style={styles.avatar} />
        ) : (
          <View style={styles.avatarFallback}>
            <Text style={styles.avatarFallbackText}>{name.charAt(0).toUpperCase()}</Text>
          </View>
        )}

        <View style={styles.memberInfo}>
          <View style={styles.nameRow}>
            <Text style={styles.memberName} numberOfLines={1}>
              {name} {isMe ? '(You)' : ''}
            </Text>
            {role === 'owner' ? (
              <View style={[styles.roleBadge, styles.ownerBadge]}>
                <Text style={styles.ownerBadgeText}>Owner</Text>
              </View>
            ) : role === 'admin' ? (
              <View style={[styles.roleBadge, styles.adminBadge]}>
                <Text style={styles.adminBadgeText}>Admin</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.joinedDate}>
            Joined {new Date(member.joined_at).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}
          </Text>
        </View>

        {canActOnMember && (
          <TouchableOpacity
            style={styles.moreBtn}
            onPress={() => setSelectedMember(member)}
            activeOpacity={0.7}
          >
            <Ionicons name="ellipsis-horizontal" size={18} color="#94A3B8" />
          </TouchableOpacity>
        )}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <Ionicons name="search" size={16} color="#94A3B8" style={{ marginRight: 8 }} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search members..."
          placeholderTextColor="#64748B"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')} style={{ padding: 4 }}>
            <Ionicons name="close-circle" size={16} color="#94A3B8" />
          </TouchableOpacity>
        )}
      </View>

      {/* Members Feed */}
      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color="#F5F7FA" />
        </View>
      ) : (
        <FlatList
          data={[]}
          keyExtractor={() => 'static'}
          renderItem={null}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => loadMembers(true)}
              tintColor="#F5F7FA"
            />
          }
          ListHeaderComponent={
            <View style={styles.rosterContent}>
              {/* Leadership Section */}
              {leadership.length > 0 && (
                <View style={styles.sectionContainer}>
                  <Text style={styles.sectionTitle}>
                    Leadership ({leadership.length})
                  </Text>
                  {leadership.map(renderMemberRow)}
                </View>
              )}

              {/* Members Section */}
              <View style={styles.sectionContainer}>
                <Text style={styles.sectionTitle}>
                  Members ({regularMembers.length})
                </Text>
                {regularMembers.length > 0 ? (
                  regularMembers.map(renderMemberRow)
                ) : (
                  <Text style={styles.emptySearchText}>
                    {searchQuery ? 'No members match search' : 'No regular members yet'}
                  </Text>
                )}
              </View>
            </View>
          }
        />
      )}

      {/* Member Action Modal */}
      <MemberActionModal
        visible={Boolean(selectedMember)}
        member={selectedMember}
        communityId={communityId}
        isOwner={isOwner}
        isAdmin={isAdmin}
        onClose={() => setSelectedMember(null)}
        onActionComplete={() => loadMembers(false)}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050505',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0C111A',
    marginHorizontal: Spacing.md,
    marginTop: Spacing.md,
    marginBottom: Spacing.xs,
    paddingHorizontal: 12,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    height: 40,
  },
  searchInput: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    color: '#F5F7FA',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  rosterContent: {
    paddingHorizontal: Spacing.md,
    paddingBottom: 40,
  },
  sectionContainer: {
    marginTop: Spacing.md,
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 12.5,
    color: '#A4AFBF',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0C111A',
    paddingHorizontal: Spacing.md,
    paddingVertical: 11,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    marginBottom: 6,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#101722',
  },
  avatarFallback: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#101722',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarFallbackText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#F5F7FA',
  },
  memberInfo: {
    marginLeft: 12,
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  memberName: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.sm,
    color: '#F5F7FA',
  },
  roleBadge: {
    paddingHorizontal: 7,
    paddingVertical: 1.5,
    borderRadius: Radii.full,
  },
  ownerBadge: {
    backgroundColor: 'rgba(166, 187, 88, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(166, 187, 88, 0.3)',
  },
  ownerBadgeText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 10.5,
    color: '#A6BB58',
  },
  adminBadge: {
    backgroundColor: '#101722',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  adminBadgeText: {
    fontFamily: FontFamily.medium,
    fontSize: 10.5,
    color: '#F5F7FA',
  },
  joinedDate: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#A4AFBF',
    marginTop: 2,
  },
  moreBtn: {
    padding: 8,
  },
  emptySearchText: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    color: '#596273',
    marginTop: 4,
    fontStyle: 'italic',
  },
});

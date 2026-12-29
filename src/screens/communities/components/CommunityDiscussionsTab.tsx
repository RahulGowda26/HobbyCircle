// CommunityDiscussionsTab — Filterable discussion topics list with live poll voting
// Conforms to human-built design system: restrained filter strip, FlatList, pull-to-refresh

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontFamily, FontSize, Radii, Spacing } from '../../../theme';
import type { CommunityDiscussionWithAuthor, DiscussionType } from '../../../types/community';
import { CommunityDiscussionService } from '../../../services/community-discussion.service';
import { DiscussionCard } from './DiscussionCard';
import { CreateDiscussionModal } from './CreateDiscussionModal';

interface CommunityDiscussionsTabProps {
  communityId: string;
  currentUserId?: string;
  isLeader: boolean;
  canParticipate: boolean;
  onSelectDiscussion: (discussion: CommunityDiscussionWithAuthor) => void;
}

const FILTER_TYPES: { key: DiscussionType | 'all'; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'post', label: 'Posts' },
  { key: 'question', label: 'Questions' },
  { key: 'poll', label: 'Polls' },
  { key: 'recommendation', label: 'Recs' },
  { key: 'announcement', label: 'Announcements' },
];

export const CommunityDiscussionsTab = React.memo(function CommunityDiscussionsTab({
  communityId,
  currentUserId,
  isLeader,
  canParticipate,
  onSelectDiscussion,
}: CommunityDiscussionsTabProps) {
  const [selectedFilter, setSelectedFilter] = useState<DiscussionType | 'all'>('all');
  const [discussions, setDiscussions] = useState<CommunityDiscussionWithAuthor[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);

  const loadDiscussions = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }

    try {
      const data = await CommunityDiscussionService.getDiscussions(
        communityId,
        selectedFilter,
        currentUserId
      );
      setDiscussions(data);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [communityId, selectedFilter, currentUserId]);

  useEffect(() => {
    loadDiscussions(false);
  }, [loadDiscussions]);

  const handleVotePoll = async (discussionId: string, optionId: string): Promise<boolean> => {
    if (!currentUserId || !canParticipate) return false;

    const res = await CommunityDiscussionService.votePoll(discussionId, optionId, currentUserId);
    if (res.success) {
      // Reload discussions to reflect updated counts and user voted state
      await loadDiscussions(false);
      return true;
    }
    return false;
  };

  const handleDiscussionCreated = (_discussionId: string) => {
    loadDiscussions(false);
  };

  return (
    <View style={styles.container}>
      {/* Top Filter & Action Bar */}
      <View style={styles.topBar}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={FILTER_TYPES}
          keyExtractor={(item) => item.key}
          contentContainerStyle={styles.filterScroll}
          renderItem={({ item }) => {
            const isSelected = selectedFilter === item.key;
            return (
              <TouchableOpacity
                style={[styles.filterChip, isSelected && styles.filterChipSelected]}
                onPress={() => setSelectedFilter(item.key)}
                activeOpacity={0.7}
              >
                <Text style={[styles.filterChipText, isSelected && styles.filterChipTextSelected]}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          }}
        />

        {canParticipate && (
          <TouchableOpacity
            style={styles.newTopicBtn}
            onPress={() => setShowCreateModal(true)}
            activeOpacity={0.8}
          >
            <Ionicons name="add" size={16} color="#FFFFFF" style={{ marginRight: 2 }} />
            <Text style={styles.newTopicBtnText}>New</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Discussions Feed */}
      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color="#F5F7FA" />
        </View>
      ) : (
        <FlatList
          data={discussions}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => loadDiscussions(true)}
              tintColor="#F5F7FA"
            />
          }
          renderItem={({ item }) => (
            <DiscussionCard
              discussion={item}
              onPress={onSelectDiscussion}
              onVotePoll={handleVotePoll}
              canVote={canParticipate}
            />
          )}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="chatbubbles-outline" size={36} color="#94A3B8" />
              <Text style={styles.emptyTitle}>No discussions yet</Text>
              <Text style={styles.emptySubtitle}>
                {selectedFilter === 'all'
                  ? 'Start the first conversation with community members.'
                  : `No ${selectedFilter} topics found. Be the first to start one!`}
              </Text>
              {canParticipate && (
                <TouchableOpacity
                  style={styles.emptyCreateBtn}
                  onPress={() => setShowCreateModal(true)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.emptyCreateBtnText}>Start a Discussion</Text>
                </TouchableOpacity>
              )}
            </View>
          }
        />
      )}

      {/* Create Discussion Modal */}
      {currentUserId && (
        <CreateDiscussionModal
          visible={showCreateModal}
          communityId={communityId}
          currentUserId={currentUserId}
          isLeader={isLeader}
          onClose={() => setShowCreateModal(false)}
          onSuccess={handleDiscussionCreated}
        />
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050505',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: Spacing.md,
    backgroundColor: '#050505',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  filterScroll: {
    gap: 8,
    paddingRight: 10,
  },
  filterChip: {
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: Radii.full,
  },
  filterChipSelected: {
    backgroundColor: '#101722',
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  filterChipText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#A4AFBF',
  },
  filterChipTextSelected: {
    fontFamily: FontFamily.semiBold,
    color: '#F5F7FA',
  },
  newTopicBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#A6BB58',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.full,
    marginLeft: 6,
  },
  newTopicBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
    color: '#050505',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  listContent: {
    padding: Spacing.md,
    paddingBottom: 40,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: Spacing.xl,
  },
  emptyTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.md,
    color: '#F5F7FA',
    marginTop: 12,
  },
  emptySubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    color: '#A4AFBF',
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 19,
  },
  emptyCreateBtn: {
    backgroundColor: '#A6BB58',
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: Radii.full,
    marginTop: 16,
  },
  emptyCreateBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#050505',
  },
});

// DiscussionDetailScreen — Full discussion topic view, poll widget, and reply thread
// Conforms to human-built design system: flat layout, clean thread, keyboard-avoiding reply box

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  Image,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRoute, useNavigation, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, FontFamily, FontSize, Radii, Spacing, useAppTheme } from '../../theme';
import { AppDialog } from '../../components/ui';
import type { AppStackParamList } from '../../types/navigation';

import type {
  CommunityDiscussionWithAuthor,
  CommunityDiscussionReplyWithAuthor,
} from '../../types/community';
import { CommunityDiscussionService } from '../../services/community-discussion.service';
import { CommunityService } from '../../services/community.service';
import { SyncService } from '../../services/sync.service';
import { useAuth } from '../../hooks/useAuth';
import { PollVotingWidget } from './components/PollVotingWidget';

type DiscussionDetailRouteProp = RouteProp<AppStackParamList, 'CommunityDiscussionDetail'>;
type DiscussionDetailNavProp = NativeStackNavigationProp<AppStackParamList>;

export function DiscussionDetailScreen() {
  const { colors, isDark } = useAppTheme();
  const route = useRoute<DiscussionDetailRouteProp>();
  const navigation = useNavigation<DiscussionDetailNavProp>();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { communityId, discussionId } = route.params;

  const [discussion, setDiscussion] = useState<CommunityDiscussionWithAuthor | null>(null);
  const [replies, setReplies] = useState<CommunityDiscussionReplyWithAuthor[]>([]);
  const [replyText, setReplyText] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [userRole, setUserRole] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [disc, reps, comm] = await Promise.all([
        CommunityDiscussionService.getDiscussionById(discussionId, user?.id),
        CommunityDiscussionService.getReplies(discussionId),
        user?.id ? CommunityService.getCommunityById(communityId, user.id) : Promise.resolve(null),
      ]);
      setDiscussion(disc);
      setReplies(reps);
      setUserRole(comm?.user_role || null);
    } finally {
      setIsLoading(false);
    }
  }, [communityId, discussionId, user?.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Bidirectional cross-screen synchronization (Home <-> Discussion Detail)
  useEffect(() => {
    const unsub = SyncService.subscribe('communities_changed', (payload) => {
      if (payload?.action === 'poll_vote' && payload?.data?.discussionId === discussionId) {
        CommunityDiscussionService.getDiscussionById(discussionId, user?.id).then((updated) => {
          if (updated) setDiscussion(updated);
        });
      }
    });
    return () => unsub();
  }, [discussionId, user?.id]);

  const isLeader = userRole === 'owner' || userRole === 'admin';
  const isAuthor = Boolean(user?.id && discussion?.author_id === user.id);

  // Author poll options recovery state (for polls created before options were saved)
  const [isAddOptionsModalOpen, setIsAddOptionsModalOpen] = useState(false);
  const [newOptionsList, setNewOptionsList] = useState<string[]>(['', '']);
  const [isSavingOptions, setIsSavingOptions] = useState(false);

  const handleAddOptionField = () => {
    if (newOptionsList.length < 6) {
      setNewOptionsList((prev) => [...prev, '']);
    }
  };

  const handleUpdateOptionField = (text: string, index: number) => {
    setNewOptionsList((prev) => {
      const next = [...prev];
      next[index] = text;
      return next;
    });
  };

  const handleSavePollOptions = async () => {
    const clean = newOptionsList.map((o) => o.trim()).filter((o) => o.length > 0);
    if (clean.length < 2) {
      AppDialog.error('Validation Error', 'Please provide at least 2 non-empty options.');
      return;
    }
    setIsSavingOptions(true);
    try {
      const res = await CommunityDiscussionService.addPollOptions(discussionId, clean);
      if (res.success) {
        setIsAddOptionsModalOpen(false);
        setNewOptionsList(['', '']);
        await loadData();
        SyncService.emitCommunitiesChanged({
          action: 'poll_vote',
          data: { discussionId },
        });
        AppDialog.success('Options Saved', 'Your poll options have been published successfully.');
      } else {
        AppDialog.error('Failed to Save', res.error || 'Could not save poll options.');
      }
    } finally {
      setIsSavingOptions(false);
    }
  };

  const handleSendReply = async () => {
    const clean = replyText.trim();
    if (!clean || !user?.id || isSending) return;

    setIsSending(true);
    try {
      const res = await CommunityDiscussionService.postReply(discussionId, user.id, clean);
      if (res.success && res.reply) {
        setReplies((prev) => [...prev, res.reply!]);
        setReplyText('');
      } else {
        AppDialog.error('Error', res.error || 'Failed to post reply.');
      }
    } finally {
      setIsSending(false);
    }
  };

  const handleVotePoll = async (optId: string): Promise<boolean> => {
    if (!user?.id) return false;
    const res = await CommunityDiscussionService.votePoll(discussionId, optId, user.id);
    if (res.success) {
      const updated = await CommunityDiscussionService.getDiscussionById(discussionId, user.id);
      if (updated) setDiscussion(updated);
      // Synchronize with Home Screen & any other active listeners
      SyncService.emitCommunitiesChanged({
        action: 'poll_vote',
        data: { discussionId, optionId: optId, userId: user.id },
      });
      return true;
    }
    AppDialog.error('Vote Failed', res.error || 'Failed to submit vote.');
    return false;
  };

  const handleDeleteDiscussion = async () => {
    const confirmed = await AppDialog.confirm({
      title: 'Delete Discussion',
      message: 'Are you sure you want to permanently delete this discussion?',
      confirmText: 'Delete',
      cancelText: 'Cancel',
      isDestructive: true,
    });

    if (confirmed) {
      const ok = await CommunityDiscussionService.deleteDiscussion(discussionId);
      if (ok) {
        navigation.goBack();
      } else {
        AppDialog.error('Error', 'Failed to delete discussion.');
      }
    }
  };

  const handleTogglePin = async () => {
    if (!discussion) return;
    const newPinned = !discussion.is_pinned;
    const ok = await CommunityDiscussionService.togglePinDiscussion(discussionId, newPinned);
    if (ok) {
      setDiscussion({ ...discussion, is_pinned: newPinned });
    }
  };

  const handleDeleteReply = async (replyId: string) => {
    const confirmed = await AppDialog.confirm({
      title: 'Delete Reply',
      message: 'Are you sure you want to delete your reply?',
      confirmText: 'Delete',
      cancelText: 'Cancel',
      isDestructive: true,
    });

    if (confirmed) {
      const ok = await CommunityDiscussionService.deleteReply(replyId);
      if (ok) {
        setReplies((prev) => prev.filter((r) => r.id !== replyId));
      } else {
        AppDialog.error('Error', 'Failed to delete reply.');
      }
    }
  };


  return (
    <KeyboardAvoidingView
      style={[styles.screen, { backgroundColor: colors.bg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
    >
      {/* Top Header */}
      <View style={[styles.navHeader, { paddingTop: Math.max(insets.top, 12), backgroundColor: colors.bg, borderBottomColor: colors.borderSubtle }]}>
        <TouchableOpacity
          style={[styles.backBtn, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}
          onPress={() => navigation.goBack()}
          activeOpacity={0.8}
        >
          <Ionicons name="chevron-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.navHeaderTitle, { color: colors.textPrimary }]} numberOfLines={1}>
          Discussion
        </Text>
        <View style={styles.navHeaderActions}>
          {isLeader && (
            <TouchableOpacity onPress={handleTogglePin} style={[styles.headerActionBtn, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
              <Ionicons
                name={discussion?.is_pinned ? 'pin' : 'pin-outline'}
                size={19}
                color={discussion?.is_pinned ? '#F59E0B' : colors.textMuted}
              />
            </TouchableOpacity>
          )}
          {(isLeader || isAuthor) && (
            <TouchableOpacity onPress={handleDeleteDiscussion} style={[styles.headerActionBtn, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
              <Ionicons name="trash-outline" size={19} color="#EF4444" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Main Content */}
      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color={colors.accent} />
        </View>
      ) : !discussion ? (
        <View style={styles.notFoundContainer}>
          <Text style={[styles.notFoundText, { color: colors.textSecondary }]}>Discussion not found or removed.</Text>
        </View>
      ) : (
        <FlatList
          data={replies}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.scrollList}
          ListHeaderComponent={
            <View style={[styles.topicCard, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
              {/* Author Row */}
              <View style={styles.topicAuthorRow}>
                {discussion.author?.avatar_url ? (
                  <Image source={{ uri: discussion.author.avatar_url }} style={styles.authorAvatar} />
                ) : (
                  <View style={[styles.authorAvatarFallback, { backgroundColor: colors.elevated }]}>
                    <Text style={[styles.authorAvatarFallbackText, { color: colors.textPrimary }]}>
                      {(discussion.author?.first_name || 'M').charAt(0).toUpperCase()}
                    </Text>
                  </View>
                )}
                <View style={styles.authorMeta}>
                  <Text style={[styles.authorName, { color: colors.textPrimary }]}>
                    {discussion.author?.first_name || 'Member'}
                  </Text>
                  <Text style={[styles.postDate, { color: colors.textMuted }]}>
                    {new Date(discussion.created_at).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </Text>
                </View>
                {discussion.is_pinned && (
                  <View style={styles.pinnedBadge}>
                    <Ionicons name="pin" size={11} color="#F59E0B" style={{ marginRight: 3 }} />
                    <Text style={styles.pinnedBadgeText}>Pinned</Text>
                  </View>
                )}
              </View>

              {/* Title & Body */}
              <Text style={[styles.topicTitle, { color: colors.textPrimary }]}>{discussion.title}</Text>
              <Text style={[styles.topicContent, { color: colors.textSecondary }]}>{discussion.content}</Text>

              {/* Poll widget if poll */}
              {discussion.type === 'poll' && (
                <PollVotingWidget
                  discussionId={discussion.id}
                  options={discussion.poll_options || []}
                  userVotedOptionId={discussion.user_voted_option_id}
                  onVote={handleVotePoll}
                  canVote={Boolean(user?.id)}
                  isAuthor={isAuthor}
                  onAddOptions={() => setIsAddOptionsModalOpen(true)}
                />
              )}

              {/* Replies Header Divider */}
              <View style={styles.repliesHeaderRow}>
                <Ionicons name="chatbubbles-outline" size={15} color={colors.textMuted} style={{ marginRight: 5 }} />
                <Text style={[styles.repliesHeaderTitle, { color: colors.textSecondary }]}>
                  {replies.length} {replies.length === 1 ? 'Reply' : 'Replies'}
                </Text>
              </View>
            </View>
          }
          renderItem={({ item }) => {
            const isMyReply = user?.id === item.author_id;
            return (
              <View style={[styles.replyRow, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
                {item.author?.avatar_url ? (
                  <Image source={{ uri: item.author.avatar_url }} style={styles.replyAvatar} />
                ) : (
                  <View style={[styles.replyAvatarFallback, { backgroundColor: colors.elevated }]}>
                    <Text style={[styles.replyAvatarFallbackText, { color: colors.textPrimary }]}>
                      {(item.author?.first_name || 'M').charAt(0).toUpperCase()}
                    </Text>
                  </View>
                )}
                <View style={styles.replyBody}>
                  <View style={styles.replyTopRow}>
                    <Text style={[styles.replyAuthorName, { color: colors.textPrimary }]}>
                      {item.author?.first_name || 'Member'}
                    </Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <Text style={[styles.replyTime, { color: colors.textMuted }]}>
                        {new Date(item.created_at).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </Text>
                      {(isMyReply || isLeader) && (
                        <TouchableOpacity
                          onPress={() => handleDeleteReply(item.id)}
                          style={{ marginLeft: 8 }}
                        >
                          <Ionicons name="trash-outline" size={14} color={colors.textMuted} />
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                  <Text style={[styles.replyContentText, { color: colors.textSecondary }]}>{item.content}</Text>
                </View>
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={styles.noRepliesBox}>
              <Text style={[styles.noRepliesText, { color: colors.textMuted }]}>No replies yet. Start the conversation!</Text>
            </View>
          }
        />
      )}

      {/* Reply Input Bar */}
      <View style={[styles.inputBarContainer, { paddingBottom: Math.max(insets.bottom, 12), backgroundColor: colors.surface, borderTopColor: colors.borderSubtle }]}>
        <TextInput
          style={[styles.replyInput, { backgroundColor: colors.elevated, borderColor: colors.borderSubtle, color: colors.textPrimary }]}
          placeholder="Write a reply..."
          placeholderTextColor={colors.textMuted}
          value={replyText}
          onChangeText={setReplyText}
          multiline
          maxLength={500}
        />
        <TouchableOpacity
          style={[styles.sendBtn, { backgroundColor: colors.accent }, (!replyText.trim() || isSending) && styles.sendBtnDisabled]}
          onPress={handleSendReply}
          disabled={!replyText.trim() || isSending}
          activeOpacity={0.8}
        >
          {isSending ? (
            <ActivityIndicator size="small" color="#050505" />
          ) : (
            <Ionicons name="send" size={16} color="#050505" />
          )}
        </TouchableOpacity>
      </View>

      {/* Add Poll Options Modal (for author recovery) */}
      <Modal
        visible={isAddOptionsModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsAddOptionsModalOpen(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Configure Poll Options</Text>
              <TouchableOpacity
                onPress={() => setIsAddOptionsModalOpen(false)}
                disabled={isSavingOptions}
                style={styles.modalCloseBtn}
              >
                <Ionicons name="close" size={20} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalSubtitle}>
              Add 2 to 4 options so community members can cast their votes.
            </Text>

            <ScrollView style={styles.modalScroll} keyboardShouldPersistTaps="handled">
              {newOptionsList.map((opt, idx) => (
                <View key={idx} style={styles.optionInputRow}>
                  <Text style={styles.optionInputLabel}>Option {idx + 1}</Text>
                  <TextInput
                    style={styles.modalTextInput}
                    placeholder={`e.g. Option ${idx + 1}`}
                    placeholderTextColor="#6B7280"
                    value={opt}
                    onChangeText={(val) => handleUpdateOptionField(val, idx)}
                    maxLength={80}
                  />
                </View>
              ))}

              {newOptionsList.length < 4 && (
                <TouchableOpacity
                  style={styles.addOptionRowBtn}
                  onPress={handleAddOptionField}
                  activeOpacity={0.7}
                >
                  <Ionicons name="add-circle-outline" size={16} color="#63B99A" style={{ marginRight: 6 }} />
                  <Text style={styles.addOptionRowText}>Add another option</Text>
                </TouchableOpacity>
              )}
            </ScrollView>

            <View style={styles.modalActionsRow}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setIsAddOptionsModalOpen(false)}
                disabled={isSavingOptions}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalSaveBtn, isSavingOptions && { opacity: 0.7 }]}
                onPress={handleSavePollOptions}
                disabled={isSavingOptions}
              >
                {isSavingOptions ? (
                  <ActivityIndicator size="small" color="#050505" />
                ) : (
                  <Text style={styles.modalSaveText}>Publish Options</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#050505',
  },
  navHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingBottom: 10,
    backgroundColor: '#0C111A',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  backBtn: {
    padding: 4,
  },
  navHeaderTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.md,
    color: '#F5F7FA',
    flex: 1,
    textAlign: 'center',
    marginHorizontal: 8,
  },
  navHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerActionBtn: {
    padding: 4,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notFoundContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  notFoundText: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.sm,
    color: '#A4AFBF',
  },
  scrollList: {
    paddingBottom: 20,
  },
  topicCard: {
    backgroundColor: '#0C111A',
    padding: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
    marginBottom: 8,
  },
  topicAuthorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  authorAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#050505',
  },
  authorAvatarFallback: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  authorAvatarFallbackText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: '#F5F7FA',
  },
  authorMeta: {
    marginLeft: 10,
    flex: 1,
  },
  authorName: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13.5,
    color: '#F5F7FA',
  },
  postDate: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#A4AFBF',
    marginTop: 1,
  },
  pinnedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.full,
  },
  pinnedBadgeText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#F59E0B',
  },
  topicTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 17,
    color: '#F5F7FA',
    lineHeight: 23,
    marginBottom: 8,
  },
  topicContent: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    color: '#A4AFBF',
    lineHeight: 21,
    marginBottom: Spacing.sm,
  },
  repliesHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.sm,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: '#1E2330',
  },
  repliesHeaderTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#F5F7FA',
  },
  replyRow: {
    flexDirection: 'row',
    backgroundColor: '#12141C',
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#1E2330',
  },
  replyAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#050505',
  },
  replyAvatarFallback: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  replyAvatarFallbackText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
    color: '#F5F7FA',
  },
  replyBody: {
    flex: 1,
    marginLeft: 10,
  },
  replyTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 3,
  },
  replyAuthorName: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12.5,
    color: '#F5F7FA',
  },
  replyTime: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#A4AFBF',
  },
  replyContentText: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    color: '#F5F7FA',
    lineHeight: 19,
  },
  noRepliesBox: {
    padding: Spacing.xl,
    alignItems: 'center',
  },
  noRepliesText: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#A4AFBF',
  },
  inputBarContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: '#0C111A',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: Spacing.md,
    paddingTop: 8,
    gap: 8,
  },
  replyInput: {
    flex: 1,
    backgroundColor: '#050505',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 8,
    maxHeight: 100,
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: '#F5F7FA',
  },
  sendBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#101722',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  sendBtnDisabled: {
    backgroundColor: '#0C111A',
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#0C111A',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 20,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  modalTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    color: '#F5F7FA',
  },
  modalCloseBtn: {
    padding: 4,
  },
  modalSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#9CA3AF',
    marginBottom: 16,
  },
  modalScroll: {
    maxHeight: 280,
  },
  optionInputRow: {
    marginBottom: 12,
  },
  optionInputLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 11.5,
    color: '#A4AFBF',
    marginBottom: 5,
  },
  modalTextInput: {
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
  addOptionRowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    marginBottom: 12,
  },
  addOptionRowText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#63B99A',
  },
  modalActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 16,
  },
  modalCancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: Radii.md,
  },
  modalCancelText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#9CA3AF',
  },
  modalSaveBtn: {
    backgroundColor: '#63B99A',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: Radii.md,
    minWidth: 120,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSaveText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#050505',
  },
});

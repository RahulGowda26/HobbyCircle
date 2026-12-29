// AllPostsModal.tsx — All User Posts Modal for HobbyCircle
// Displays all user posts in a full grid with filters and create post trigger

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  Image,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { PostItem } from '../../services/post.service';
import { DEFAULT_ACTIVITY_BANNER } from '../../constants/images';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const GRID_ITEM_SIZE = (SCREEN_WIDTH - 36) / 3;

interface AllPostsModalProps {
  visible: boolean;
  onClose: () => void;
  posts: PostItem[];
  onSelectPost: (post: PostItem) => void;
  onCreatePost: () => void;
}

type PostFilter = 'all' | 'photos' | 'videos';

export const AllPostsModal: React.FC<AllPostsModalProps> = ({
  visible,
  onClose,
  posts,
  onSelectPost,
  onCreatePost,
}) => {
  const [filter, setFilter] = useState<PostFilter>('all');

  const filteredPosts = posts.filter((p) => {
    if (filter === 'photos') return p.media_type === 'image';
    if (filter === 'videos') return p.media_type === 'video';
    return true;
  });

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Ionicons name="close" size={22} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>My Posts ({posts.length})</Text>
          <TouchableOpacity
            style={styles.newPostBtn}
            onPress={() => {
              onClose();
              onCreatePost();
            }}
          >
            <Ionicons name="add" size={16} color="#08090C" />
            <Text style={styles.newPostBtnText}>Post</Text>
          </TouchableOpacity>
        </View>

        {/* Filter Row */}
        <View style={styles.filterRow}>
          {(['all', 'photos', 'videos'] as const).map((f) => {
            const isActive = filter === f;
            const label = f.charAt(0).toUpperCase() + f.slice(1);
            return (
              <TouchableOpacity
                key={f}
                style={[styles.filterPill, isActive && styles.filterPillActive]}
                onPress={() => setFilter(f)}
              >
                <Text style={[styles.filterPillText, isActive && styles.filterPillTextActive]}>
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Grid */}
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {filteredPosts.length === 0 ? (
            <View style={styles.emptyBox}>
              <Ionicons name="images-outline" size={48} color="#232836" style={{ marginBottom: 12 }} />
              <Text style={styles.emptyTitle}>No posts yet</Text>
              <Text style={styles.emptySubtitle}>
                Share photos and highlights from your matches and hobby meetups.
              </Text>
              <TouchableOpacity
                style={styles.emptyActionBtn}
                onPress={() => {
                  onClose();
                  onCreatePost();
                }}
              >
                <Text style={styles.emptyActionBtnText}>Create First Post</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.grid}>
              {filteredPosts.map((p) => {
                const isTracked = p.media_type === 'tracked_activity' || Boolean(p.tracked_activity);
                const isPlaceholderMedia = !p.media_url || p.media_url.startsWith('activity://');
                const thumb = isPlaceholderMedia ? DEFAULT_ACTIVITY_BANNER : p.media_url;

                return (
                  <TouchableOpacity
                    key={p.id}
                    style={styles.gridItem}
                    onPress={() => {
                      onClose();
                      onSelectPost(p);
                    }}
                    activeOpacity={0.85}
                  >
                    {isPlaceholderMedia ? (
                      <View style={styles.activityGridThumb}>
                        <Ionicons name="pulse" size={24} color="#00E676" />
                        <Text style={styles.activityGridHobby} numberOfLines={1}>
                          {p.tracked_activity?.hobby_name || 'Activity'}
                        </Text>
                      </View>
                    ) : (
                      <Image source={{ uri: thumb }} style={styles.thumb} />
                    )}

                    {isTracked && !isPlaceholderMedia && (
                      <View style={styles.activityBadge}>
                        <Ionicons name="pulse" size={10} color="#00E676" />
                      </View>
                    )}

                    {p.media_type === 'video' && (
                      <View style={styles.videoBadge}>
                        <Ionicons name="play" size={12} color="#FFFFFF" />
                      </View>
                    )}
                    <View style={styles.overlay}>
                      <View style={styles.statBadge}>
                        <Ionicons name="heart" size={11} color="#FFFFFF" />
                        <Text style={styles.statText}>{p.likes_count || 0}</Text>
                      </View>
                      <View style={styles.statBadge}>
                        <Ionicons name="chatbubble" size={10} color="#FFFFFF" />
                        <Text style={styles.statText}>{p.comments_count || 0}</Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#08090C',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#1E2330',
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#12141C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  newPostBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 4,
  },
  newPostBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#08090C',
  },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#12141C',
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#161922',
  },
  filterPillActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#777777',
  },
  filterPillTextActive: {
    color: '#08090C',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 24,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#777777',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 16,
  },
  emptyActionBtn: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
  },
  emptyActionBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#08090C',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 2,
  },
  gridItem: {
    width: GRID_ITEM_SIZE,
    height: GRID_ITEM_SIZE,
    backgroundColor: '#12141C',
    position: 'relative',
  },
  thumb: {
    width: '100%',
    height: '100%',
  },
  activityGridThumb: {
    width: '100%',
    height: '100%',
    backgroundColor: '#12141C',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
  },
  activityGridHobby: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 10,
    color: '#CCCCCC',
    marginTop: 4,
    textAlign: 'center',
  },
  activityBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: '#1E1E1E',
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#1E2330',
  },
  videoBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: 'rgba(0,0,0,0.6)',
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlay: {
    position: 'absolute',
    bottom: 4,
    left: 4,
    right: 4,
    flexDirection: 'row',
    gap: 6,
  },
  statBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: 4,
  },
  statText: {
    fontSize: 10,
    color: '#FFFFFF',
    fontWeight: '600',
  },
});

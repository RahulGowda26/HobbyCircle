// src/screens/profile/SavedItemsModal.tsx
// FORAY — Saved Items Modal (Monochromatic Dark-Only Redesign)
// Displays saved Activities, Posts, Communities, and Venues with monochromatic filter pills and cards.
// Strictly adheres to FORAY design language:
// - Monochromatic UI: #050608 background, #0C111A cards, rgba(255,255,255,0.08) borders
// - Pure monochrome bookmark icons (no green/accent colors)
// - High-contrast active filter pill (solid white background, dark text)
// - Real images retain natural color

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { SavedService, type SavedItem } from '../../services/saved.service';
import { AppDialog } from '../../components/ui';
import { FontFamily } from '../../theme';

interface SavedItemsModalProps {
  visible: boolean;
  onClose: () => void;
  userId: string;
  savedItems: SavedItem[];
  onItemUnsaved: () => void;
  onSelectActivity?: (activityId: string) => void;
  onSelectCommunity?: (communityId: string) => void;
  onSelectPost?: (postId: string) => void;
}

type FilterType = 'all' | 'activity' | 'community' | 'post';

export const SavedItemsModal: React.FC<SavedItemsModalProps> = ({
  visible,
  onClose,
  userId,
  savedItems,
  onItemUnsaved,
  onSelectActivity,
  onSelectCommunity,
  onSelectPost,
}) => {
  const [filter, setFilter] = useState<FilterType>('all');

  const filteredItems = savedItems.filter((item) => {
    if (filter === 'all') return true;
    return item.type === filter;
  });

  const handleUnsave = async (item: SavedItem) => {
    try {
      await SavedService.unsaveItem(userId, item.targetId || item.id);
      onItemUnsaved();
      AppDialog.success('Removed', `Removed "${item.title}" from saved items.`);
    } catch {
      AppDialog.error('Error', 'Could not remove saved item.');
    }
  };

  const handlePressItem = (item: SavedItem) => {
    onClose();
    if (item.type === 'activity' && onSelectActivity) {
      onSelectActivity(item.targetId);
    } else if (item.type === 'community' && onSelectCommunity) {
      onSelectCommunity(item.targetId);
    } else if (item.type === 'post' && onSelectPost) {
      onSelectPost(item.targetId);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={styles.container}>
        {/* Monochromatic Header */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={onClose}
            style={styles.closeBtn}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityRole="button"
            accessibilityLabel="Close"
          >
            <Ionicons name="close" size={20} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Saved Items</Text>
          <View style={{ width: 34 }} />
        </View>

        {/* Monochromatic Filter Pills */}
        <View style={styles.filterRow}>
          {(['all', 'activity', 'community', 'post'] as const).map((f) => {
            const count = f === 'all' ? savedItems.length : savedItems.filter((i) => i.type === f).length;
            const label = f === 'all' ? 'All' : f === 'activity' ? 'Activities' : f === 'community' ? 'Communities' : 'Posts';
            const isActive = filter === f;
            return (
              <TouchableOpacity
                key={f}
                style={[styles.filterPill, isActive ? styles.filterPillActive : styles.filterPillInactive]}
                onPress={() => setFilter(f)}
                activeOpacity={0.8}
              >
                <Text style={[styles.filterPillText, isActive ? styles.filterPillTextActive : styles.filterPillTextInactive]}>
                  {label} ({count})
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Saved List */}
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {filteredItems.length === 0 ? (
            <View style={styles.emptyBox}>
              <Ionicons name="bookmark-outline" size={44} color="rgba(255, 255, 255, 0.2)" style={{ marginBottom: 14 }} />
              <Text style={styles.emptyTitle}>No saved {filter === 'all' ? 'items' : filter + 's'}</Text>
              <Text style={styles.emptySubtitle}>
                Bookmark activities, communities, or posts to quickly find them here anytime.
              </Text>
            </View>
          ) : (
            <View style={styles.itemsList}>
              {filteredItems.map((item) => (
                <TouchableOpacity
                  key={`${item.type}-${item.id}`}
                  style={styles.itemCard}
                  onPress={() => handlePressItem(item)}
                  activeOpacity={0.8}
                >
                  {Boolean(item.imageUrl) ? (
                    <Image source={{ uri: item.imageUrl! }} style={styles.itemThumb} />
                  ) : (
                    <View style={[styles.itemThumb, styles.itemThumbFallback]}>
                      <Ionicons
                        name={
                          item.type === 'activity'
                            ? 'calendar-outline'
                            : item.type === 'community'
                            ? 'people-outline'
                            : 'image-outline'
                        }
                        size={20}
                        color="#8E929B"
                      />
                    </View>
                  )}
                  <View style={styles.itemInfo}>
                    <Text style={styles.itemTitle} numberOfLines={1}>
                      {item.title}
                    </Text>
                    {Boolean(item.subtitle) && (
                      <Text style={styles.itemSubtitle} numberOfLines={1}>
                        {item.subtitle}
                      </Text>
                    )}
                    <View style={styles.itemTypeBadge}>
                      <Text style={styles.itemTypeBadgeText}>
                        {item.type.charAt(0).toUpperCase() + item.type.slice(1)}
                      </Text>
                    </View>
                  </View>
                  <TouchableOpacity
                    style={styles.unsaveBtn}
                    onPress={() => void handleUnsave(item)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    accessibilityRole="button"
                    accessibilityLabel="Remove from saved"
                  >
                    <Ionicons name="bookmark" size={18} color="#FFFFFF" />
                  </TouchableOpacity>
                </TouchableOpacity>
              ))}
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
    backgroundColor: '#000000',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(233, 228, 220, 0.10)',
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#191B20',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(233, 228, 220, 0.10)',
  },
  headerTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 17,
    color: '#E9E4DC',
    letterSpacing: -0.2,
  },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(233, 228, 220, 0.08)',
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
  },
  filterPillActive: {
    backgroundColor: '#E9E4DC',
    borderColor: '#E9E4DC',
  },
  filterPillInactive: {
    backgroundColor: '#191B20',
    borderColor: 'rgba(233, 228, 220, 0.10)',
  },
  filterPillText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
  },
  filterPillTextActive: {
    color: '#000000',
    fontFamily: FontFamily.semiBold,
  },
  filterPillTextInactive: {
    color: '#9E9A93',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 70,
    paddingHorizontal: 24,
  },
  emptyTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    color: '#E9E4DC',
    marginBottom: 6,
  },
  emptySubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#9E9A93',
    textAlign: 'center',
    lineHeight: 19,
  },
  itemsList: {
    gap: 12,
  },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#111216',
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(233, 228, 220, 0.10)',
    padding: 12,
  },
  itemThumb: {
    width: 52,
    height: 52,
    borderRadius: 10,
    backgroundColor: '#191B20',
  },
  itemThumbFallback: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#191B20',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(233, 228, 220, 0.08)',
  },
  itemInfo: {
    flex: 1,
    marginLeft: 12,
  },
  itemTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
    color: '#FFFFFF',
    letterSpacing: -0.1,
  },
  itemSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#8E929B',
    marginTop: 2,
  },
  itemTypeBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginTop: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  itemTypeBadgeText: {
    fontFamily: FontFamily.medium,
    fontSize: 10,
    color: '#C0C5CC',
  },
  unsaveBtn: {
    padding: 8,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
});

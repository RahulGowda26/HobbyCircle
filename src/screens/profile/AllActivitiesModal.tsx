// AllActivitiesModal.tsx — All User Activities Modal for HobbyCircle
// Displays Upcoming, Past, and Hosted activities with filters and detailed status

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
import type { ActivityWithDetails } from '../../types/database';
import { getHobbyImageUrl } from '../../constants/images';

interface AllActivitiesModalProps {
  visible: boolean;
  onClose: () => void;
  userId: string;
  activities: ActivityWithDetails[];
  onSelectActivity: (activity: ActivityWithDetails) => void;
}

type ActivityFilter = 'all' | 'upcoming' | 'past' | 'hosted';

export const AllActivitiesModal: React.FC<AllActivitiesModalProps> = ({
  visible,
  onClose,
  userId,
  activities,
  onSelectActivity,
}) => {
  const [filter, setFilter] = useState<ActivityFilter>('upcoming');

  const now = new Date();

  const filteredActivities = activities.filter((act) => {
    const actDate = new Date(act.scheduled_at);
    const isHosted = act.creator_id === userId;

    if (filter === 'upcoming') {
      return actDate >= now && act.status !== 'cancelled';
    }
    if (filter === 'past') {
      return actDate < now || act.status === 'completed';
    }
    if (filter === 'hosted') {
      return isHosted;
    }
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
          <Text style={styles.headerTitle}>My Activities</Text>
          <View style={{ width: 36 }} />
        </View>

        {/* Filter Pills */}
        <View style={styles.filterRow}>
          {(['upcoming', 'past', 'hosted', 'all'] as const).map((f) => {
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

        {/* Activities List */}
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {filteredActivities.length === 0 ? (
            <View style={styles.emptyBox}>
              <Ionicons name="calendar-outline" size={48} color="#232836" style={{ marginBottom: 12 }} />
              <Text style={styles.emptyTitle}>No {filter} activities</Text>
              <Text style={styles.emptySubtitle}>
                Host or join activities around your city to see them here.
              </Text>
            </View>
          ) : (
            <View style={styles.list}>
              {filteredActivities.map((act) => {
                const isHost = act.creator_id === userId;
                const banner = act.photo_url || getHobbyImageUrl(act.hobby?.name, act.title);
                const dateStr = new Date(act.scheduled_at).toLocaleDateString(undefined, {
                  weekday: 'short',
                  day: 'numeric',
                  month: 'short',
                  hour: 'numeric',
                  minute: '2-digit',
                });

                return (
                  <TouchableOpacity
                    key={act.id}
                    style={styles.card}
                    onPress={() => {
                      onClose();
                      onSelectActivity(act);
                    }}
                    activeOpacity={0.8}
                  >
                    <Image source={{ uri: banner }} style={styles.thumb} />
                    <View style={styles.info}>
                      <View style={styles.titleRow}>
                        <Text style={styles.title} numberOfLines={1}>
                          {act.title}
                        </Text>
                        <View style={[styles.badge, isHost ? styles.badgeHosted : styles.badgeGoing]}>
                          <Text style={[styles.badgeText, isHost ? styles.badgeHostedText : styles.badgeGoingText]}>
                            {isHost ? 'Hosted' : 'Going'}
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.date}>{dateStr}</Text>
                      <View style={styles.venueRow}>
                        <Ionicons name="location-outline" size={13} color="#888888" style={{ marginRight: 4 }} />
                        <Text style={styles.venue} numberOfLines={1}>
                          {act.location_name || 'Location TBD'}
                        </Text>
                      </View>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color="#64748B" style={{ marginLeft: 6 }} />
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
  },
  list: {
    gap: 12,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0E1017',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#1E2330',
    padding: 12,
  },
  thumb: {
    width: 64,
    height: 64,
    borderRadius: 10,
    backgroundColor: '#12141C',
  },
  info: {
    flex: 1,
    marginLeft: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
    marginRight: 6,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  badgeGoing: {
    backgroundColor: '#152818',
    borderColor: '#204824',
  },
  badgeGoingText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#4ECA68',
  },
  badgeHosted: {
    backgroundColor: '#161922',
    borderColor: '#303030',
  },
  badgeHostedText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#E0E0E0',
  },
  date: {
    fontSize: 12,
    color: '#AAAAAA',
    marginTop: 4,
  },
  venueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 3,
  },
  venue: {
    fontSize: 11,
    color: '#777777',
  },
});

// AllCommunitiesModal.tsx — All Joined Communities Modal for HobbyCircle
// Displays all communities the user has joined with search and member counts

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  Image,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { CommunityWithDetails } from '../../types/database';

interface AllCommunitiesModalProps {
  visible: boolean;
  onClose: () => void;
  communities: CommunityWithDetails[];
  onSelectCommunity?: (community: CommunityWithDetails) => void;
}

export const AllCommunitiesModal: React.FC<AllCommunitiesModalProps> = ({
  visible,
  onClose,
  communities,
  onSelectCommunity,
}) => {
  const [search, setSearch] = useState('');

  const filteredCommunities = communities.filter((comm) =>
    comm.name.toLowerCase().includes(search.toLowerCase()) ||
    (comm.hobby?.name && comm.hobby.name.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Ionicons name="close" size={22} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>My Communities</Text>
          <View style={{ width: 36 }} />
        </View>

        {/* Search Bar */}
        <View style={styles.searchRow}>
          <Ionicons name="search" size={16} color="#666666" style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search communities..."
            placeholderTextColor="#666666"
            value={search}
            onChangeText={setSearch}
          />
          {Boolean(search) && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <Ionicons name="close-circle" size={16} color="#888888" />
            </TouchableOpacity>
          )}
        </View>

        {/* Communities List */}
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {filteredCommunities.length === 0 ? (
            <View style={styles.emptyBox}>
              <Ionicons name="people-outline" size={48} color="#232836" style={{ marginBottom: 12 }} />
              <Text style={styles.emptyTitle}>
                {search ? 'No matching communities' : 'No communities yet'}
              </Text>
              <Text style={styles.emptySubtitle}>
                {search
                  ? 'Try searching with a different hobby or name.'
                  : 'Join local hobby clubs and interest groups in your city.'}
              </Text>
            </View>
          ) : (
            <View style={styles.list}>
              {filteredCommunities.map((comm) => {
                const cover = comm.cover_url || comm.avatar_url;
                const membersCount = comm.member_count || 1;

                return (
                  <TouchableOpacity
                    key={comm.id}
                    style={styles.card}
                    onPress={() => {
                      onClose();
                      if (onSelectCommunity) onSelectCommunity(comm);
                    }}
                    activeOpacity={0.8}
                  >
                    {Boolean(cover) ? (
                      <Image source={{ uri: cover as string }} style={styles.avatar} />
                    ) : (
                      <View style={[styles.avatar, styles.avatarFallback]}>
                        <Ionicons name="people" size={20} color="#666666" />
                      </View>
                    )}
                    <View style={styles.info}>
                      <Text style={styles.name} numberOfLines={1}>
                        {comm.name}
                      </Text>
                      <Text style={styles.subtext}>
                        {membersCount} {membersCount === 1 ? 'member' : 'members'}
                        {Boolean(comm.hobby?.name) ? ` • ${comm.hobby?.name}` : ''}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color="#64748B" />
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
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0E1017',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#161922',
    marginHorizontal: 16,
    marginVertical: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#FFFFFF',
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
    gap: 10,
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
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 10,
    backgroundColor: '#12141C',
  },
  avatarFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: {
    flex: 1,
    marginLeft: 12,
  },
  name: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  subtext: {
    fontSize: 12,
    color: '#777777',
    marginTop: 2,
  },
});

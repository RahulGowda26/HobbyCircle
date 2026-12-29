// PeopleListModal — Dedicated directory of people nearby with in-place connect action
// Opened by "People You Might Connect With" -> "Find People"
// Features: Search by name or hobby, profile viewing, and instant in-place connect.

import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  FlatList,
  TextInput,
  Image,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily } from '../../../theme';
import { HomeTheme } from '../theme/homeTheme';
import type { HomeSuggestedPerson } from '../../../types/home';
import { getAvatarImageUrl } from '../../../constants/images';
import { getCanonicalAvatarUrl } from '../../../utils/avatar';

interface PeopleListModalProps {
  visible: boolean;
  people: HomeSuggestedPerson[];
  connectingUserId?: string | null;
  onClose: () => void;
  onSelectPerson: (person: HomeSuggestedPerson) => void;
  onConnect: (person: HomeSuggestedPerson) => void;
}

export function PeopleListModal({
  visible,
  people = [],
  connectingUserId,
  onClose,
  onSelectPerson,
  onConnect,
}: PeopleListModalProps) {
  const insets = useSafeAreaInsets();
  const [searchQuery, setSearchQuery] = useState('');

  const filteredPeople = useMemo(() => {
    if (!searchQuery.trim()) return people;
    const q = searchQuery.toLowerCase().trim();
    return people.filter((p) => {
      const name = (p.profile.first_name || '').toLowerCase();
      const city = (p.city || '').toLowerCase();
      const hobbies = (p.hobbies || []).map((h) => h.hobby?.name?.toLowerCase() || '');
      const shared = (p.sharedHobbyName || '').toLowerCase();

      return (
        name.includes(q) ||
        city.includes(q) ||
        shared.includes(q) ||
        hobbies.some((h) => h.includes(q))
      );
    });
  }, [people, searchQuery]);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={[styles.container, { paddingTop: Math.max(insets.top, 16) }]}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.closeBtn}
            onPress={onClose}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel="Close directory"
          >
            <Ionicons name="close" size={24} color="#FFFFFF" />
          </TouchableOpacity>

          <View style={styles.headerTitleCol}>
            <Text style={styles.headerTitle}>Find People</Text>
            <Text style={styles.headerSubtitle}>
              {filteredPeople.length} people sharing your hobbies
            </Text>
          </View>

          <View style={{ width: 36 }} />
        </View>

        {/* Search Bar */}
        <View style={styles.searchContainer}>
          <View style={styles.searchInputRow}>
            <Ionicons name="search" size={17} color="#94A3B8" style={{ marginRight: 8 }} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search by name or hobby..."
              placeholderTextColor="#64748B"
              value={searchQuery}
              onChangeText={setSearchQuery}
              returnKeyType="search"
              clearButtonMode="while-editing"
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Ionicons name="close-circle" size={18} color="#94A3B8" />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* People List */}
        <FlatList
          data={filteredPeople}
          keyExtractor={(item) => item.profile.id}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: Math.max(insets.bottom, 24) + 20 },
          ]}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="people-outline" size={44} color="#475569" />
              <Text style={styles.emptyTitle}>No matching people found</Text>
              <Text style={styles.emptySubtitle}>
                Try adjusting your search query or check back soon for new members.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const name = item.profile.first_name || 'Member';
            const avatarUrl = getCanonicalAvatarUrl(item.profile);
            const status = item.connectionStatus;
            const isAccepted = status === 'accepted';
            const isPending = status === 'pending';
            const isNone = !status;
            const isConnecting = connectingUserId === item.profile.id;

            const hobbies =
              item.hobbies?.map((h) => h.hobby?.name).filter(Boolean) ||
              (item.sharedHobbyName ? [item.sharedHobbyName] : ['Sports']);

            return (
              <TouchableOpacity
                style={styles.card}
                onPress={() => {
                  onClose();
                  onSelectPerson(item);
                }}
                activeOpacity={0.88}
              >
                {/* Avatar with Online Dot */}
                <View style={styles.avatarWrapper}>
                  <Image source={{ uri: avatarUrl }} style={styles.avatar} />
                  <View style={styles.onlineDot} />
                </View>

                {/* Body */}
                <View style={styles.cardBody}>
                  <View style={styles.nameRow}>
                    <Text style={styles.nameText} numberOfLines={1}>
                      {name}
                    </Text>
                    {item.city ? (
                      <Text style={styles.cityText} numberOfLines={1}>
                        {item.city}
                      </Text>
                    ) : null}
                  </View>

                  {/* Shared Hobbies Chips */}
                  <View style={styles.hobbiesRow}>
                    {hobbies.slice(0, 3).map((h, i) => (
                      <View key={i} style={styles.hobbyChip}>
                        <Text style={styles.hobbyChipText}>{h}</Text>
                      </View>
                    ))}
                  </View>
                </View>

                {/* Connect CTA Button */}
                <TouchableOpacity
                  style={[
                    styles.connectBtn,
                    isPending && styles.connectBtnPending,
                    isAccepted && styles.connectBtnConnected,
                  ]}
                  onPress={(e) => {
                    e.stopPropagation();
                    if (isNone && !isConnecting) {
                      onConnect(item);
                    }
                  }}
                  disabled={!isNone || isConnecting}
                  activeOpacity={0.8}
                >
                  {isConnecting ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text
                      style={[
                        styles.connectBtnText,
                        isPending && styles.connectBtnTextPending,
                        isAccepted && styles.connectBtnTextConnected,
                      ]}
                    >
                      {isAccepted
                        ? 'Connected'
                        : isPending
                        ? 'Pending'
                        : '+ Connect'}
                    </Text>
                  )}
                </TouchableOpacity>
              </TouchableOpacity>
            );
          }}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050505',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#0F172A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitleCol: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  headerTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 17,
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  headerSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 2,
  },
  searchContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  searchInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0D131F',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: 12,
    height: 44,
  },
  searchInput: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 14,
    color: '#FFFFFF',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 4,
    rowGap: 12,
  },
  card: {
    backgroundColor: '#080E18',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarWrapper: {
    position: 'relative',
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#1E293B',
  },
  onlineDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 13,
    height: 13,
    borderRadius: 6.5,
    backgroundColor: '#10B981',
    borderWidth: 2,
    borderColor: '#080E18',
  },
  cardBody: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  nameText: {
    fontFamily: FontFamily.bold,
    fontSize: 14.5,
    color: '#FFFFFF',
  },
  cityText: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#64748B',
  },
  hobbiesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
  },
  hobbyChip: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5,
  },
  hobbyChipText: {
    fontFamily: FontFamily.medium,
    fontSize: 10,
    color: '#94A3B8',
  },
  connectBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#087BFF',
    minWidth: 84,
    alignItems: 'center',
    justifyContent: 'center',
  },
  connectBtnPending: {
    backgroundColor: 'rgba(59, 130, 246, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.4)',
  },
  connectBtnConnected: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.4)',
  },
  connectBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11.5,
    color: '#FFFFFF',
  },
  connectBtnTextPending: {
    color: '#60A5FA',
  },
  connectBtnTextConnected: {
    color: '#34D399',
  },
  emptyContainer: {
    paddingVertical: 56,
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: '#FFFFFF',
    marginTop: 12,
  },
  emptySubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 18,
  },
});

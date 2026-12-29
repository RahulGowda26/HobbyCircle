// NewChatModal — WhatsApp-style contact picker to initiate genuine conversations
// Sourced from real ConnectionService & Supabase profile records.
// Respects blocks, prevents duplicate concurrent connections, and navigates to ChatScreen.

import React, { useState, useEffect, useMemo, useCallback } from 'react';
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
  Alert,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, useAppTheme } from '../../../theme';
import { GlassSurface, useGlassTokens } from '../../../components/ui';
import { ConnectionService } from '../../../services/connection.service';
import { supabase } from '../../../lib/supabase';
import { getAvatarImageUrl } from '../../../constants/images';
import type { ProfileRow } from '../../../types/database';

export interface EligibleChatPerson {
  id: string;
  name: string;
  username?: string | null;
  avatarUrl: string | null;
  bio?: string | null;
  connectionId?: string | null;
  isConnection: boolean;
}

interface NewChatModalProps {
  visible: boolean;
  currentUserId: string;
  onClose: () => void;
  onSelectPerson: (person: {
    connectionId: string;
    partnerId: string;
    partnerName: string;
    partnerAvatarUrl: string | null;
  }) => void;
}

export function NewChatModal({
  visible,
  currentUserId,
  onClose,
  onSelectPerson,
}: NewChatModalProps) {
  const { colors } = useAppTheme();
  const glass = useGlassTokens();
  const insets = useSafeAreaInsets();
  const [people, setPeople] = useState<EligibleChatPerson[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [connectingUserId, setConnectingUserId] = useState<string | null>(null);

  // Load genuine connections and discoverable profiles
  const loadPeople = useCallback(async () => {
    if (!currentUserId) return;
    setIsLoading(true);

    try {
      // 1. Fetch blocked users to exclude
      const blockedIds = await ConnectionService.getBlockedUserIds(currentUserId);

      // 2. Fetch accepted connections
      const acceptedConnections = await ConnectionService.getAcceptedConnections(currentUserId);
      const connectedUserIds = new Set<string>();

      const connectionPeople: EligibleChatPerson[] = acceptedConnections
        .filter((c: any) => c && c.id && !blockedIds.has(c.id))
        .map((c: any) => {
          connectedUserIds.add(c.id);
          const name = c.first_name ? `${c.first_name}${c.last_name ? ' ' + c.last_name : ''}` : 'User';
          return {
            id: c.id,
            name,
            username: c.username || null,
            avatarUrl: c.avatar_url || null,
            bio: c.bio || null,
            connectionId: c.connection_id || null,
            isConnection: true,
          };
        });

      // 3. Fetch other genuine discoverable profiles (excluding self, blocked, and already connected)
      const { data: allProfiles, error: profError } = await supabase
        .from('discoverable_profiles')
        .select('id, first_name, username, avatar_url, bio')
        .neq('id', currentUserId)
        .limit(40);

      const otherPeople: EligibleChatPerson[] = [];
      if (!profError && allProfiles) {
        for (const p of allProfiles) {
          if (!connectedUserIds.has(p.id) && !blockedIds.has(p.id)) {
            const name = p.first_name || p.username || 'User';
            otherPeople.push({
              id: p.id,
              name,
              username: p.username || null,
              avatarUrl: p.avatar_url || null,
              bio: p.bio || null,
              connectionId: null,
              isConnection: false,
            });
          }
        }
      }

      setPeople([...connectionPeople, ...otherPeople]);
    } catch (err: any) {
      console.warn('[NewChatModal] loadPeople error:', err);
    } finally {
      setIsLoading(false);
    }
  }, [currentUserId]);

  useEffect(() => {
    if (visible) {
      setSearchQuery('');
      loadPeople();
    }
  }, [visible, loadPeople]);

  // Handle contact selection and backend conversation initiation
  const handlePressPerson = useCallback(
    async (person: EligibleChatPerson) => {
      // Concurrency protection: ignore if an operation is currently in flight
      if (connectingUserId || !currentUserId) return;

      try {
        setConnectingUserId(person.id);

        // 1. Verify user is not blocked
        const isBlocked = await ConnectionService.isBlockedBetween(currentUserId, person.id);
        if (isBlocked) {
          Alert.alert('Cannot Message', 'You cannot message this user due to account privacy settings.');
          setConnectingUserId(null);
          return;
        }

        // 2. Check if a connection already exists
        let connectionId = person.connectionId;
        if (!connectionId) {
          const existing = await ConnectionService.getConnectionBetween(currentUserId, person.id);
          if (existing) {
            connectionId = existing.id;
          } else {
            // 3. Create connection record through backend service
            const newConn = await ConnectionService.sendRequest(currentUserId, person.id);
            if (!newConn || !newConn.id) {
              throw new Error('Failed to create conversation on backend.');
            }
            connectionId = newConn.id;
          }
        }

        // 4. Success — Close modal and navigate
        onClose();
        onSelectPerson({
          connectionId,
          partnerId: person.id,
          partnerName: person.name,
          partnerAvatarUrl: person.avatarUrl,
        });
      } catch (err: any) {
        console.warn('[NewChatModal] handlePressPerson error:', err);
        Alert.alert('Could Not Start Chat', err?.message || 'Please check your connection and try again.');
      } finally {
        setConnectingUserId(null);
      }
    },
    [connectingUserId, currentUserId, onClose, onSelectPerson]
  );

  // Filter people based on search query
  const filteredPeople = useMemo(() => {
    if (!searchQuery.trim()) return people;
    const q = searchQuery.toLowerCase().trim();
    return people.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.username && p.username.toLowerCase().includes(q)) ||
        (p.bio && p.bio.toLowerCase().includes(q))
    );
  }, [people, searchQuery]);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.container,
          {
            paddingTop: Platform.OS === 'ios' ? 16 : Math.max(insets.top, 16),
            backgroundColor: glass.canvasBg,
          },
        ]}
      >
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: glass.divider }]}>
          <TouchableOpacity
            style={[styles.closeBtn, { backgroundColor: glass.surfaceBg.control, borderColor: glass.borderColor.control }]}
            onPress={onClose}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel="Close new chat"
          >
            <Ionicons name="close" size={22} color={glass.textPrimary} />
          </TouchableOpacity>

          <View style={styles.headerTitleCol}>
            <Text style={[styles.headerTitle, { color: glass.textPrimary }]}>New Message</Text>
            <Text style={[styles.headerSubtitle, { color: glass.textMuted }]}>Select a person to message</Text>
          </View>

          <View style={{ width: 38 }} />
        </View>

        {/* Search Bar */}
        <View style={styles.searchContainer}>
          <GlassSurface level="secondary" borderRadius={16} contentStyle={styles.searchInputRow}>
            <Ionicons name="search" size={17} color={glass.textMuted} style={{ marginRight: 8 }} />
            <TextInput
              style={[styles.searchInput, { color: glass.textPrimary }]}
              placeholder="Search name or username..."
              placeholderTextColor={glass.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
              returnKeyType="search"
              clearButtonMode="while-editing"
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Ionicons name="close-circle" size={18} color={glass.textMuted} />
              </TouchableOpacity>
            )}
          </GlassSurface>
        </View>

        {/* Contact List */}
        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" color={glass.textPrimary} />
            <Text style={[styles.loadingText, { color: glass.textMuted }]}>Loading contacts...</Text>
          </View>
        ) : (
          <FlatList
            data={filteredPeople}
            keyExtractor={(item) => item.id}
            contentContainerStyle={[
              styles.listContent,
              { paddingBottom: Math.max(insets.bottom, 24) + 16 },
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Ionicons name="people-outline" size={44} color={colors.textMuted} />
                <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
                  {searchQuery ? 'No contacts found' : 'No contacts available'}
                </Text>
                <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
                  {searchQuery
                    ? `No users matched "${searchQuery}". Try a different name.`
                    : 'Connect with people on FORAY to start chatting.'}
                </Text>
              </View>
            }
            renderItem={({ item }) => {
              const avatarUri = item.avatarUrl || getAvatarImageUrl(item.name);
              const isConnecting = connectingUserId === item.id;

              return (
                <TouchableOpacity
                  style={[styles.personRow, { backgroundColor: glass.surfaceBg.secondary, borderColor: glass.borderColor.secondary }]}
                  onPress={() => handlePressPerson(item)}
                  activeOpacity={0.75}
                  disabled={connectingUserId !== null}
                >
                  <Image source={{ uri: avatarUri }} style={[styles.avatar, { backgroundColor: glass.surfaceBg.control }]} />

                  <View style={styles.personInfo}>
                    <View style={styles.nameRow}>
                      <Text style={[styles.personName, { color: glass.textPrimary }]} numberOfLines={1}>
                        {item.name}
                      </Text>
                      {item.isConnection && (
                        <View style={[styles.connectedBadge, { backgroundColor: glass.pillTint, borderColor: glass.pillBorder }]}>
                          <Text style={[styles.connectedBadgeText, { color: glass.textSecondary }]}>Connected</Text>
                        </View>
                      )}
                    </View>

                    {item.username ? (
                      <Text style={[styles.personUsername, { color: colors.textMuted }]} numberOfLines={1}>
                        @{item.username}
                      </Text>
                    ) : item.bio ? (
                      <Text style={[styles.personBio, { color: colors.textMuted }]} numberOfLines={1}>
                        {item.bio}
                      </Text>
                    ) : null}
                  </View>

                  <View style={styles.actionCol}>
                    {isConnecting ? (
                      <ActivityIndicator size="small" color={glass.textPrimary} />
                    ) : (
                      <View style={[styles.chatIconBtn, { backgroundColor: glass.pillTint, borderColor: glass.pillBorder }]}>
                        <Ionicons name="chatbubble-outline" size={18} color={glass.textPrimary} />
                      </View>
                    )}
                  </View>
                </TouchableOpacity>
              );
            }}
          />
        )}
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
    backgroundColor: '#101722',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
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
    color: '#8E8E93',
    marginTop: 2,
  },
  searchContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  searchInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12141C',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#262626',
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
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  loadingText: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#8E8E93',
  },
  personRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#262626',
    marginBottom: 8,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#101722',
    marginRight: 12,
  },
  personInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  personName: {
    fontFamily: FontFamily.semiBold,
    fontSize: 15,
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  connectedBadge: {
    backgroundColor: '#101722',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  connectedBadgeText: {
    fontFamily: FontFamily.medium,
    fontSize: 10,
    color: '#8E8E93',
  },
  personUsername: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    color: '#8E8E93',
    marginTop: 2,
  },
  personBio: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#525252',
    marginTop: 2,
  },
  actionCol: {
    marginLeft: 10,
  },
  chatIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#101722',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyContainer: {
    paddingVertical: 48,
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 15,
    color: '#FFFFFF',
    marginTop: 12,
  },
  emptySubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    color: '#8E8E93',
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 18,
  },
});

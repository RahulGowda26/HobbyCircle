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
  ScrollView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { GlassSurface, useGlassTokens } from '../../../components/ui';
import { FontFamily, Spacing } from '../../../theme';
import { ConnectionService } from '../../../services/connection.service';
import { ActivityService } from '../../../services/activity.service';
import { ChatService } from '../../../services/chat.service';
import { SyncService } from '../../../services/sync.service';
import { supabase } from '../../../lib/supabase';
import { getAvatarImageUrl } from '../../../constants/images';

interface GroupCandidate {
  id: string;
  name: string;
  username: string | null;
  avatarUrl: string | null;
  connectionId: string | null;
}

interface NewGroupModalProps {
  visible: boolean;
  currentUserId: string;
  onClose: () => void;
  onGroupCreated: (group: {
    activityId: string;
    activityTitle: string;
    hobbyName: string;
    participantCount: number;
  }) => void;
}

export function NewGroupModal({
  visible,
  currentUserId,
  onClose,
  onGroupCreated,
}: NewGroupModalProps) {
  const glass = useGlassTokens();
  const insets = useSafeAreaInsets();
  const [groupName, setGroupName] = useState('');
  const [groupImageUri, setGroupImageUri] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [people, setPeople] = useState<GroupCandidate[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  const loadCandidates = useCallback(async () => {
    if (!currentUserId) return;
    setIsLoading(true);
    try {
      const [blockedIds, acceptedConnections] = await Promise.all([
        ConnectionService.getBlockedUserIds(currentUserId),
        ConnectionService.getAcceptedConnections(currentUserId),
      ]);

      const candidates: GroupCandidate[] = (acceptedConnections || [])
        .filter((c: any) => c && c.id && !blockedIds.has(c.id))
        .map((c: any) => ({
          id: c.id,
          name: c.first_name ? `${c.first_name}${c.last_name ? ` ${c.last_name}` : ''}` : 'User',
          username: c.username || null,
          avatarUrl: c.avatar_url || null,
          connectionId: c.connection_id || null,
        }));

      setPeople(candidates);
    } catch (err) {
      console.warn('[NewGroupModal] loadCandidates error:', err);
    } finally {
      setIsLoading(false);
    }
  }, [currentUserId]);

  useEffect(() => {
    if (visible) {
      setGroupName('');
      setGroupImageUri(null);
      setSearchQuery('');
      setSelectedIds([]);
      loadCandidates();
    }
  }, [visible, loadCandidates]);

  const handlePickGroupImage = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Permission needed', 'Allow photo library access to set a group image.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.75,
      });
      if (!result.canceled && result.assets?.[0]?.uri) {
        setGroupImageUri(result.assets[0].uri);
      }
    } catch (err) {
      console.warn('[NewGroupModal] pick image error:', err);
    }
  };

  const toggleMember = useCallback((id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }, []);

  const selectedPeople = useMemo(
    () => people.filter((p) => selectedIds.includes(p.id)),
    [people, selectedIds]
  );

  const filteredPeople = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return people;
    return people.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.username && p.username.toLowerCase().includes(q))
    );
  }, [people, searchQuery]);

  const handleCreateGroup = async () => {
    const trimmedName = groupName.trim();
    if (!trimmedName || isCreating || !currentUserId) return;

    setIsCreating(true);
    try {
      let hobbyId = '';
      let hobbyName = 'Social';

      const { data: userHobbies } = await supabase
        .from('user_hobbies')
        .select('hobby:hobbies(id, name)')
        .eq('user_id', currentUserId)
        .limit(1);

      const firstUserHobby = (userHobbies?.[0] as any)?.hobby;
      if (firstUserHobby?.id) {
        hobbyId = firstUserHobby.id;
        hobbyName = firstUserHobby.name || 'Social';
      } else {
        const { data: fallbackHobbies } = await supabase
          .from('hobbies')
          .select('id, name')
          .limit(1);
        if (fallbackHobbies?.[0]?.id) {
          hobbyId = fallbackHobbies[0].id;
          hobbyName = fallbackHobbies[0].name || 'Social';
        }
      }

      if (!hobbyId) {
        throw new Error('Could not resolve a hobby category for the group.');
      }

      const startAt = new Date(Date.now() + 60 * 60 * 1000);
      const endAt = new Date(startAt.getTime() + 2 * 60 * 60 * 1000);

      const created = await ActivityService.createActivity(currentUserId, {
        hobby_id: hobbyId,
        title: trimmedName,
        description: `Group conversation created with ${selectedPeople.length + 1} members.`,
        scheduled_at: startAt.toISOString(),
        end_at: endAt.toISOString(),
        location_name: 'Group Chat',
        max_participants: Math.max(selectedPeople.length + 2, 10),
        skill_level: 'all_levels',
        who_can_join: 'invite_only',
      });

      if (selectedPeople.length > 0) {
        const cardPayload = JSON.stringify({
          id: created.id,
          title: created.title,
          hobbyName,
          scheduledAt: created.scheduled_at,
          locationName: created.location_name,
        });
        const inviteContent = `[ACTIVITY_CARD]:${cardPayload}`;

        await Promise.allSettled(
          selectedPeople.map(async (member) => {
            let connId = member.connectionId;
            if (!connId) {
              const existing = await ConnectionService.getConnectionBetween(currentUserId, member.id);
              connId = existing?.id || null;
            }
            if (connId) {
              await ChatService.sendMessage(connId, currentUserId, member.id, inviteContent);
            }
          })
        );
      }

      SyncService.emit('activities_changed');
      onClose();
      onGroupCreated({
        activityId: created.id,
        activityTitle: created.title,
        hobbyName,
        participantCount: 1,
      });
    } catch (err: any) {
      console.warn('[NewGroupModal] create group error:', err);
      Alert.alert('Could Not Create Group', err?.message || 'Please try again.');
    } finally {
      setIsCreating(false);
    }
  };

  const canCreate = groupName.trim().length >= 2 && !isCreating;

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
            style={[styles.headerBtn, { backgroundColor: glass.surfaceBg.control, borderColor: glass.borderColor.control }]}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close new group"
          >
            <Ionicons name="close" size={22} color={glass.textPrimary} />
          </TouchableOpacity>

          <View style={styles.headerCenter}>
            <Text style={[styles.headerTitle, { color: glass.textPrimary }]}>New Group</Text>
            <Text style={[styles.headerSubtitle, { color: glass.textMuted }]}>
              {selectedIds.length > 0
                ? `${selectedIds.length} member${selectedIds.length === 1 ? '' : 's'} invited`
                : 'Name your group and add connections'}
            </Text>
          </View>

          <TouchableOpacity
            style={[
              styles.createBtn,
              {
                backgroundColor: canCreate ? glass.controlActiveBg : glass.surfaceBg.control,
                borderColor: glass.borderColor.control,
              },
            ]}
            onPress={handleCreateGroup}
            disabled={!canCreate}
            activeOpacity={0.8}
          >
            {isCreating ? (
              <ActivityIndicator size="small" color={glass.controlActiveText} />
            ) : (
              <Text
                style={[
                  styles.createBtnText,
                  { color: canCreate ? glass.controlActiveText : glass.textMuted },
                ]}
              >
                Create
              </Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Group Identity Section */}
        <View style={styles.identitySection}>
          <GlassSurface level="secondary" borderRadius={22} contentStyle={styles.identityCard}>
            <TouchableOpacity
              style={[
                styles.groupPhotoBtn,
                {
                  backgroundColor: glass.surfaceBg.control,
                  borderColor: glass.borderColor.control,
                },
              ]}
              onPress={handlePickGroupImage}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Choose group photo"
            >
              {groupImageUri ? (
                <Image source={{ uri: groupImageUri }} style={styles.groupPhotoPreview} />
              ) : (
                <Ionicons name="camera-outline" size={22} color={glass.textSecondary} />
              )}
            </TouchableOpacity>

            <View style={styles.groupNameInputWrap}>
              <Text style={[styles.fieldLabel, { color: glass.textMuted }]}>GROUP NAME</Text>
              <TextInput
                style={[styles.groupNameInput, { color: glass.textPrimary }]}
                placeholder="Sunday Run Club, Coffee Crew..."
                placeholderTextColor={glass.textMuted}
                value={groupName}
                onChangeText={setGroupName}
                maxLength={60}
                returnKeyType="done"
              />
            </View>
          </GlassSurface>
        </View>

        {/* Selected Members Preview */}
        {selectedPeople.length > 0 && (
          <View style={styles.selectedStripWrap}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.selectedStrip}
            >
              {selectedPeople.map((person) => (
                <TouchableOpacity
                  key={person.id}
                  style={[
                    styles.selectedChip,
                    {
                      backgroundColor: glass.pillTint,
                      borderColor: glass.pillBorder,
                    },
                  ]}
                  onPress={() => toggleMember(person.id)}
                  activeOpacity={0.78}
                >
                  <Image
                    source={{ uri: person.avatarUrl || getAvatarImageUrl(person.name) }}
                    style={styles.selectedChipAvatar}
                  />
                  <Text style={[styles.selectedChipName, { color: glass.textPrimary }]} numberOfLines={1}>
                    {person.name.split(' ')[0]}
                  </Text>
                  <Ionicons name="close-circle" size={15} color={glass.textMuted} />
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Search Members */}
        <View style={styles.searchWrap}>
          <GlassSurface level="secondary" borderRadius={16} contentStyle={styles.searchBar}>
            <Ionicons name="search" size={16} color={glass.textMuted} />
            <TextInput
              style={[styles.searchInput, { color: glass.textPrimary }]}
              placeholder="Search connections to invite..."
              placeholderTextColor={glass.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoCapitalize="none"
              autoCorrect={false}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Ionicons name="close-circle" size={16} color={glass.textMuted} />
              </TouchableOpacity>
            )}
          </GlassSurface>
        </View>

        {/* Member List */}
        {isLoading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="small" color={glass.textPrimary} />
          </View>
        ) : (
          <FlatList
            data={filteredPeople}
            keyExtractor={(item) => item.id}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[
              styles.listContent,
              { paddingBottom: Math.max(insets.bottom, 24) + 20 },
            ]}
            ListEmptyComponent={
              <View style={styles.centerBox}>
                <Ionicons name="people-outline" size={38} color={glass.textMuted} />
                <Text style={[styles.emptyTitle, { color: glass.textPrimary }]}>
                  {searchQuery ? 'No matching connections' : 'No connections yet'}
                </Text>
                <Text style={[styles.emptySubtitle, { color: glass.textSecondary }]}>
                  {searchQuery
                    ? 'Try searching a different name or username.'
                    : 'You can still create the group now and invite people later.'}
                </Text>
              </View>
            }
            renderItem={({ item }) => {
              const isSelected = selectedIds.includes(item.id);
              const avatarUri = item.avatarUrl || getAvatarImageUrl(item.name);

              return (
                <TouchableOpacity
                  style={[styles.memberRow, { borderBottomColor: glass.divider }]}
                  onPress={() => toggleMember(item.id)}
                  activeOpacity={0.75}
                >
                  <Image source={{ uri: avatarUri }} style={styles.memberAvatar} />
                  <View style={styles.memberBody}>
                    <Text style={[styles.memberName, { color: glass.textPrimary }]} numberOfLines={1}>
                      {item.name}
                    </Text>
                    {item.username ? (
                      <Text style={[styles.memberUsername, { color: glass.textMuted }]} numberOfLines={1}>
                        @{item.username}
                      </Text>
                    ) : null}
                  </View>
                  <View
                    style={[
                      styles.checkbox,
                      {
                        backgroundColor: isSelected ? glass.controlActiveBg : 'transparent',
                        borderColor: isSelected ? glass.controlActiveBg : glass.borderColor.primary,
                      },
                    ]}
                  >
                    {isSelected && (
                      <Ionicons name="checkmark" size={14} color={glass.controlActiveText} />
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
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing[5],
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 10,
  },
  headerTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 17,
    letterSpacing: -0.2,
  },
  headerSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    marginTop: 2,
  },
  createBtn: {
    minWidth: 74,
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  createBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13.5,
  },
  identitySection: {
    paddingHorizontal: Spacing[5],
    paddingTop: 16,
  },
  identityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 14,
  },
  groupPhotoBtn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  groupPhotoPreview: {
    width: 56,
    height: 56,
    borderRadius: 28,
  },
  groupNameInputWrap: {
    flex: 1,
    gap: 4,
  },
  fieldLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: 10,
    letterSpacing: 0.8,
  },
  groupNameInput: {
    fontFamily: FontFamily.medium,
    fontSize: 16,
    paddingVertical: 2,
  },
  selectedStripWrap: {
    paddingTop: 12,
  },
  selectedStrip: {
    paddingHorizontal: Spacing[5],
    gap: 8,
  },
  selectedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 5,
    paddingLeft: 5,
    paddingRight: 10,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 6,
  },
  selectedChipAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  selectedChipName: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    maxWidth: 90,
  },
  searchWrap: {
    paddingHorizontal: Spacing[5],
    paddingTop: 14,
    paddingBottom: 8,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    height: 44,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 14.5,
  },
  listContent: {
    paddingTop: 4,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing[5],
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  memberAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  memberBody: {
    flex: 1,
    gap: 2,
  },
  memberName: {
    fontFamily: FontFamily.semiBold,
    fontSize: 15,
  },
  memberUsername: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    paddingTop: 48,
    gap: 8,
  },
  emptyTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 16,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 13.5,
    textAlign: 'center',
    lineHeight: 19,
  },
});

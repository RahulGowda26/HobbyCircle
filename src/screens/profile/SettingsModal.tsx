// src/screens/profile/SettingsModal.tsx
// FORAY — Settings & Privacy (Complete Dark-Only Monochromatic Redesign)
// Strictly dark, minimal, sophisticated design following FORAY visual guidelines:
// - Monochromatic UI: #050608 canvas, #0C111A cards, rgba(255,255,255,0.08) subtle borders
// - Dark-only: No theme selection UI
// - Compact Account row with canonical avatar (getCanonicalAvatarUrl) and subtle status badge
// - Monochromatic icon badges and switches
// - Fully preserved backend functionality: Blocked users, privacy switches, notifications, logout, and deletion.

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  ScrollView,
  TouchableOpacity,
  Switch,
  ActivityIndicator,
  Alert,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, FontSize, Spacing, BorderRadius, useAppTheme } from '../../theme';
import { useAuth } from '../../hooks/useAuth';
import { ConnectionService } from '../../services/connection.service';
import { getCanonicalAvatarUrl } from '../../utils/avatar';

interface SettingsModalProps {
  visible: boolean;
  onClose: () => void;
  userProfile?: {
    id?: string;
    first_name?: string;
    avatar_url?: string | null;
    [key: string]: any;
  } | null;
}

export function SettingsModal({ visible, onClose, userProfile }: SettingsModalProps) {
  const { user, signOut, deleteAccount } = useAuth();
  const { colors } = useAppTheme();
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);

  // Settings toggles (persisted per user in AsyncStorage)
  const [activityVisible, setActivityVisible] = useState(true);
  const [connectionsOnlyMessages, setConnectionsOnlyMessages] = useState(true);
  const [notifyActivities, setNotifyActivities] = useState(true);
  const [notifyMessages, setNotifyMessages] = useState(true);
  const [notifyStories, setNotifyStories] = useState(true);

  const prefsStorageKey = user?.id ? `@hobbicircle:privacy_prefs:${user.id}` : null;

  useEffect(() => {
    if (!visible || !prefsStorageKey) return;
    AsyncStorage.getItem(prefsStorageKey)
      .then((raw) => {
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (typeof parsed.activityVisible === 'boolean') setActivityVisible(parsed.activityVisible);
        if (typeof parsed.connectionsOnlyMessages === 'boolean') {
          setConnectionsOnlyMessages(parsed.connectionsOnlyMessages);
        }
        if (typeof parsed.notifyActivities === 'boolean') setNotifyActivities(parsed.notifyActivities);
        if (typeof parsed.notifyMessages === 'boolean') setNotifyMessages(parsed.notifyMessages);
        if (typeof parsed.notifyStories === 'boolean') setNotifyStories(parsed.notifyStories);
      })
      .catch(() => {});
  }, [prefsStorageKey, visible]);

  const persistPrivacyPrefs = useCallback(
    (patch: Record<string, boolean>) => {
      if (!prefsStorageKey) return;
      const next = {
        activityVisible,
        connectionsOnlyMessages,
        notifyActivities,
        notifyMessages,
        notifyStories,
        ...patch,
      };
      AsyncStorage.setItem(prefsStorageKey, JSON.stringify(next)).catch(() => {});
    },
    [
      activityVisible,
      connectionsOnlyMessages,
      notifyActivities,
      notifyMessages,
      notifyStories,
      prefsStorageKey,
    ]
  );

  // Blocked users management
  const [showBlockedUsers, setShowBlockedUsers] = useState(false);
  const [blockedUsers, setBlockedUsers] = useState<{ id: string; name: string; avatarUrl: string | null }[]>([]);
  const [isLoadingBlocked, setIsLoadingBlocked] = useState(false);
  const [unblockingId, setUnblockingId] = useState<string | null>(null);

  const loadBlockedUsers = useCallback(async () => {
    if (!user?.id) return;
    try {
      setIsLoadingBlocked(true);
      const list = await ConnectionService.getBlockedUsers(user.id);
      setBlockedUsers(list);
    } catch (err) {
      console.warn('[SettingsModal] loadBlockedUsers error:', err);
    } finally {
      setIsLoadingBlocked(false);
    }
  }, [user?.id]);

  useEffect(() => {
    if (visible && showBlockedUsers) {
      void loadBlockedUsers();
    }
  }, [visible, showBlockedUsers, loadBlockedUsers]);

  const handleUnblock = async (blockedId: string, name: string) => {
    if (!user?.id || unblockingId) return;
    try {
      setUnblockingId(blockedId);
      const success = await ConnectionService.unblockUser(user.id, blockedId);
      if (success) {
        setBlockedUsers((prev) => prev.filter((u) => u.id !== blockedId));
        Alert.alert('Unblocked', `${name} has been unblocked.`);
      } else {
        Alert.alert('Error', 'Unable to unblock user at this time.');
      }
    } catch {
      Alert.alert('Error', 'An unexpected error occurred.');
    } finally {
      setUnblockingId(null);
    }
  };

  const handleSignOutConfirm = () => {
    Alert.alert('Log Out', 'Are you sure you want to log out of FORAY?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log Out',
        style: 'destructive',
        onPress: async () => {
          onClose();
          await signOut();
        },
      },
    ]);
  };

  const handleDeleteAccountConfirm = () => {
    Alert.alert(
      'Delete Account Forever',
      'This will permanently delete your account, profile, activities, and connections. This action cannot be undone. Are you sure?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Forever',
          style: 'destructive',
          onPress: async () => {
            try {
              setIsDeletingAccount(true);
              await deleteAccount();
              onClose();
            } catch (err: any) {
              Alert.alert(
                'Account Deletion Failed',
                err?.message || 'Could not delete your account. Please check your connection and try again.'
              );
            } finally {
              setIsDeletingAccount(false);
            }
          },
        },
      ]
    );
  };

  const showSafetyTips = () => {
    Alert.alert(
      'FORAY Safety Tips',
      '1. Always arrange your first hobby sessions in well-lit, public spaces.\n\n2. Share your plans and venue with a trusted friend or family member.\n\n3. Use FORAY in-app messaging until you feel comfortable sharing contact details.\n\n4. Trust your instincts—if something feels off, decline or cancel with zero obligation.',
      [{ text: 'Understood' }]
    );
  };

  const showCommunityGuidelines = () => {
    Alert.alert(
      'Community Guidelines',
      '• Be welcoming, respectful, and encouraging to hobbyists of all skill levels.\n• Show up for agreed plans or notify partners in advance if you need to reschedule.\n• Harassment, hate speech, spam, and unsolicited commercial behavior are strictly prohibited.',
      [{ text: 'Got It' }]
    );
  };

  const displayName = userProfile?.first_name || (user?.email ? user.email.split('@')[0] : 'Member');
  const avatarUrl = getCanonicalAvatarUrl(userProfile || user);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        {/* Monochromatic Minimal Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Settings & Privacy</Text>
          <TouchableOpacity
            style={styles.closeBtn}
            onPress={onClose}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityRole="button"
            accessibilityLabel="Close"
          >
            <Ionicons name="close" size={22} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* User Account Card — Canonical Monochromatic Row */}
          <View style={styles.userCard}>
            <Image source={{ uri: avatarUrl }} style={styles.userAvatar} />
            <View style={styles.userInfo}>
              <Text style={styles.userName} numberOfLines={1}>
                {displayName}
              </Text>
              <Text style={styles.userEmail} numberOfLines={1}>
                {user?.email || 'Active Member'}
              </Text>
            </View>
            <View style={styles.verifiedBadge}>
              <Ionicons name="shield-checkmark" size={13} color="#FFFFFF" />
              <Text style={styles.verifiedText}>Active</Text>
            </View>
          </View>

          {/* 1. Privacy & Safety */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>PRIVACY & SAFETY</Text>

            {/* Blocked Users accordion toggle */}
            <TouchableOpacity
              style={styles.menuRow}
              onPress={() => {
                const next = !showBlockedUsers;
                setShowBlockedUsers(next);
                if (next) void loadBlockedUsers();
              }}
              activeOpacity={0.7}
            >
              <View style={styles.menuLeft}>
                <View style={styles.menuIconBg}>
                  <Ionicons name="ban-outline" size={18} color="#FFFFFF" />
                </View>
                <View>
                  <Text style={styles.menuLabel}>Blocked Users</Text>
                  <Text style={styles.menuSubtext}>
                    {blockedUsers.length > 0 ? `${blockedUsers.length} blocked` : 'Manage blocked accounts'}
                  </Text>
                </View>
              </View>
              <Ionicons
                name={showBlockedUsers ? 'chevron-up' : 'chevron-down'}
                size={18}
                color="#8E929B"
              />
            </TouchableOpacity>

            {/* Blocked Users Expanded List */}
            {showBlockedUsers && (
              <View style={styles.blockedListContainer}>
                {isLoadingBlocked ? (
                  <ActivityIndicator size="small" color="#FFFFFF" style={{ marginVertical: 12 }} />
                ) : blockedUsers.length === 0 ? (
                  <Text style={styles.emptyBlockedText}>No users currently blocked.</Text>
                ) : (
                  blockedUsers.map((item) => (
                    <View key={item.id} style={styles.blockedUserRow}>
                      <Image
                        source={{ uri: item.avatarUrl || getCanonicalAvatarUrl(item) }}
                        style={styles.blockedAvatar}
                      />
                      <Text style={styles.blockedName} numberOfLines={1}>{item.name}</Text>
                      <TouchableOpacity
                        style={styles.unblockBtn}
                        onPress={() => void handleUnblock(item.id, item.name)}
                        disabled={unblockingId === item.id}
                      >
                        {unblockingId === item.id ? (
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                          <Text style={styles.unblockBtnText}>Unblock</Text>
                        )}
                      </TouchableOpacity>
                    </View>
                  ))
                )}
              </View>
            )}

            {/* Direct messages permission */}
            <View style={styles.toggleRow}>
              <View style={styles.toggleLeft}>
                <View style={styles.menuIconBg}>
                  <Ionicons name="chatbubbles-outline" size={18} color="#FFFFFF" />
                </View>
                <View style={{ flex: 1, marginRight: Spacing[2] }}>
                  <Text style={styles.menuLabel}>Direct Messages</Text>
                  <Text style={styles.menuSubtext}>Require mutual connection before chatting</Text>
                </View>
              </View>
              <Switch
                value={connectionsOnlyMessages}
                onValueChange={(val) => {
                  setConnectionsOnlyMessages(val);
                  persistPrivacyPrefs({ connectionsOnlyMessages: val });
                }}
                trackColor={{ false: 'rgba(255, 255, 255, 0.15)', true: '#FFFFFF' }}
                thumbColor={connectionsOnlyMessages ? '#050608' : '#8E929B'}
              />
            </View>

            {/* Activity visibility */}
            <View style={[styles.toggleRow, { borderBottomWidth: 0 }]}>
              <View style={styles.toggleLeft}>
                <View style={styles.menuIconBg}>
                  <Ionicons name="eye-outline" size={18} color="#FFFFFF" />
                </View>
                <View style={{ flex: 1, marginRight: Spacing[2] }}>
                  <Text style={styles.menuLabel}>Activity Visibility</Text>
                  <Text style={styles.menuSubtext}>Show joined activities to nearby members</Text>
                </View>
              </View>
              <Switch
                value={activityVisible}
                onValueChange={(val) => {
                  setActivityVisible(val);
                  persistPrivacyPrefs({ activityVisible: val });
                }}
                trackColor={{ false: 'rgba(255, 255, 255, 0.15)', true: '#FFFFFF' }}
                thumbColor={activityVisible ? '#050608' : '#8E929B'}
              />
            </View>
          </View>

          {/* 2. Notifications */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>NOTIFICATIONS</Text>

            <View style={styles.toggleRow}>
              <View style={styles.toggleLeft}>
                <View style={styles.menuIconBg}>
                  <Ionicons name="calendar-outline" size={18} color="#FFFFFF" />
                </View>
                <View style={{ flex: 1, marginRight: Spacing[2] }}>
                  <Text style={styles.menuLabel}>Activity & Plan Alerts</Text>
                  <Text style={styles.menuSubtext}>Reminders for upcoming plans & changes</Text>
                </View>
              </View>
              <Switch
                value={notifyActivities}
                onValueChange={(val) => {
                  setNotifyActivities(val);
                  persistPrivacyPrefs({ notifyActivities: val });
                }}
                trackColor={{ false: 'rgba(255, 255, 255, 0.15)', true: '#FFFFFF' }}
                thumbColor={notifyActivities ? '#050608' : '#8E929B'}
              />
            </View>

            <View style={styles.toggleRow}>
              <View style={styles.toggleLeft}>
                <View style={styles.menuIconBg}>
                  <Ionicons name="mail-unread-outline" size={18} color="#FFFFFF" />
                </View>
                <View style={{ flex: 1, marginRight: Spacing[2] }}>
                  <Text style={styles.menuLabel}>Chat Messages</Text>
                  <Text style={styles.menuSubtext}>Realtime alerts for direct & group messages</Text>
                </View>
              </View>
              <Switch
                value={notifyMessages}
                onValueChange={(val) => {
                  setNotifyMessages(val);
                  persistPrivacyPrefs({ notifyMessages: val });
                }}
                trackColor={{ false: 'rgba(255, 255, 255, 0.15)', true: '#FFFFFF' }}
                thumbColor={notifyMessages ? '#050608' : '#8E929B'}
              />
            </View>

            <View style={[styles.toggleRow, { borderBottomWidth: 0 }]}>
              <View style={styles.toggleLeft}>
                <View style={styles.menuIconBg}>
                  <Ionicons name="sparkles-outline" size={18} color="#FFFFFF" />
                </View>
                <View style={{ flex: 1, marginRight: Spacing[2] }}>
                  <Text style={styles.menuLabel}>Updates & Highlights</Text>
                  <Text style={styles.menuSubtext}>Weekly community digests and activity highlights</Text>
                </View>
              </View>
              <Switch
                value={notifyStories}
                onValueChange={(val) => {
                  setNotifyStories(val);
                  persistPrivacyPrefs({ notifyStories: val });
                }}
                trackColor={{ false: 'rgba(255, 255, 255, 0.15)', true: '#FFFFFF' }}
                thumbColor={notifyStories ? '#050608' : '#8E929B'}
              />
            </View>
          </View>

          {/* 3. Safety & Community */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>COMMUNITY & SUPPORT</Text>

            <TouchableOpacity style={styles.menuRow} onPress={showSafetyTips} activeOpacity={0.7}>
              <View style={styles.menuLeft}>
                <View style={styles.menuIconBg}>
                  <Ionicons name="shield-checkmark-outline" size={18} color="#FFFFFF" />
                </View>
                <View>
                  <Text style={styles.menuLabel}>In-Person Safety Tips</Text>
                  <Text style={styles.menuSubtext}>Best practices for meeting hobby partners</Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#8E929B" />
            </TouchableOpacity>

            <TouchableOpacity style={styles.menuRow} onPress={showCommunityGuidelines} activeOpacity={0.7}>
              <View style={styles.menuLeft}>
                <View style={styles.menuIconBg}>
                  <Ionicons name="book-outline" size={18} color="#FFFFFF" />
                </View>
                <View>
                  <Text style={styles.menuLabel}>Community Guidelines</Text>
                  <Text style={styles.menuSubtext}>Our commitment to respectful participation</Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#8E929B" />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.menuRow, { borderBottomWidth: 0 }]}
              onPress={() => Alert.alert('Help & Feedback', 'Please reach out to support@foray.social for assistance.')}
              activeOpacity={0.7}
            >
              <View style={styles.menuLeft}>
                <View style={styles.menuIconBg}>
                  <Ionicons name="help-circle-outline" size={18} color="#FFFFFF" />
                </View>
                <View>
                  <Text style={styles.menuLabel}>Help & Feedback</Text>
                  <Text style={styles.menuSubtext}>Report a problem or suggest a feature</Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#8E929B" />
            </TouchableOpacity>
          </View>

          {/* 4. Account Actions */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>ACCOUNT</Text>

            <TouchableOpacity style={styles.menuRow} onPress={handleSignOutConfirm} activeOpacity={0.7}>
              <View style={styles.menuLeft}>
                <View style={styles.menuIconBg}>
                  <Ionicons name="log-out-outline" size={18} color="#FFFFFF" />
                </View>
                <Text style={styles.menuLabel}>Log Out</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#8E929B" />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.menuRow, { borderBottomWidth: 0 }]}
              onPress={handleDeleteAccountConfirm}
              activeOpacity={0.7}
              disabled={isDeletingAccount}
            >
              <View style={styles.menuLeft}>
                <View style={[styles.menuIconBg, { backgroundColor: 'rgba(239, 68, 68, 0.12)' }]}>
                  <Ionicons name="trash-outline" size={18} color="#EF4444" />
                </View>
                <Text style={[styles.menuLabel, { color: '#EF4444' }]}>
                  {isDeletingAccount ? 'Deleting Account...' : 'Delete Account'}
                </Text>
              </View>
              {isDeletingAccount ? (
                <ActivityIndicator size="small" color="#EF4444" />
              ) : (
                <Ionicons name="chevron-forward" size={18} color="#8E929B" />
              )}
            </TouchableOpacity>
          </View>

          {/* App Version footer */}
          <View style={styles.footer}>
            <Text style={styles.versionText}>FORAY v1.0.0 (Build 57)</Text>
            <Text style={styles.copyrightText}>Connecting people through shared passions</Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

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
    backgroundColor: '#000000',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(233, 228, 220, 0.10)',
  },
  headerTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: '#E9E4DC',
    letterSpacing: -0.3,
  },
  closeBtn: {
    padding: 6,
    borderRadius: 20,
    backgroundColor: '#191B20',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#111216',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(233, 228, 220, 0.10)',
  },
  userAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    marginRight: 14,
    backgroundColor: '#191B20',
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  userEmail: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#8E929B',
    marginTop: 2,
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    gap: 4,
  },
  verifiedText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#FFFFFF',
  },
  section: {
    backgroundColor: '#111216',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginBottom: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(233, 228, 220, 0.10)',
  },
  sectionTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    letterSpacing: 0.8,
    color: '#E5C49A',
    marginTop: 10,
    marginBottom: 6,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(233, 228, 220, 0.08)',
  },
  menuLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  menuIconBg: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
    backgroundColor: '#191B20',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(233, 228, 220, 0.10)',
  },
  menuLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: 15,
    color: '#E9E4DC',
  },
  menuSubtext: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#8E929B',
    marginTop: 2,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.06)',
  },
  toggleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  blockedListContainer: {
    backgroundColor: '#080B11',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  emptyBlockedText: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#8E929B',
    textAlign: 'center',
    paddingVertical: 8,
  },
  blockedUserRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.06)',
  },
  blockedAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    marginRight: 10,
    backgroundColor: '#1E2430',
  },
  blockedName: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 14,
    color: '#FFFFFF',
  },
  unblockBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  unblockBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
    color: '#FFFFFF',
  },
  footer: {
    alignItems: 'center',
    marginTop: 12,
    marginBottom: 32,
  },
  versionText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#8E929B',
  },
  copyrightText: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#555A64',
    marginTop: 2,
  },
});

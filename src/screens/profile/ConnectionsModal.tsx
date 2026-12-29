// ConnectionsModal — Displays connected members and pending connection requests
// Light themed, conforming to Section 28 & 30 of the HobbyCircle specification

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  TextInput,
  Image,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontFamily, FontSize, Spacing, Radii } from '../../theme';
import { AppDialog } from '../../components/ui';
import { getAvatarImageUrl } from '../../constants/images';

import { ConnectionService } from '../../services/connection.service';

interface ConnectionsModalProps {
  visible: boolean;
  userId?: string;
  connections: any[];
  pendingRequests?: any[];
  onClose: () => void;
  onMessage: (connection: any) => void;
  onViewProfile?: (connection: any) => void;
  onDiscoverPeople: () => void;
  onConnectionsUpdated?: () => void;
}

export function ConnectionsModal({
  visible,
  userId,
  connections: initialConnections,
  pendingRequests: initialPendingRequests,
  onClose,
  onMessage,
  onViewProfile,
  onDiscoverPeople,
  onConnectionsUpdated,
}: ConnectionsModalProps) {
  const [activeTab, setActiveTab] = useState<'connected' | 'requests'>('connected');
  const [searchQuery, setSearchQuery] = useState('');
  const [connectedList, setConnectedList] = useState<any[]>(initialConnections || []);
  const [requestsList, setRequestsList] = useState<any[]>(initialPendingRequests || []);
  const [isLoadingRequests, setIsLoadingRequests] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);

  // Sync initial props
  useEffect(() => {
    setConnectedList(initialConnections || []);
  }, [initialConnections]);

  useEffect(() => {
    if (initialPendingRequests) {
      setRequestsList(initialPendingRequests);
    }
  }, [initialPendingRequests]);

  // Load pending requests when modal opens
  const fetchRequests = useCallback(async () => {
    if (!userId) return;
    try {
      setIsLoadingRequests(true);
      const reqs = await ConnectionService.getPendingRequests(userId);
      setRequestsList(reqs);
    } catch (err) {
      console.warn('[ConnectionsModal] fetchRequests error:', err);
    } finally {
      setIsLoadingRequests(false);
    }
  }, [userId]);

  useEffect(() => {
    if (visible && userId) {
      fetchRequests();
    }
  }, [visible, userId, fetchRequests]);

  // Handle Accept Request
  const handleAccept = async (requestItem: any) => {
    try {
      setProcessingId(requestItem.id);
      await ConnectionService.acceptRequest(requestItem.id);

      // Remove from requests
      setRequestsList((prev) => prev.filter((r) => r.id !== requestItem.id));

      // Add to connected list if profile is attached
      if (requestItem.requester) {
        setConnectedList((prev) => [requestItem.requester, ...prev]);
      }

      onConnectionsUpdated?.();
      AppDialog.success(
        'Connected! 🎉',
        `You and ${requestItem.requester?.first_name || 'this member'} are now connected. You can start chatting!`
      );
    } catch (err: any) {
      AppDialog.error('Error', err?.message || 'Could not accept connection request.');
    } finally {
      setProcessingId(null);
    }
  };

  // Handle Decline Request
  const handleDecline = async (requestItem: any) => {
    try {
      setProcessingId(requestItem.id);
      await ConnectionService.declineRequest(requestItem.id);
      setRequestsList((prev) => prev.filter((r) => r.id !== requestItem.id));
      onConnectionsUpdated?.();
      AppDialog.info('Request Declined', 'The connection request was declined.');
    } catch (err: any) {
      AppDialog.error('Error', err?.message || 'Could not decline request.');
    } finally {
      setProcessingId(null);
    }
  };


  const filteredConnections = useMemo(() => {
    if (!searchQuery.trim()) return connectedList;
    const q = searchQuery.toLowerCase().trim();
    return connectedList.filter((c) => {
      const name = (c.first_name || '').toLowerCase();
      const bio = (c.bio || '').toLowerCase();
      return name.includes(q) || bio.includes(q);
    });
  }, [connectedList, searchQuery]);

  const renderConnectedItem = ({ item }: { item: any }) => {
    const displayName = item.first_name || 'Member';
    const avatarUrl = item.avatar_url || getAvatarImageUrl(item.first_name || item.id);
    const initial = displayName.charAt(0).toUpperCase();

    return (
      <TouchableOpacity
        style={styles.connectionCard}
        onPress={() => onViewProfile && onViewProfile(item)}
        activeOpacity={0.8}
      >
        <View style={styles.avatarWrapper}>
          {item.avatar_url ? (
            <Image source={{ uri: avatarUrl }} style={styles.avatar} />
          ) : (
            <View style={styles.avatarFallback}>
              <Text style={styles.avatarInitial}>{initial}</Text>
            </View>
          )}
        </View>

        <View style={styles.connectionInfo}>
          <View style={styles.nameRow}>
            <Text style={styles.connectionName} numberOfLines={1}>
              {displayName}
            </Text>
            <Ionicons name="shield-checkmark" size={14} color="#0284C7" style={{ marginLeft: 4 }} />
          </View>
          <Text style={styles.connectionBio} numberOfLines={1}>
            {item.bio || 'Foray Athlete & Member'}
          </Text>
        </View>

        <TouchableOpacity
          style={styles.messageButton}
          onPress={() => {
            onClose();
            setTimeout(() => {
              onMessage(item);
            }, 100);
          }}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Ionicons name="chatbubble-ellipses-outline" size={15} color="#FFFFFF" />
          <Text style={styles.messageButtonText}>Chat</Text>
        </TouchableOpacity>
      </TouchableOpacity>
    );
  };

  const renderRequestItem = ({ item }: { item: any }) => {
    const requester = item.requester || {};
    const displayName = requester.first_name || 'Member';
    const avatarUrl = requester.avatar_url || getAvatarImageUrl(requester.first_name || requester.id);
    const initial = displayName.charAt(0).toUpperCase();
    const isProcessing = processingId === item.id;

    return (
      <View style={styles.requestCard}>
        <View style={styles.requestTopRow}>
          <View style={styles.avatarWrapper}>
            {requester.avatar_url ? (
              <Image source={{ uri: avatarUrl }} style={styles.avatar} />
            ) : (
              <View style={styles.avatarFallback}>
                <Text style={styles.avatarInitial}>{initial}</Text>
              </View>
            )}
          </View>

          <View style={styles.connectionInfo}>
            <View style={styles.nameRow}>
              <Text style={styles.connectionName} numberOfLines={1}>
                {displayName}
              </Text>
              <View style={styles.tagPill}>
                <Text style={styles.tagText}>Wants to connect</Text>
              </View>
            </View>
            <Text style={styles.connectionBio} numberOfLines={2}>
              {requester.bio || 'Wants to join your hobby activities and connect!'}
            </Text>
          </View>
        </View>

        <View style={styles.requestActionRow}>
          <TouchableOpacity
            style={styles.declineBtn}
            onPress={() => handleDecline(item)}
            disabled={isProcessing}
            activeOpacity={0.8}
          >
            <Text style={styles.declineBtnText}>Decline</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.acceptBtn}
            onPress={() => handleAccept(item)}
            disabled={isProcessing}
            activeOpacity={0.85}
          >
            {isProcessing ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <Ionicons name="checkmark" size={16} color="#FFFFFF" style={{ marginRight: 4 }} />
                <Text style={styles.acceptBtnText}>Accept</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Connections & Requests</Text>
            <Text style={styles.subtitle}>
              {connectedList.length} connected · {requestsList.length} pending
            </Text>
          </View>
          <TouchableOpacity
            style={styles.closeBtn}
            onPress={onClose}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="close" size={22} color="#0F172A" />
          </TouchableOpacity>
        </View>

        {/* Tab Switcher */}
        <View style={styles.tabsContainer}>
          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'connected' && styles.tabButtonActive]}
            onPress={() => setActiveTab('connected')}
            activeOpacity={0.8}
          >
            <Ionicons
              name="people"
              size={16}
              color={activeTab === 'connected' ? Colors.brand.greenDark : '#64748B'}
            />
            <Text
              style={[styles.tabText, activeTab === 'connected' && styles.tabTextActive]}
            >
              Connected ({connectedList.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'requests' && styles.tabButtonActive]}
            onPress={() => setActiveTab('requests')}
            activeOpacity={0.8}
          >
            <Ionicons
              name="person-add"
              size={16}
              color={activeTab === 'requests' ? Colors.brand.greenDark : '#64748B'}
            />
            <Text
              style={[styles.tabText, activeTab === 'requests' && styles.tabTextActive]}
            >
              Requests ({requestsList.length})
            </Text>
            {requestsList.length > 0 && (
              <View style={styles.requestBadge}>
                <Text style={styles.requestBadgeText}>{requestsList.length}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        {/* Tab 1: Connected */}
        {activeTab === 'connected' && (
          <View style={{ flex: 1 }}>
            {/* Search Bar */}
            {connectedList.length > 0 && (
              <View style={styles.searchContainer}>
                <Ionicons name="search" size={17} color="#64748B" style={styles.searchIcon} />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search connections..."
                  placeholderTextColor="#94A3B8"
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  clearButtonMode="while-editing"
                />
              </View>
            )}

            {connectedList.length > 0 ? (
              <FlatList
                data={filteredConnections}
                keyExtractor={(item) => item.id}
                renderItem={renderConnectedItem}
                contentContainerStyle={styles.listContent}
                showsVerticalScrollIndicator={false}
              />
            ) : (
              <View style={styles.emptyContainer}>
                <View style={styles.emptyIconCircle}>
                  <Ionicons name="people-outline" size={32} color="#0F172A" />
                </View>
                <Text style={styles.emptyTitle}>Meet people who get your hobbies</Text>
                <Text style={styles.emptySubtitle}>
                  Connect with players and hobbyists in your area to chat, plan sessions, and play together.
                </Text>
                <TouchableOpacity
                  style={styles.discoverBtn}
                  onPress={() => {
                    onClose();
                    onDiscoverPeople();
                  }}
                  activeOpacity={0.85}
                >
                  <Ionicons name="compass-outline" size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
                  <Text style={styles.discoverBtnText}>Discover People</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}

        {/* Tab 2: Requests */}
        {activeTab === 'requests' && (
          <View style={{ flex: 1 }}>
            {isLoadingRequests ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={Colors.brand.green} />
              </View>
            ) : requestsList.length > 0 ? (
              <FlatList
                data={requestsList}
                keyExtractor={(item) => item.id}
                renderItem={renderRequestItem}
                contentContainerStyle={styles.listContent}
                showsVerticalScrollIndicator={false}
              />
            ) : (
              <View style={styles.emptyContainer}>
                <View style={[styles.emptyIconCircle, { backgroundColor: '#F0FDF4' }]}>
                  <Ionicons name="mail-open-outline" size={32} color={Colors.brand.greenDark} />
                </View>
                <Text style={styles.emptyTitle}>No pending requests</Text>
                <Text style={styles.emptySubtitle}>
                  When other hobbyists send you a connection request, you'll see them right here to accept or decline.
                </Text>
              </View>
            )}
          </View>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#12141C',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing[4],
    paddingVertical: Spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: '#1E2330',
    backgroundColor: '#12141C',
  },
  title: {
    fontSize: FontSize.lg,
    fontFamily: FontFamily.bold,
    color: '#FFFFFF',
  },
  subtitle: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.regular,
    color: '#94A3B8',
    marginTop: 2,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#1E2330',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabsContainer: {
    flexDirection: 'row',
    backgroundColor: '#12141C',
    paddingHorizontal: Spacing[4],
    paddingVertical: Spacing[2],
    gap: Spacing[2],
    borderBottomWidth: 1,
    borderBottomColor: '#1E2330',
  },
  tabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    borderRadius: Radii.lg,
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#1E2330',
    gap: 6,
  },
  tabButtonActive: {
    backgroundColor: '#252A33',
    borderColor: '#303A49',
  },
  tabText: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.medium,
    color: '#94A3B8',
  },
  tabTextActive: {
    color: '#F5F7FA',
    fontFamily: FontFamily.semiBold,
  },
  requestBadge: {
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  requestBadgeText: {
    fontSize: 10,
    fontFamily: FontFamily.bold,
    color: '#FFFFFF',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12141C',
    marginHorizontal: Spacing[4],
    marginTop: Spacing[3],
    marginBottom: Spacing[1],
    paddingHorizontal: Spacing[3],
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: '#1E2330',
    height: 42,
  },
  searchIcon: {
    marginRight: Spacing[2],
  },
  searchInput: {
    flex: 1,
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: '#FFFFFF',
  },
  listContent: {
    padding: Spacing[4],
    gap: Spacing[3],
  },
  connectionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12141C',
    padding: Spacing[3],
    borderRadius: Radii.xl,
    borderWidth: 1,
    borderColor: '#1E2330',
  },
  requestCard: {
    backgroundColor: '#12141C',
    padding: Spacing[3.5],
    borderRadius: Radii.xl,
    borderWidth: 1,
    borderColor: '#1E2330',
    gap: Spacing[3],
  },
  requestTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  requestActionRow: {
    flexDirection: 'row',
    gap: Spacing[2.5],
    paddingTop: Spacing[1],
  },
  declineBtn: {
    flex: 1,
    height: 38,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: '#1E2330',
    backgroundColor: '#12141C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  declineBtnText: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.semiBold,
    color: '#94A3B8',
  },
  acceptBtn: {
    flex: 2,
    height: 38,
    borderRadius: Radii.lg,
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptBtnText: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.semiBold,
    color: '#F5F7FA',
  },
  avatarWrapper: {
    width: 48,
    height: 48,
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: '#12141C',
    marginRight: Spacing[3],
  },
  avatar: {
    width: '100%',
    height: '100%',
  },
  avatarFallback: {
    width: '100%',
    height: '100%',
    backgroundColor: '#12141C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: FontSize.md,
    fontFamily: FontFamily.bold,
    color: '#94A3B8',
  },
  connectionInfo: {
    flex: 1,
    marginRight: Spacing[2],
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  connectionName: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.bold,
    color: '#FFFFFF',
  },
  connectionBio: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.regular,
    color: '#94A3B8',
  },
  tagPill: {
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: Radii.full,
    marginLeft: 6,
  },
  tagText: {
    fontSize: 10,
    fontFamily: FontFamily.medium,
    color: '#F5F7FA',
  },
  messageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    paddingHorizontal: Spacing[3],
    paddingVertical: Spacing[2],
    borderRadius: Radii.full,
    gap: 4,
  },
  messageButtonText: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.semiBold,
    color: '#F5F7FA',
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing[6],
    paddingVertical: Spacing[10],
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#1E2330',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing[3],
  },
  emptyTitle: {
    fontSize: FontSize.md,
    fontFamily: FontFamily.bold,
    color: '#FFFFFF',
    marginBottom: Spacing[1],
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.regular,
    color: '#94A3B8',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: Spacing[5],
  },
  discoverBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    paddingHorizontal: Spacing[5],
    paddingVertical: Spacing[3],
    borderRadius: Radii.full,
  },
  discoverBtnText: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.semiBold,
    color: '#F5F7FA',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

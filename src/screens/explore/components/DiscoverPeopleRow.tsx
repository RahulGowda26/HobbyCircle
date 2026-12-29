// DiscoverPeopleRow — Redesigned Continuous People Directory Row
// Clean, minimal, native social app design (Instagram-style connection simplicity)
// Features: 64dp circular avatar, Display Name, Unique @username, Real Mutual Connections,
// Real Matching Engine Compatibility %, and Instagram-style Connect lifecycle buttons.
// Continuous layout with thin dividers (#F1F5F9) instead of separate boxed cards.

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontFamily } from '../../../theme';
import { AppDialog } from '../../../components/ui';
import type { UserMatchProfile } from '../../../types/explore';

import { getAvatarImageUrl } from '../../../constants/images';
import { ProfileService } from '../../../services/profile.service';
import { ConnectionService } from '../../../services/connection.service';

interface DiscoverPeopleRowProps {
  match: UserMatchProfile;
  currentUserId?: string;
  onPress: () => void;
  onConnect: () => void;
  onCancelRequest?: () => void;
  onAccept?: () => void;
  onDecline?: () => void;
  onMessage?: () => void;
  onRemoveConnection?: () => void;
  onViewMutuals?: (profiles: any[]) => void;
  isConnecting?: boolean;
}

export const DiscoverPeopleRow = React.memo(function DiscoverPeopleRow({
  match,
  currentUserId,
  onPress,
  onConnect,
  onCancelRequest,
  onAccept,
  onDecline,
  onMessage,
  onRemoveConnection,
  onViewMutuals,
  isConnecting,
}: DiscoverPeopleRowProps) {
  const { profile, connectionStatus, isConnectionRequester } = match;
  const firstName = profile.first_name || 'Member';
  const handle = ProfileService.formatHandle(profile);
  const avatarUrl = profile.avatar_url || getAvatarImageUrl(firstName);

  const isConnected = connectionStatus === 'accepted';
  const isPending = connectionStatus === 'pending';
  const isOutgoingPending = isPending && isConnectionRequester !== false;
  const isIncomingPending = isPending && isConnectionRequester === false;

  const [imgFailed, setImgFailed] = useState(false);
  const [mutualData, setMutualData] = useState<{ count: number; profiles: any[] }>({
    count: 0,
    profiles: [],
  });

  useEffect(() => {
    setImgFailed(false);
  }, [profile.id, profile.avatar_url]);

  // Derive mutual connections strictly from authentic connection data
  useEffect(() => {
    let isCurrent = true;
    if (currentUserId && profile.id && currentUserId !== profile.id) {
      ConnectionService.getMutualConnections(currentUserId, profile.id)
        .then((res) => {
          if (isCurrent && res && res.count > 0) {
            setMutualData(res);
          }
        })
        .catch(() => {});
    }
    return () => {
      isCurrent = false;
    };
  }, [currentUserId, profile.id]);

  // Handle tap on "Requested" button -> offer Cancel option
  const handleRequestedPress = async () => {
    const confirmed = await AppDialog.confirm({
      title: 'Pending Request',
      message: `You sent a connection request to ${firstName}. Would you like to withdraw it?`,
      confirmText: 'Withdraw Request',
      cancelText: 'Keep Waiting',
      isDestructive: true,
    });
    if (confirmed && onCancelRequest) {
      onCancelRequest();
    }
  };

  // Handle tap on "Connected" button -> offer Message or Remove option
  const handleConnectedPress = () => {
    AppDialog.show({
      title: firstName,
      message: 'You are connected on HobbiCircle.',
      buttons: [
        {
          text: 'Message',
          onPress: () => onMessage && onMessage(),
        },
        ...(onRemoveConnection
          ? [
              {
                text: 'Remove Connection',
                style: 'destructive' as const,
                onPress: async () => {
                  const conf = await AppDialog.confirm({
                    title: 'Remove Connection',
                    message: `Are you sure you want to remove ${firstName} from your connections?`,
                    confirmText: 'Remove',
                    cancelText: 'Cancel',
                    isDestructive: true,
                  });
                  if (conf) onRemoveConnection();
                },
              },
            ]
          : []),
        { text: 'Cancel', style: 'cancel' as const },
      ],
    });
  };


  // Match score explanation
  const matchScore = match.matchScore || 0;
  const matchExplanation = match.sharedHobbyName
    ? `Shares ${match.sharedHobbyName}`
    : match.availabilitySummary
    ? match.availabilitySummary
    : null;

  return (
    <View style={styles.container}>
      {/* Left + Center: Tapping opens Member Profile screen */}
      <TouchableOpacity
        style={styles.profileTapArea}
        activeOpacity={0.7}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`View ${firstName}'s profile`}
      >
        {/* 1. Left: Circular Profile Photo (64dp) */}
        <View style={styles.avatarContainer}>
          {avatarUrl && !imgFailed ? (
            <Image
              source={{ uri: avatarUrl }}
              style={styles.avatarImage}
              resizeMode="cover"
              onError={() => setImgFailed(true)}
            />
          ) : (
            <View style={[styles.avatarImage, styles.avatarFallback]}>
              <Text style={styles.avatarFallbackText}>
                {firstName.charAt(0).toUpperCase()}
              </Text>
            </View>
          )}
        </View>

        {/* 2. Center: Identity & Context Hierarchy */}
        <View style={styles.infoCol}>
          {/* Display Name */}
          <Text style={styles.displayNameText} numberOfLines={1}>
            {firstName}
          </Text>

          {/* Unique @username */}
          <Text style={styles.handleText} numberOfLines={1}>
            {handle}
          </Text>

          {/* Mutual connections (only when count > 0 from authentic connection records) */}
          {mutualData.count > 0 && (
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => {
                if (onViewMutuals && mutualData.profiles.length > 0) {
                  onViewMutuals(mutualData.profiles);
                } else {
                  onPress();
                }
              }}
              hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
            >
              <Text style={styles.mutualText} numberOfLines={1}>
                {mutualData.count} mutual connection{mutualData.count > 1 ? 's' : ''}
              </Text>
            </TouchableOpacity>
          )}

          {/* Match percentage / compact shared detail (from matching engine) */}
          {matchScore > 0 && (
            <Text style={styles.matchScoreText} numberOfLines={1}>
              {matchScore}% hobby match{matchExplanation ? ` · ${matchExplanation}` : ''}
            </Text>
          )}
        </View>
      </TouchableOpacity>

      {/* 3. Right: Compact Connect Action (never opens profile accidentally) */}
      <View style={styles.actionCol}>
        {isConnecting ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="small" color={Colors.brand.primary} />
          </View>
        ) : isConnected ? (
          <TouchableOpacity
            style={styles.connectedBtn}
            activeOpacity={0.75}
            onPress={handleConnectedPress}
            accessibilityRole="button"
            accessibilityLabel={`Connected with ${firstName}. Tap for options`}
          >
            <Ionicons name="checkmark" size={14} color="#0F172A" style={styles.btnIcon} />
            <Text style={styles.connectedBtnText}>Connected</Text>
          </TouchableOpacity>
        ) : isIncomingPending ? (
          <View style={styles.incomingActionsRow}>
            <TouchableOpacity
              style={styles.acceptBtn}
              activeOpacity={0.8}
              onPress={onAccept || onConnect}
              accessibilityRole="button"
              accessibilityLabel={`Accept connection request from ${firstName}`}
            >
              <Text style={styles.acceptBtnText}>Accept</Text>
            </TouchableOpacity>
            {onDecline && (
              <TouchableOpacity
                style={styles.declineBtn}
                activeOpacity={0.8}
                onPress={onDecline}
                accessibilityRole="button"
                accessibilityLabel={`Decline connection request from ${firstName}`}
              >
                <Ionicons name="close" size={14} color="#64748B" />
              </TouchableOpacity>
            )}
          </View>
        ) : isOutgoingPending ? (
          <TouchableOpacity
            style={styles.requestedBtn}
            activeOpacity={0.75}
            onPress={handleRequestedPress}
            accessibilityRole="button"
            accessibilityLabel={`Connection request sent to ${firstName}. Tap to cancel`}
          >
            <Ionicons name="time-outline" size={13} color="#475569" style={styles.btnIcon} />
            <Text style={styles.requestedBtnText}>Requested</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={styles.connectBtn}
            activeOpacity={0.85}
            onPress={onConnect}
            accessibilityRole="button"
            accessibilityLabel={`Connect with ${firstName}`}
          >
            <Text style={styles.connectBtnText}>Connect</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12141C',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#1E2330',
  },
  profileTapArea: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 10,
  },
  avatarContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    overflow: 'hidden',
    backgroundColor: '#12141C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImage: {
    width: 64,
    height: 64,
    borderRadius: 32,
  },
  avatarFallback: {
    backgroundColor: '#12141C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarFallbackText: {
    fontFamily: FontFamily.bold,
    fontSize: 24,
    color: '#94A3B8',
  },
  infoCol: {
    flex: 1,
    marginLeft: 14,
    justifyContent: 'center',
  },
  displayNameText: {
    fontFamily: FontFamily.bold,
    fontSize: 15.5,
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  handleText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#94A3B8',
    marginTop: 1,
  },
  mutualText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 2.5,
  },
  matchScoreText: {
    fontFamily: FontFamily.medium,
    fontSize: 11.5,
    color: '#B0B3B8',
    marginTop: 2,
  },
  actionCol: {
    justifyContent: 'center',
    alignItems: 'flex-end',
    minWidth: 92,
  },
  loadingBox: {
    width: 92,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  connectBtn: {
    backgroundColor: '#292C30',
    borderWidth: 1,
    borderColor: '#1E2330',
    paddingHorizontal: 18,
    paddingVertical: 7.5,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 88,
  },
  connectBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#FFFFFF',
    letterSpacing: -0.1,
  },
  requestedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
    paddingHorizontal: 14,
    paddingVertical: 7.5,
    borderRadius: 18,
    minWidth: 92,
  },
  requestedBtnText: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    color: '#FBBF24',
    letterSpacing: -0.1,
  },
  connectedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
    paddingHorizontal: 12,
    paddingVertical: 6.5,
    borderRadius: 18,
    minWidth: 92,
  },
  connectedBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12.5,
    color: '#34D399',
    letterSpacing: -0.1,
  },
  incomingActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  acceptBtn: {
    backgroundColor: '#292C30',
    borderWidth: 1,
    borderColor: '#1E2330',
    paddingHorizontal: 14,
    paddingVertical: 7.5,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12.5,
    color: '#FFFFFF',
  },
  declineBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#1E2330',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnIcon: {
    marginRight: 4,
  },
});

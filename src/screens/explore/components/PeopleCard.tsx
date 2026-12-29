// PeopleCard — Clean white card displaying a matched peer with realistic portrait photo and action CTA

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontFamily, FontSize, Spacing, Radii } from '../../../theme';
import { Button } from '../../../components/ui';
import type { UserMatchProfile } from '../../../types/explore';
import { getAvatarImageUrl } from '../../../constants/images';

interface PeopleCardProps {
  match: UserMatchProfile;
  onPress: () => void;
  onConnect: () => void;
  onMessage?: () => void;
  isConnecting?: boolean;
}

export function PeopleCard({ match, onPress, onConnect, onMessage, isConnecting }: PeopleCardProps) {
  const { profile, sharedHobbyName, sharedSkillLevel, availabilitySummary, distanceKm, city, connectionStatus } = match;

  // Format skill level nicely
  const formattedSkill = (sharedSkillLevel || 'beginner')
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

  // Format distance
  const locationText = distanceKm != null
    ? `${distanceKm} km away`
    : city || 'Nearby';

  const isConnected = connectionStatus === 'accepted';
  const isRequested = connectionStatus === 'pending' && match.isConnectionRequester === true;
  const isPendingForMe = connectionStatus === 'pending' && match.isConnectionRequester === false;

  const avatarUrl = profile.avatar_url || getAvatarImageUrl(profile.first_name || profile.id);
  const [imgFailed, setImgFailed] = React.useState(false);

  React.useEffect(() => {
    setImgFailed(false);
  }, [profile.id, profile.avatar_url]);

  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.88}
      onPress={onPress}
    >
      <View style={styles.headerRow}>
        {/* Profile Avatar / Initial Fallback */}
        <View style={styles.avatarContainer}>
          {profile.avatar_url && !imgFailed ? (
            <Image
              source={{ uri: profile.avatar_url }}
              style={styles.avatar}
              resizeMethod="resize"
              onError={() => setImgFailed(true)}
            />
          ) : (
            <View style={styles.initialFallback}>
              <Text style={styles.initialText}>{(profile.first_name || 'U').charAt(0).toUpperCase()}</Text>
            </View>
          )}
        </View>

        {/* User Info */}
        <View style={styles.infoCol}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>
              {profile.first_name}
            </Text>
          </View>

          <View style={styles.locationRow}>
            <Ionicons name="location-outline" size={13} color={Colors.neutral.gray500} />
            <Text style={styles.locationText}>{locationText}</Text>
          </View>
        </View>
      </View>

      {/* Main Hobby & Skill Tag */}
      {Boolean(sharedHobbyName) && (
        <View style={styles.hobbyRow}>
          <View style={styles.hobbyPill}>
            <Text style={styles.hobbyPillText}>
              {sharedHobbyName} • {formattedSkill}
            </Text>
          </View>
        </View>
      )}

      {/* Details Row: Availability & Playstyle */}
      <View style={styles.metaRow}>
        <View style={styles.metaItem}>
          <Ionicons name="time-outline" size={14} color={Colors.neutral.gray500} />
          <Text style={styles.metaText} numberOfLines={1}>
            {availabilitySummary || 'Flexible'}
          </Text>
        </View>

        {match.playstyles.length > 0 && (
          <View style={styles.metaItem}>
            <Ionicons name="sparkles-outline" size={14} color={Colors.brand.primary} />
            <Text style={styles.metaText} numberOfLines={1}>
              {match.playstyles[0].playstyle.replace('_', ' ')}
            </Text>
          </View>
        )}
      </View>

      {/* Bio snippet if available */}
      {Boolean(profile.bio) && (
        <Text style={styles.bio} numberOfLines={2}>
          "{profile.bio}"
        </Text>
      )}

      {/* Action Footer */}
      <View style={styles.footer}>
        <Button
          title={
            isConnected
              ? 'Message'
              : isRequested
              ? 'Requested'
              : isPendingForMe
              ? 'Accept'
              : 'Connect'
          }
          variant={
            isConnected
              ? 'outline'
              : isRequested
              ? 'secondary'
              : 'primary'
          }
          size="sm"
          disabled={isRequested || isConnecting}
          isLoading={isConnecting}
          onPress={isConnected ? (onMessage || onPress) : onConnect}
        />
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'transparent',
    borderRadius: Radii.card,
    paddingVertical: Spacing[4],
    paddingHorizontal: 0,
    marginBottom: Spacing[1],
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.07)',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing[3],
  },
  avatarContainer: {
    marginRight: Spacing[3],
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#0C111A',
  },
  initialFallback: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#101722',
    alignItems: 'center',
    justifyContent: 'center',
  },
  initialText: {
    fontSize: 18,
    fontFamily: FontFamily.bold,
    color: '#F5F5F5',
  },
  infoCol: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  name: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.card, // 16px
    color: '#FFFFFF',
    flex: 1,
    marginRight: Spacing[2],
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  locationText: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.metadata, // 12px
    color: '#94A3B8',
  },
  hobbyRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: Spacing[2],
  },
  hobbyPill: {
    backgroundColor: 'rgba(166,187,88,0.12)',
    paddingHorizontal: Spacing[2.5],
    paddingVertical: 4,
    borderRadius: Radii.chip,
  },
  hobbyPillText: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.metadata,
    color: '#A6BB58',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing[3],
    marginBottom: Spacing[2],
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.metadata, // 12px
    color: '#94A3B8',
    textTransform: 'capitalize',
  },
  bio: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.metadata, // 12px
    color: '#64748B',
    fontStyle: 'italic',
    marginTop: 2,
    marginBottom: Spacing[3],
  },
  footer: {
    marginTop: Spacing[2],
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.08)',
    paddingTop: Spacing[3],
  },
});

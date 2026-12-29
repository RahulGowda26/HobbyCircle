// ChatCards — Rich interactive message cards for Activity, Venue, Profile, Poll, Location, Document
// Built strictly adhering to HobbyCircle neutral dark theme (black, charcoal, gray, white)

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Linking,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Colors, FontFamily, FontSize, Spacing, Radii } from '../../../theme';
import { ChatMediaService } from '../../../services/chat-media.service';

// ── Activity Card ──────────────────────────────────────────────────
export interface ActivityCardData {
  id: string;
  title: string;
  category: string;
  scheduled_at?: string;
  location_name?: string;
  participant_count?: number;
  max_participants?: number;
}

export function ActivityCardView({
  data,
  onPress,
}: {
  data: ActivityCardData;
  onPress: (activityId: string) => void;
}) {
  const dateFormatted = data.scheduled_at
    ? new Date(data.scheduled_at).toLocaleDateString([], {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })
    : 'Date TBD';

  return (
    <View style={styles.cardContainer}>
      <View style={styles.cardHeader}>
        <View style={styles.categoryBadge}>
          <Ionicons name="calendar-outline" size={13} color="#FFFFFF" />
          <Text style={styles.categoryBadgeText}>{data.category || 'Activity'}</Text>
        </View>
        <Text style={styles.activitySpotBadge}>
          {data.participant_count || 1} / {data.max_participants || 10} spots
        </Text>
      </View>

      <Text style={styles.cardTitle} numberOfLines={2}>
        {data.title}
      </Text>

      <View style={styles.cardMetaRow}>
        <Ionicons name="time-outline" size={14} color="#888E9B" />
        <Text style={styles.cardMetaText}>{dateFormatted}</Text>
      </View>

      {data.location_name ? (
        <View style={styles.cardMetaRow}>
          <Ionicons name="location-outline" size={14} color="#888E9B" />
          <Text style={styles.cardMetaText} numberOfLines={1}>
            {data.location_name}
          </Text>
        </View>
      ) : null}

      <TouchableOpacity
        style={styles.cardActionBtn}
        onPress={() => onPress(data.id)}
        activeOpacity={0.8}
      >
        <Text style={styles.cardActionBtnText}>View Activity</Text>
        <Ionicons name="arrow-forward" size={14} color="#050505" />
      </TouchableOpacity>
    </View>
  );
}

// ── Venue / Turf Card ──────────────────────────────────────────────
export interface VenueCardData {
  id: string;
  name: string;
  address?: string;
  distance?: string | number;
  rating?: number;
  sports?: string[];
  image?: string;
}

export function VenueCardView({
  data,
  onPress,
}: {
  data: VenueCardData;
  onPress: (venueId: string) => void;
}) {
  return (
    <View style={styles.cardContainer}>
      {data.image ? (
        <Image source={{ uri: data.image }} style={styles.venueImage} resizeMode="cover" />
      ) : (
        <View style={styles.venuePlaceholderImage}>
          <Ionicons name="business-outline" size={28} color="#888E9B" />
        </View>
      )}

      <View style={styles.cardBody}>
        <View style={styles.venueTitleRow}>
          <Text style={styles.cardTitle} numberOfLines={1}>
            {data.name}
          </Text>
          {data.rating ? (
            <View style={styles.ratingRow}>
              <Ionicons name="star" size={13} color="#FFFFFF" />
              <Text style={styles.ratingText}>{data.rating}</Text>
            </View>
          ) : null}
        </View>

        {data.address ? (
          <View style={styles.cardMetaRow}>
            <Ionicons name="location-outline" size={13} color="#888E9B" />
            <Text style={styles.cardMetaText} numberOfLines={1}>
              {data.address} {data.distance ? `• ${data.distance}` : ''}
            </Text>
          </View>
        ) : null}

        {data.sports && data.sports.length > 0 ? (
          <View style={styles.tagRow}>
            {data.sports.slice(0, 3).map((sport) => (
              <View key={sport} style={styles.tagChip}>
                <Text style={styles.tagChipText}>{sport}</Text>
              </View>
            ))}
          </View>
        ) : null}

        <TouchableOpacity
          style={styles.cardActionBtn}
          onPress={() => onPress(data.id)}
          activeOpacity={0.8}
        >
          <Text style={styles.cardActionBtnText}>View Venue</Text>
          <Ionicons name="arrow-forward" size={14} color="#050505" />
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ── Contact / Profile Card ─────────────────────────────────────────
export interface ProfileCardData {
  id: string;
  name: string;
  avatarUrl?: string | null;
  bio?: string;
  hobby?: string;
}

export function ProfileCardView({
  data,
  onPress,
}: {
  data: ProfileCardData;
  onPress: (userId: string) => void;
}) {
  return (
    <View style={styles.cardContainer}>
      <View style={styles.profileHeaderRow}>
        {data.avatarUrl ? (
          <Image source={{ uri: data.avatarUrl }} style={styles.profileAvatar} />
        ) : (
          <View style={styles.profileAvatarPlaceholder}>
            <Ionicons name="person" size={20} color="#888E9B" />
          </View>
        )}
        <View style={styles.profileInfoCol}>
          <Text style={styles.cardTitle} numberOfLines={1}>
            {data.name}
          </Text>
          <Text style={styles.profileHobbyText} numberOfLines={1}>
            {data.hobby || 'Foray Member'}
          </Text>
        </View>
      </View>

      {data.bio ? (
        <Text style={styles.profileBioText} numberOfLines={2}>
          {data.bio}
        </Text>
      ) : null}

      <TouchableOpacity
        style={styles.cardActionBtn}
        onPress={() => onPress(data.id)}
        activeOpacity={0.8}
      >
        <Text style={styles.cardActionBtnText}>View Profile</Text>
        <Ionicons name="arrow-forward" size={14} color="#050505" />
      </TouchableOpacity>
    </View>
  );
}

// ── Poll Card ──────────────────────────────────────────────────────
export interface PollOption {
  id: string;
  text: string;
  votes: string[]; // user IDs who voted
}

export interface PollCardData {
  id: string;
  question: string;
  options: PollOption[];
  creatorId?: string;
  totalVotes?: number;
}

export function PollCardView({
  data,
  currentUserId,
  onVote,
}: {
  data: PollCardData;
  currentUserId: string;
  onVote: (pollId: string, optionId: string) => void;
}) {
  const totalVotes = data.options.reduce((acc, opt) => acc + (opt.votes?.length || 0), 0);

  return (
    <View style={styles.cardContainer}>
      <View style={styles.pollHeader}>
        <Ionicons name="bar-chart-outline" size={16} color="#FFFFFF" />
        <Text style={styles.pollLabel}>Poll</Text>
      </View>

      <Text style={styles.pollQuestion}>{data.question}</Text>

      <View style={styles.pollOptionsContainer}>
        {data.options.map((opt) => {
          const voteCount = opt.votes?.length || 0;
          const percentage = totalVotes > 0 ? Math.round((voteCount / totalVotes) * 100) : 0;
          const hasVoted = opt.votes?.includes(currentUserId);

          return (
            <TouchableOpacity
              key={opt.id}
              style={[styles.pollOptionBar, hasVoted && styles.pollOptionBarVoted]}
              onPress={() => onVote(data.id, opt.id)}
              activeOpacity={0.7}
            >
              {/* Progress fill */}
              <View
                style={[
                  styles.pollOptionFill,
                  { width: `${percentage}%` },
                  hasVoted && styles.pollOptionFillVoted,
                ]}
              />

              <View style={styles.pollOptionContent}>
                <View style={styles.pollOptionLeft}>
                  {hasVoted ? (
                    <Ionicons name="checkmark-circle" size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
                  ) : (
                    <View style={styles.pollRadioEmpty} />
                  )}
                  <Text style={[styles.pollOptionText, hasVoted && styles.pollOptionTextVoted]}>
                    {opt.text}
                  </Text>
                </View>
                <Text style={styles.pollOptionPercent}>
                  {voteCount} ({percentage}%)
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>

      <Text style={styles.pollFooter}>
        {totalVotes} {totalVotes === 1 ? 'vote' : 'votes'} • Tap option to vote
      </Text>
    </View>
  );
}

// ── Location Card ──────────────────────────────────────────────────
export interface LocationCardData {
  latitude: number;
  longitude: number;
  name?: string;
  city?: string;
}

export function LocationCardView({ data }: { data: LocationCardData }) {
  const handleOpenMaps = () => {
    const url = `https://maps.google.com/?q=${data.latitude},${data.longitude}`;
    Linking.openURL(url).catch(() => {});
  };

  return (
    <View style={styles.cardContainer}>
      <View style={styles.locationHeaderRow}>
        <View style={styles.locationPinCircle}>
          <Ionicons name="location" size={20} color="#050505" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle} numberOfLines={1}>
            {data.name || 'Shared Location'}
          </Text>
          <Text style={styles.cardMetaText}>
            {data.latitude.toFixed(4)}, {data.longitude.toFixed(4)}
          </Text>
        </View>
      </View>

      <TouchableOpacity style={styles.cardActionBtn} onPress={handleOpenMaps} activeOpacity={0.8}>
        <Text style={styles.cardActionBtnText}>Open in Maps</Text>
        <Ionicons name="navigate-outline" size={14} color="#050505" />
      </TouchableOpacity>
    </View>
  );
}

// ── Document Card ──────────────────────────────────────────────────
export interface DocumentCardData {
  title: string;
  format?: string;
  size?: string;
  date?: string;
}

export function DocumentCardView({
  data,
  onPress,
}: {
  data: DocumentCardData;
  onPress: () => void;
}) {
  return (
    <View style={styles.cardContainer}>
      <View style={styles.docHeaderRow}>
        <View style={styles.docIconBox}>
          <Ionicons name="document-text-outline" size={22} color="#FFFFFF" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle} numberOfLines={2}>
            {data.title}
          </Text>
          <Text style={styles.cardMetaText}>
            {data.format || 'PDF'} • {data.size || '120 KB'}
          </Text>
        </View>
      </View>

      <TouchableOpacity style={styles.cardActionBtn} onPress={onPress} activeOpacity={0.8}>
        <Text style={styles.cardActionBtnText}>View Document</Text>
        <Ionicons name="download-outline" size={14} color="#050505" />
      </TouchableOpacity>
    </View>
  );
}

// ── Reply Quote View ───────────────────────────────────────────────
export function ReplyQuoteView({
  author,
  snippet,
}: {
  author: string;
  snippet: string;
}) {
  return (
    <View style={styles.replyQuoteBox}>
      <View style={styles.replyAccentBar} />
      <View style={styles.replyContentCol}>
        <Text style={styles.replyAuthor} numberOfLines={1}>
          {author}
        </Text>
        <Text style={styles.replySnippet} numberOfLines={1}>
          {snippet}
        </Text>
      </View>
    </View>
  );
}

// ── Reactions Row View ─────────────────────────────────────────────
export function ReactionsRowView({
  reactions,
  currentUserId,
  onToggleReaction,
}: {
  reactions: { [emoji: string]: string[] };
  currentUserId: string;
  onToggleReaction: (emoji: string) => void;
}) {
  const entries = Object.entries(reactions).filter(([_, voters]) => voters && voters.length > 0);
  if (entries.length === 0) return null;

  return (
    <View style={styles.reactionsRow}>
      {entries.map(([emoji, voters]) => {
        const hasMyVote = voters.includes(currentUserId);
        return (
          <TouchableOpacity
            key={emoji}
            style={[styles.reactionPill, hasMyVote && styles.reactionPillActive]}
            onPress={() => onToggleReaction(emoji)}
            activeOpacity={0.7}
          >
            <Text style={styles.reactionPillEmoji}>{emoji}</Text>
            <Text style={[styles.reactionPillCount, hasMyVote && styles.reactionPillCountActive]}>
              {voters.length}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

// ── Voice Note Card ────────────────────────────────────────────────
export interface VoiceCardData {
  mediaPath: string;
  duration?: number;
}

export function VoiceCardView({
  data,
  isMine,
}: {
  data: VoiceCardData;
  isMine?: boolean;
}) {
  const [signedUrl, setSignedUrl] = useState<string | null>(() =>
    ChatMediaService.getCachedSignedUrl(data.mediaPath)
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackPosition, setPlaybackPosition] = useState(0);
  const [soundDuration, setSoundDuration] = useState(data.duration || 0);
  const [mediaError, setMediaError] = useState(false);
  const [isLoadingMedia, setIsLoadingMedia] = useState(!signedUrl);

  // Load signed URL if not cached
  useEffect(() => {
    let active = true;
    if (!signedUrl && data.mediaPath) {
      setIsLoadingMedia(true);
      setMediaError(false);
      ChatMediaService.getSignedUrl(data.mediaPath)
        .then((url) => {
          if (active) {
            setSignedUrl(url);
            setIsLoadingMedia(false);
          }
        })
        .catch((err) => {
          console.warn('[VoiceCardView] getSignedUrl error:', err);
          if (active) {
            setMediaError(true);
            setIsLoadingMedia(false);
          }
        });
    }
    return () => {
      active = false;
    };
  }, [data.mediaPath, signedUrl]);

  // Audio player hook
  const player = useAudioPlayer(signedUrl || undefined);
  const status = useAudioPlayerStatus(player);

  useEffect(() => {
    if (status) {
      setIsPlaying(status.playing);
      if (status.currentTime != null) {
        setPlaybackPosition(status.currentTime);
      }
      if (status.duration && status.duration > 0) {
        setSoundDuration(status.duration);
      }
      if (status.error) setMediaError(true);
    }
  }, [status]);

  const handleTogglePlay = () => {
    if (!signedUrl || !player) return;
    if (status.playing) {
      player.pause();
    } else {
      if (status.currentTime && status.duration && status.currentTime >= status.duration) {
        player.seekTo(0);
      }
      player.play();
    }
  };

  const handleRetry = () => {
    setIsLoadingMedia(true);
    setMediaError(false);
    ChatMediaService.refreshSignedUrl(data.mediaPath)
      .then(setSignedUrl)
      .catch(() => setMediaError(true))
      .finally(() => setIsLoadingMedia(false));
  };

  const formatSecs = (sec: number) => {
    const s = Math.floor(sec || 0);
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${m}:${rem < 10 ? '0' : ''}${rem}`;
  };

  // 18 waveform bars
  const barHeights = [8, 14, 20, 12, 18, 24, 16, 22, 14, 18, 22, 12, 16, 24, 18, 14, 10, 6];
  const progressRatio = soundDuration > 0 ? playbackPosition / soundDuration : 0;
  const activeBarsCount = Math.floor(progressRatio * barHeights.length);

  return (
    <View style={[styles.voiceBubbleContainer, isMine && styles.voiceBubbleMine]}>
      <TouchableOpacity
        style={styles.voicePlayBtn}
        onPress={mediaError ? handleRetry : handleTogglePlay}
        disabled={isLoadingMedia}
        activeOpacity={0.8}
        accessibilityLabel={mediaError ? 'Retry loading voice message' : isPlaying ? 'Pause voice message' : 'Play voice message'}
      >
        {isLoadingMedia ? (
          <ActivityIndicator size="small" color="#050505" />
        ) : (
          <Ionicons
            name={mediaError ? 'refresh' : isPlaying ? 'pause' : 'play'}
            size={16}
            color="#050505"
            style={!isPlaying && !mediaError ? { marginLeft: 2 } : undefined}
          />
        )}
      </TouchableOpacity>

      <View style={styles.voiceWaveformCol}>
        <View style={styles.voiceWaveformRow}>
          {barHeights.map((h, i) => {
            const isActive = i <= activeBarsCount;
            return (
              <View
                key={i}
                style={[
                  styles.voiceBar,
                  { height: h },
                  isActive ? styles.voiceBarActive : styles.voiceBarInactive,
                ]}
              />
            );
          })}
        </View>

        <View style={styles.voiceTimeRow}>
          <Text style={styles.voiceTimeText}>
            {mediaError ? 'Unavailable • tap to retry' : `${formatSecs(playbackPosition)} / ${formatSecs(soundDuration)}`}
          </Text>
          <View style={styles.voiceTypeIndicator}>
            <Ionicons name="mic" size={10} color="#888E9B" />
            <Text style={styles.voiceTypeText}>Voice</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

// ── Video Card ─────────────────────────────────────────────────────
export interface VideoCardData {
  mediaPath: string;
  duration?: number;
  width?: number;
  height?: number;
  caption?: string;
}

export function VideoCardView({
  data,
  onPress,
}: {
  data: VideoCardData;
  onPress: (signedUrl: string) => void;
}) {
  const [signedUrl, setSignedUrl] = useState<string | null>(() =>
    ChatMediaService.getCachedSignedUrl(data.mediaPath)
  );

  useEffect(() => {
    let active = true;
    if (!signedUrl && data.mediaPath) {
      ChatMediaService.getSignedUrl(data.mediaPath)
        .then((url) => {
          if (active) setSignedUrl(url);
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [data.mediaPath, signedUrl]);

  const formatSecs = (sec: number) => {
    const s = Math.floor(sec || 0);
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${m}:${rem < 10 ? '0' : ''}${rem}`;
  };

  return (
    <TouchableOpacity
      style={styles.videoCardContainer}
      activeOpacity={0.9}
      onPress={() => signedUrl && onPress(signedUrl)}
      disabled={!signedUrl}
    >
      <View style={styles.videoThumbnailWrapper}>
        <View style={styles.videoPlayOverlay}>
          <View style={styles.videoPlayIconCircle}>
            {!signedUrl ? (
              <ActivityIndicator size="small" color="#E5C49A" />
            ) : (
              <Ionicons name="play" size={22} color="#E9E4DC" style={{ marginLeft: 2 }} />
            )}
          </View>
        </View>
        {data.duration ? (
          <View style={styles.videoDurationBadge}>
            <Ionicons name="videocam" size={11} color="#E9E4DC" />
            <Text style={styles.videoDurationText}>{formatSecs(data.duration)}</Text>
          </View>
        ) : null}
      </View>
      {data.caption && data.caption !== '🎥 Video' ? (
        <Text style={styles.videoCaptionText}>{data.caption}</Text>
      ) : null}
    </TouchableOpacity>
  );
}

// ── Helper Detectors & Parsers ─────────────────────────────────────
export type CardType =
  | 'activity'
  | 'venue'
  | 'profile'
  | 'poll'
  | 'location'
  | 'document'
  | 'reply'
  | 'voice'
  | 'video'
  | 'text';

export function detectCardType(content: string): CardType {
  if (!content) return 'text';
  if (content.startsWith('[ACTIVITY_CARD]:')) return 'activity';
  if (content.startsWith('[VENUE_CARD]:')) return 'venue';
  if (content.startsWith('[PROFILE_CARD]:')) return 'profile';
  if (content.startsWith('[POLL_CARD]:')) return 'poll';
  if (content.startsWith('[LOCATION_CARD]:')) return 'location';
  if (content.startsWith('[DOCUMENT_CARD]:')) return 'document';
  if (content.startsWith('[VOICE_CARD]:') || (content.includes('VOICE_CARD') && content.includes('mediaPath'))) return 'voice';
  if (content.startsWith('[VIDEO_CARD]:') || content.includes('VIDEO_CARD')) return 'video';
  if (content.startsWith('[REPLY:')) return 'reply';
  return 'text';
}

export function parseCardData<T>(content: string, prefix: string): T | null {
  try {
    if (content.startsWith(prefix)) {
      const raw = content.slice(prefix.length).trim();
      return JSON.parse(raw) as T;
    }
    const match = content.match(/\{[\s\S]*\}/);
    if (match) {
      return JSON.parse(match[0]) as T;
    }
    return null;
  } catch (err) {
    try {
      const match = content.match(/\{[\s\S]*\}/);
      if (match) {
        return JSON.parse(match[0]) as T;
      }
    } catch {}
    return null;
  }
}

export function parseReply(content: string): {
  reply: { id: string; author: string; text: string } | null;
  text: string;
} {
  if (!content.startsWith('[REPLY:')) {
    return { reply: null, text: content };
  }

  try {
    const closingIndex = content.indexOf(']\n');
    if (closingIndex !== -1) {
      const jsonStr = content.slice(7, closingIndex);
      const replyObj = JSON.parse(jsonStr);
      const remainingText = content.slice(closingIndex + 2);
      return { reply: replyObj, text: remainingText };
    }
  } catch (err) {
    // fallback
  }

  return { reply: null, text: content };
}

const styles = StyleSheet.create({
  cardContainer: {
    width: 250,
    backgroundColor: '#0C111A',
    borderRadius: Radii.card,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: Spacing[3],
    marginVertical: 4,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing[2],
  },
  categoryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#23262F',
    paddingHorizontal: Spacing[2],
    paddingVertical: 3,
    borderRadius: Radii.chip,
    gap: 4,
  },
  categoryBadgeText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#FFFFFF',
  },
  activitySpotBadge: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#888E9B',
  },
  cardTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.body,
    color: '#FFFFFF',
    marginBottom: 6,
  },
  cardMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  cardMetaText: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#888E9B',
    flex: 1,
  },
  cardActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: Radii.button,
    height: 34,
    gap: 6,
    marginTop: Spacing[2.5],
  },
  cardActionBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
    color: '#050505',
  },
  // Venue
  venueImage: {
    width: '100%',
    height: 110,
    borderRadius: Radii.chip,
    marginBottom: Spacing[2],
  },
  venuePlaceholderImage: {
    width: '100%',
    height: 80,
    backgroundColor: '#1F2228',
    borderRadius: Radii.chip,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing[2],
  },
  venueTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  ratingText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#FFFFFF',
  },
  cardBody: {
    gap: 2,
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginTop: 4,
  },
  tagChip: {
    backgroundColor: '#1F2228',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: Radii.chip,
  },
  tagChipText: {
    fontFamily: FontFamily.regular,
    fontSize: 10,
    color: '#888E9B',
  },
  // Profile
  profileHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing[2],
    marginBottom: Spacing[2],
  },
  profileAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#23262F',
  },
  profileAvatarPlaceholder: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#23262F',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileInfoCol: {
    flex: 1,
  },
  profileHobbyText: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#888E9B',
  },
  profileBioText: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#CCCCCC',
    marginBottom: Spacing[2],
  },
  // Poll
  pollHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  pollLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    color: '#888E9B',
    textTransform: 'uppercase',
  },
  pollQuestion: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: '#FFFFFF',
    marginBottom: Spacing[2.5],
  },
  pollOptionsContainer: {
    gap: 8,
  },
  pollOptionBar: {
    height: 38,
    borderRadius: Radii.chip,
    backgroundColor: '#1E2026',
    borderWidth: 1,
    borderColor: '#2D3238',
    position: 'relative',
    overflow: 'hidden',
    justifyContent: 'center',
  },
  pollOptionBarVoted: {
    borderColor: '#FFFFFF',
  },
  pollOptionFill: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    backgroundColor: '#2C3038',
  },
  pollOptionFillVoted: {
    backgroundColor: '#383E48',
  },
  pollOptionContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing[2.5],
    zIndex: 2,
  },
  pollOptionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  pollRadioEmpty: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: '#666',
    marginRight: 6,
  },
  pollOptionText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#CCCCCC',
    flex: 1,
  },
  pollOptionTextVoted: {
    color: '#FFFFFF',
    fontFamily: FontFamily.semiBold,
  },
  pollOptionPercent: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#888E9B',
    marginLeft: 8,
  },
  pollFooter: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#666E7A',
    marginTop: Spacing[2],
    textAlign: 'center',
  },
  // Location
  locationHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing[2],
    marginBottom: Spacing[2],
  },
  locationPinCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Document
  docHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing[2],
    marginBottom: Spacing[2],
  },
  docIconBox: {
    width: 40,
    height: 40,
    borderRadius: Radii.chip,
    backgroundColor: '#23262F',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Reply Quote
  replyQuoteBox: {
    flexDirection: 'row',
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    borderRadius: Radii.chip,
    padding: 6,
    marginBottom: 6,
    borderLeftWidth: 3,
    borderLeftColor: '#FFFFFF',
  },
  replyAccentBar: {
    width: 0,
  },
  replyContentCol: {
    flex: 1,
    marginLeft: 4,
  },
  replyAuthor: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    color: '#CCCCCC',
  },
  replySnippet: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#888E9B',
  },
  // Reactions Row
  reactionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginTop: 4,
  },
  reactionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E2026',
    borderWidth: 1,
    borderColor: '#2D3238',
    borderRadius: 12,
    paddingHorizontal: 6,
    paddingVertical: 2,
    gap: 3,
  },
  reactionPillActive: {
    borderColor: '#FFFFFF',
    backgroundColor: '#282C34',
  },
  reactionPillEmoji: {
    fontSize: 12,
  },
  reactionPillCount: {
    fontFamily: FontFamily.medium,
    fontSize: 10,
    color: '#888E9B',
  },
  reactionPillCountActive: {
    color: '#FFFFFF',
  },
  // Voice Bubble
  voiceBubbleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    width: 230,
    backgroundColor: '#14161B',
    borderRadius: Radii.card,
    borderWidth: 1,
    borderColor: '#23262F',
    padding: Spacing[2.5],
    marginVertical: 4,
    gap: Spacing[2],
  },
  voiceBubbleMine: {
    backgroundColor: '#1E2026',
    borderColor: '#2D3238',
  },
  voicePlayBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  voiceWaveformCol: {
    flex: 1,
    gap: 4,
  },
  voiceWaveformRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    height: 26,
  },
  voiceBar: {
    width: 3,
    borderRadius: 2,
  },
  voiceBarActive: {
    backgroundColor: '#FFFFFF',
  },
  voiceBarInactive: {
    backgroundColor: '#353945',
  },
  voiceTimeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  voiceTimeText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#CCCCCC',
  },
  voiceTypeIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  voiceTypeText: {
    fontFamily: FontFamily.regular,
    fontSize: 10,
    color: '#888E9B',
  },
  // Video Card
  videoCardContainer: {
    width: 240,
    backgroundColor: '#111216',
    borderRadius: Radii.card,
    borderWidth: 1,
    borderColor: 'rgba(233, 228, 220, 0.10)',
    overflow: 'hidden',
    marginVertical: 2,
  },
  videoThumbnailWrapper: {
    width: '100%',
    height: 150,
    backgroundColor: '#191B20',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  videoPlayOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.28)',
  },
  videoPlayIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(0, 0, 0, 0.58)',
    borderWidth: 1,
    borderColor: 'rgba(233, 228, 220, 0.30)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoDurationBadge: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
  },
  videoDurationText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#E9E4DC',
  },
  videoCaptionText: {
    fontFamily: FontFamily.regular,
    fontSize: 13.5,
    color: '#E9E4DC',
    paddingHorizontal: Spacing[3],
    paddingVertical: Spacing[2.5],
  },
});

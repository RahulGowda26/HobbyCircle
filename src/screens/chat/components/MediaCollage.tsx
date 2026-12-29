import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { MediaAttachment } from '../../../types/media';
import { ChatMediaService } from '../../../services/chat-media.service';

interface MediaCollageProps {
  attachments: MediaAttachment[];
  onPress: (startIndex: number) => void;
  compact?: boolean;
}

function MediaTile({
  attachment,
  overlayCount,
  onPress,
  style,
}: {
  attachment: MediaAttachment;
  overlayCount?: number;
  onPress: () => void;
  style?: object;
}) {
  const [url, setUrl] = useState<string | null>(() =>
    ChatMediaService.getCachedSignedUrl(attachment.path)
  );
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let mounted = true;
    setFailed(false);
    const cached = ChatMediaService.getCachedSignedUrl(attachment.path);
    if (cached) {
      setUrl(cached);
      return () => {
        mounted = false;
      };
    }
    setUrl(null);
    ChatMediaService.getSignedUrl(attachment.path)
      .then((signedUrl) => {
        if (mounted) setUrl(signedUrl);
      })
      .catch(() => {
        if (mounted) setFailed(true);
      });
    return () => {
      mounted = false;
    };
  }, [attachment.path]);

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={attachment.kind === 'video' ? 'Open video attachment' : 'Open photo attachment'}
      activeOpacity={0.88}
      onPress={onPress}
      style={[styles.tile, style]}
    >
      {url && attachment.kind === 'image' ? (
        <Image source={{ uri: url }} style={styles.image} resizeMode="cover" onError={() => setFailed(true)} />
      ) : attachment.kind === 'video' ? (
        <View style={styles.videoPlaceholder}>
          <View style={styles.videoPlayCircle}>
            <Ionicons name="play" size={20} color="#E9E4DC" style={{ marginLeft: 2 }} />
          </View>
          <Text style={styles.videoLabel}>VIDEO</Text>
        </View>
      ) : (
        <View style={styles.loadingTile}>
          {failed ? <Ionicons name="alert-circle-outline" size={22} color="#9E9A93" /> : <ActivityIndicator size="small" color="#E5C49A" />}
        </View>
      )}
      {attachment.kind === 'video' && url ? (
        <View style={styles.videoBadge}>
          <Ionicons name="play" size={12} color="#E9E4DC" />
        </View>
      ) : null}
      {overlayCount && overlayCount > 0 ? (
        <View style={styles.moreOverlay}>
          <Text style={styles.moreText}>+{overlayCount}</Text>
        </View>
      ) : null}
    </TouchableOpacity>
  );
}

/** A bounded, WhatsApp-style preview. Every attachment remains in the message payload. */
export function MediaCollage({ attachments, onPress, compact = false }: MediaCollageProps) {
  const visible = attachments.slice(0, 4);
  const remaining = Math.max(0, attachments.length - visible.length);

  if (visible.length === 0) return null;

  if (visible.length === 1) {
    return <MediaTile attachment={visible[0]} onPress={() => onPress(0)} style={compact ? styles.compactTile : styles.singleTile} />;
  }

  if (visible.length === 2) {
    return (
      <View style={[styles.collage, styles.twoTileCollage]}>
        {visible.map((attachment, index) => (
          <MediaTile key={attachment.path} attachment={attachment} onPress={() => onPress(index)} style={styles.twoTile} />
        ))}
      </View>
    );
  }

  if (visible.length === 3) {
    return (
      <View style={[styles.collage, styles.threeTileCollage]}>
        <MediaTile attachment={visible[0]} onPress={() => onPress(0)} style={styles.threeLeadTile} />
        <View style={styles.threeSideColumn}>
          <MediaTile attachment={visible[1]} onPress={() => onPress(1)} style={styles.threeSideTile} />
          <MediaTile attachment={visible[2]} onPress={() => onPress(2)} style={styles.threeSideTile} />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.collage, styles.fourTileCollage]}>
      {visible.map((attachment, index) => (
        <MediaTile
          key={attachment.path}
          attachment={attachment}
          onPress={() => onPress(index)}
          overlayCount={index === 3 ? remaining : 0}
          style={styles.fourTile}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  collage: {
    width: 228,
    overflow: 'hidden',
    borderRadius: 14,
    gap: 2,
  },
  tile: {
    overflow: 'hidden',
    backgroundColor: '#111216',
  },
  image: { width: '100%', height: '100%' },
  loadingTile: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#111216' },
  videoPlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#191B20' },
  videoPlayCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    borderWidth: 1,
    borderColor: 'rgba(233, 228, 220, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoLabel: { color: '#E9E4DC', fontSize: 10, fontWeight: '700', letterSpacing: 0.8 },
  videoBadge: {
    position: 'absolute', right: 7, bottom: 7, width: 24, height: 24, borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.68)', alignItems: 'center', justifyContent: 'center',
  },
  moreOverlay: {
    position: 'absolute', top: 0, right: 0, bottom: 0, left: 0,
    backgroundColor: 'rgba(0,0,0,0.66)', alignItems: 'center', justifyContent: 'center',
  },
  moreText: { color: '#E9E4DC', fontSize: 25, fontWeight: '700' },
  singleTile: { width: 228, height: 228, borderRadius: 14 },
  compactTile: { width: '100%', height: '100%', borderRadius: 10 },
  twoTileCollage: { height: 150, flexDirection: 'row' },
  twoTile: { flex: 1, height: 150 },
  threeTileCollage: { height: 190, flexDirection: 'row' },
  threeLeadTile: { flex: 1, height: 190 },
  threeSideColumn: { flex: 1, gap: 2 },
  threeSideTile: { flex: 1 },
  fourTileCollage: { height: 190, flexDirection: 'row', flexWrap: 'wrap' },
  fourTile: { width: 113, height: 94 },
});

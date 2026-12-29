// src/components/social/MentionText.tsx
// FORAY Formatted Interactive Mention & Hashtag Text Renderer
// Renders caption, comment, and reply text with clickable, highlighted @mentions and #hashtags
// Preserves spacing, newlines, punctuation, and typography.

import React from 'react';
import { Text, StyleSheet, TextStyle, StyleProp } from 'react-native';
import type { MentionPayload } from '../../services/mention.service';

interface MentionTextProps {
  text: string;
  mentions?: MentionPayload[];
  onPressUser?: (userId: string) => void;
  style?: StyleProp<TextStyle>;
  mentionStyle?: StyleProp<TextStyle>;
  numberOfLines?: number;
}

export const MentionText = React.memo(function MentionText({
  text,
  mentions = [],
  onPressUser,
  style,
  mentionStyle,
  numberOfLines,
}: MentionTextProps) {
  if (!text) return null;

  // Regex captures:
  // 1: @username
  // 2: #hashtag
  // with trailing punctuation separated
  const tokenRegex = /(@[a-zA-Z0-9_.]+|#[a-zA-Z0-9_]+)/g;
  const parts = text.split(tokenRegex);

  return (
    <Text style={style} numberOfLines={numberOfLines}>
      {parts.map((part, index) => {
        if (!part) return null;

        if (part.startsWith('@')) {
          const rawHandle = part.substring(1);
          // Look up user ID from mentions payload or fallback
          const matched = mentions.find(
            (m) => (m.username || '').toLowerCase() === rawHandle.toLowerCase()
          );
          const targetUserId = matched?.userId;

          return (
            <Text
              key={`mention_${index}`}
              style={[styles.mentionLink, mentionStyle]}
              onPress={() => {
                if (targetUserId && onPressUser) {
                  onPressUser(targetUserId);
                } else if (onPressUser) {
                  // Fallback: pass handle if ID lookup is pending
                  onPressUser(rawHandle);
                }
              }}
              suppressHighlighting={false}
            >
              {part}
            </Text>
          );
        }

        if (part.startsWith('#')) {
          return (
            <Text key={`hashtag_${index}`} style={styles.hashtag}>
              {part}
            </Text>
          );
        }

        return <React.Fragment key={`text_${index}`}>{part}</React.Fragment>;
      })}
    </Text>
  );
});

const styles = StyleSheet.create({
  mentionLink: {
    color: '#A6BB58',
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  hashtag: {
    color: '#38BDF8',
    fontWeight: '500',
  },
});


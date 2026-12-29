// src/components/social/MentionSuggestionDropdown.tsx
// Suggestion overlay for user mentions when typing '@' in post captions, comments, or replies

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ScrollView,
} from 'react-native';
import type { MentionUser } from '../../services/mention.service';
import { getAvatarImageUrl } from '../../constants/images';

interface MentionSuggestionDropdownProps {
  suggestions: MentionUser[];
  onSelectUser: (user: MentionUser) => void;
  visible: boolean;
}

export function MentionSuggestionDropdown({
  suggestions,
  onSelectUser,
  visible,
}: MentionSuggestionDropdownProps) {
  if (!visible || suggestions.length === 0) return null;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Mention a Person</Text>
      </View>
      <ScrollView
        keyboardShouldPersistTaps="always"
        style={styles.scrollList}
        showsVerticalScrollIndicator={false}
      >
        {suggestions.map((u) => {
          const avatar = u.avatar_url || getAvatarImageUrl(u.first_name);
          return (
            <TouchableOpacity
              key={u.id}
              style={styles.userRow}
              activeOpacity={0.7}
              onPress={() => onSelectUser(u)}
            >
              <Image source={{ uri: avatar }} style={styles.avatar} />
              <View style={styles.meta}>
                <Text style={styles.name} numberOfLines={1}>
                  {u.first_name}
                </Text>
                <Text style={styles.handle} numberOfLines={1}>
                  @{u.username || u.first_name.toLowerCase().replace(/\s+/g, '_')}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#12151D',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    overflow: 'hidden',
    maxHeight: 210,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 8,
  },
  header: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.06)',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
  },
  headerTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94A3B8',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  scrollList: {
    maxHeight: 170,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.04)',
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#1F2430',
  },
  meta: {
    marginLeft: 12,
    flex: 1,
  },
  name: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  handle: {
    fontSize: 12,
    color: '#A6BB58',
    marginTop: 1,
  },
});


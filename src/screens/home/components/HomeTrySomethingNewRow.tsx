// HomeTrySomethingNewRow — Compact horizontal activity discovery cards
// Section 10: Try Something New
// Features: Realistic photos, bookmark button, title, date and distance info matching reference

import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, Spacing } from '../../../theme';

interface HomeTrySomethingNewRowProps {
  onSelectHobby: (hobbyName: string) => void;
  onPressSeeAll?: () => void;
}

const TRY_NEW_ITEMS = [
  {
    id: 'pottery',
    title: 'Pottery Workshop',
    subtitle: 'Sat, 16 Nov · 3 km',
    hobbyName: 'Pottery',
    imageUrl:
      'https://images.unsplash.com/photo-1565193566173-7a0ee3dbe261?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 'trek',
    title: 'Sunrise Trek',
    subtitle: 'Sun, 17 Nov · 8 km',
    hobbyName: 'Hiking',
    imageUrl:
      'https://images.unsplash.com/photo-1501555088652-021faa106b9b?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 'dance',
    title: 'Dance Class',
    subtitle: 'Sat, 16 Nov · 4 km',
    hobbyName: 'Dance',
    imageUrl:
      'https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 'climbing',
    title: 'Bouldering Session',
    subtitle: 'Sun, 17 Nov · 5 km',
    hobbyName: 'Climbing',
    imageUrl:
      'https://images.unsplash.com/photo-1522163182402-834f871fd851?auto=format&fit=crop&w=600&q=80',
  },
];

export const HomeTrySomethingNewRow = React.memo(function HomeTrySomethingNewRow({
  onSelectHobby,
}: HomeTrySomethingNewRowProps) {
  const [bookmarkedIds, setBookmarkedIds] = useState<Record<string, boolean>>({});

  const toggleBookmark = useCallback((id: string, e: any) => {
    e.stopPropagation?.();
    setBookmarkedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  return (
    <View style={styles.container}>
      {/* Header Block matching screenshot */}
      <View style={styles.headerBlock}>
        <Text style={styles.sectionTitle}>Try Something New</Text>
        <Text style={styles.sectionSubtitle}>
          Explore new hobbies and experiences
        </Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {TRY_NEW_ITEMS.map((item) => {
          const isBookmarked = !!bookmarkedIds[item.id];

          return (
            <TouchableOpacity
              key={item.id}
              style={styles.card}
              onPress={() => onSelectHobby(item.hobbyName)}
              activeOpacity={0.88}
            >
              {/* Photo Area */}
              <View style={styles.imageContainer}>
                <Image source={{ uri: item.imageUrl }} style={styles.image} />

                {/* Bookmark Button Top Right */}
                <TouchableOpacity
                  style={styles.bookmarkButton}
                  onPress={(e) => toggleBookmark(item.id, e)}
                  activeOpacity={0.7}
                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                >
                  <Ionicons
                    name={isBookmarked ? 'bookmark' : 'bookmark-outline'}
                    size={15}
                    color="#FFFFFF"
                  />
                </TouchableOpacity>
              </View>

              {/* Bottom Info */}
              <View style={styles.infoCol}>
                <Text style={styles.cardTitle} numberOfLines={1}>
                  {item.title}
                </Text>
                <Text style={styles.cardSubtitle} numberOfLines={1}>
                  {item.subtitle}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    marginBottom: Spacing[5],
  },
  headerBlock: {
    paddingHorizontal: Spacing[4],
    marginBottom: 12,
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  sectionSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#8C93A0',
    marginTop: 2,
  },
  scrollContent: {
    paddingHorizontal: Spacing[4],
    gap: 12,
  },
  card: {
    width: 144,
    borderRadius: 16,
    backgroundColor: '#14171E',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    overflow: 'hidden',
  },
  imageContainer: {
    width: '100%',
    height: 100,
    backgroundColor: '#0D1117',
    position: 'relative',
  },
  image: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  bookmarkButton: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoCol: {
    padding: 10,
    gap: 2,
  },
  cardTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 13.5,
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  cardSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 11.5,
    color: '#8C93A0',
  },
});

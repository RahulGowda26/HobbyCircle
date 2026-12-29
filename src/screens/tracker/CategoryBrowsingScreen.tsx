// src/screens/tracker/CategoryBrowsingScreen.tsx
// Screen 2: Category-Specific Browsing (e.g. Sports) matching approved reference
// Features:
// 1. Back button, category icon (Sports neon emblem), Category Name ("Sports"), Subtitle ("Games, outdoor sports and active hobbies")
// 2. Search category activities input (e.g. "Search sports activities...")
// 3. Category subfilters pills: All, Outdoor, Indoor, Team, Racket, Water
// 4. 2-column image-led activity cards with what can be tracked (Running, Cycling, Football, Basketball, Badminton, Tennis, Cricket, Table Tennis, Swimming, Other Sport)
// 5. Selecting any card adds/opens the user activity instance and navigates to ActivityDetailScreen

import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Dimensions,
  Platform,
  StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import { FontFamily, FontSize } from '../../theme';
import { useAuth } from '../../hooks/useAuth';
import {
  EXTENDED_TEMPLATE_CATALOG,
  type ActivityTemplateItemExtended,
} from '../../services/tracker/activity-catalog.data';
import { userActivityService } from '../../services/tracker/user-activity.service';
import { PopularActivityCard } from './components/PopularActivityCard';

export function CategoryBrowsingScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { user } = useAuth();
  const userId = user?.id || 'anonymous_user';

  const categoryName = route?.params?.categoryName || 'Sports';
  const categoryKey = (route?.params?.categoryKey || 'sports').toLowerCase();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubfilter, setSelectedSubfilter] = useState<string>('All');

  // Subfilters based on category
  const subfilters = useMemo(() => {
    if (categoryKey === 'sports') {
      return ['All', 'Outdoor', 'Indoor', 'Team', 'Racket', 'Water'];
    }
    if (categoryKey === 'fitness') {
      return ['All', 'Strength', 'Outdoor', 'Indoor', 'Mobility'];
    }
    if (categoryKey === 'creative') {
      return ['All', 'Visual', 'Audio', 'Outdoor'];
    }
    if (categoryKey === 'tech' || categoryKey === 'learning') {
      return ['All', 'Development', 'Projects', 'Academic', 'Skills'];
    }
    return ['All', 'Outdoor', 'Indoor'];
  }, [categoryKey]);

  // Category items
  const categoryItems = useMemo(() => {
    return EXTENDED_TEMPLATE_CATALOG.filter((item) => {
      const matchCat =
        categoryKey === 'all' ||
        item.category === categoryKey ||
        (categoryKey === 'sports' && (item.category === 'sports' || item.id === 'running' || item.id === 'cycling'));
      const matchSub =
        selectedSubfilter === 'All' ||
        (item.subfilters && item.subfilters.includes(selectedSubfilter));
      const matchQuery =
        !searchQuery.trim() ||
        item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.trackingSummary.toLowerCase().includes(searchQuery.toLowerCase());

      return matchCat && matchSub && matchQuery;
    });
  }, [categoryKey, selectedSubfilter, searchQuery]);

  const handleSelectActivity = async (item: ActivityTemplateItemExtended) => {
    try {
      const userActivity = await userActivityService.addActivityFromTemplate(userId, item);
      navigation.navigate('TrackedActivityDetailScreen', {
        activityId: userActivity.id,
        activityName: userActivity.name,
        userActivity,
      });
    } catch {
      navigation.navigate('TrackedActivityDetailScreen', {
        activityName: item.name,
      });
    }
  };

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top, 16) }]}>
      <StatusBar barStyle="light-content" backgroundColor="#050505" />

      {/* ─── Header ─── */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          activeOpacity={0.8}
        >
          <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>

        <View style={styles.headerCenter}>
          <View style={styles.headerIconCircle}>
            <Ionicons name="football-outline" size={18} color="#A6BB58" />
          </View>
          <Text style={styles.headerTitle}>{categoryName}</Text>
        </View>

        <View style={{ width: 36 }} />
      </View>

      <Text style={styles.categorySubtitle}>
        Games, outdoor sports and active hobbies
      </Text>

      {/* ─── Search Bar ─── */}
      <View style={styles.searchBarWrapper}>
        <Ionicons name="search-outline" size={17} color="#64748B" style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder={`Search ${categoryName.toLowerCase()} activities...`}
          placeholderTextColor="#64748B"
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')} style={{ padding: 4 }}>
            <Ionicons name="close-circle" size={16} color="#64748B" />
          </TouchableOpacity>
        )}
      </View>

      {/* ─── Subfilter Pills ─── */}
      <View style={styles.subfilterRow}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.subfilterScroll}>
          {subfilters.map((sf) => {
            const isSelected = selectedSubfilter === sf;
            return (
              <TouchableOpacity
                key={sf}
                style={[styles.subfilterPill, isSelected && styles.subfilterPillSelected]}
                onPress={() => setSelectedSubfilter(sf)}
                activeOpacity={0.8}
              >
                <Text style={[styles.subfilterText, isSelected && styles.subfilterTextSelected]}>
                  {sf}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* ─── 2-Column Activity Grid ─── */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.grid}>
          {categoryItems.map((item) => (
            <PopularActivityCard
              key={item.id}
              name={item.name}
              trackingSummary={item.trackingSummary}
              icon={item.icon}
              coverImage={item.coverImage}
              onPress={() => handleSelectActivity(item)}
            />
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#050505',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  backButton: {
    padding: 6,
  },
  headerCenter: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerIconCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(204, 255, 0, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  headerTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: '#FFFFFF',
  },
  categorySubtitle: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    color: '#94A3B8',
    textAlign: 'center',
    marginBottom: 14,
  },
  searchBarWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12141C',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    marginHorizontal: 16,
    paddingHorizontal: 14,
    height: 44,
    marginBottom: 12,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    color: '#FFFFFF',
    fontFamily: FontFamily.medium,
    fontSize: 13.5,
  },
  subfilterRow: {
    marginBottom: 12,
  },
  subfilterScroll: {
    paddingHorizontal: 16,
  },
  subfilterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: '#12141C',
    marginRight: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  subfilterPillSelected: {
    backgroundColor: '#A6BB58',
    borderColor: '#A6BB58',
  },
  subfilterText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12.5,
    color: '#94A3B8',
  },
  subfilterTextSelected: {
    color: '#050505',
    fontFamily: FontFamily.bold,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 4,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
});


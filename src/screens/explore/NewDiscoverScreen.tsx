// src/screens/explore/NewDiscoverScreen.tsx
// FORAY — Discover Landing Page (2026 Editorial Redesign)
// Minimal header (Discover + compact universal search icon),
// three full-bleed natural-colour editorial destinations: Activities, Communities, People.
// Strictly monochromatic UI, adaptive Light/Dark glass, responsive phone/tablet layout.

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  StatusBar,
  useWindowDimensions,
  Platform,
  type ImageSourcePropType,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../../types/navigation';
import { FontFamily } from '../../theme';
import { useAuth } from '../../hooks/useAuth';
import { GlassSurface, useGlassTokens } from '../../components/ui';
import { getBottomScrollPadding } from '../../components/navigation/GlassmorphicTabBar';
import { UniversalSearchModal } from './components/UniversalSearchModal';
import { ActivityService } from '../../services/activity.service';
import { CommunityService } from '../../services/community.service';
import type { ViewedDiscoveryItem } from '../../services/search.service';

interface DestinationConfig {
  key: 'activities' | 'communities' | 'people';
  title: string;
  subtitle: string;
  ctaLabel: string;
  imageSource: ImageSourcePropType;
  accessibilityLabel: string;
}

const DISCOVER_DESTINATIONS: DestinationConfig[] = [
  {
    key: 'activities',
    title: 'Activities',
    subtitle: 'Sessions, games, and workshops happening around you',
    ctaLabel: 'Explore Activities',
    imageSource: require('../../../assets/discover/activities.jpg'),
    accessibilityLabel: 'Explore Activities',
  },
  {
    key: 'communities',
    title: 'Communities',
    subtitle: 'Local clubs, crews, and interest groups to belong to',
    ctaLabel: 'Explore Communities',
    imageSource: require('../../../assets/discover/communities.jpg'),
    accessibilityLabel: 'Explore Communities',
  },
  {
    key: 'people',
    title: 'People',
    subtitle: 'Connect with people who share your hobbies and pace',
    ctaLabel: 'Explore People',
    imageSource: require('../../../assets/discover/people.jpg'),
    accessibilityLabel: 'Explore People',
  },
];

export function NewDiscoverScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const route = useRoute<any>();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const glass = useGlassTokens();
  const { width, height } = useWindowDimensions();

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [initialSearchQuery, setInitialSearchQuery] = useState('');

  const isTabletOrLandscape = width >= 768 || width > height;
  const topInset = Math.max(insets.top, Platform.OS === 'android' ? StatusBar.currentHeight ?? 24 : 0);

  // Handle deep-link or tab navigation parameters (e.g. from Home CTAs)
  useEffect(() => {
    const params = route.params;
    if (!params) return;

    if (params.searchQuery) {
      setInitialSearchQuery(String(params.searchQuery));
      setIsSearchOpen(true);
      navigation.setParams({ searchQuery: undefined } as any);
      return;
    }

    if (params.initialDestination === 'activities') {
      navigation.setParams({ initialDestination: undefined } as any);
      navigation.navigate('NearbyActivities');
    } else if (params.initialDestination === 'communities' || params.initialTab === 'communities') {
      navigation.setParams({ initialDestination: undefined, initialTab: undefined } as any);
      navigation.navigate('AllCommunities', { type: 'all', title: 'Communities' });
    } else if (params.initialDestination === 'people') {
      navigation.setParams({ initialDestination: undefined } as any);
      navigation.navigate('PeopleHome');
    }
  }, [route.params, navigation]);

  const handleOpenDestination = useCallback(
    (key: DestinationConfig['key']) => {
      if (key === 'activities') {
        navigation.navigate('NearbyActivities');
      } else if (key === 'communities') {
        navigation.navigate('AllCommunities', { type: 'all', title: 'Communities' });
      } else {
        navigation.navigate('PeopleHome');
      }
    },
    [navigation]
  );

  const handleNavigateViewedItem = useCallback(
    async (item: ViewedDiscoveryItem) => {
      if (item.type === 'activity') {
        const act = await ActivityService.getActivityById(item.targetId, user?.id);
        if (act) {
          navigation.navigate('ActivityDetail', { activityId: act.id, activity: act });
        } else {
          navigation.navigate('ActivityDetail', { activityId: item.targetId });
        }
      } else if (item.type === 'community') {
        const comm = await CommunityService.getCommunityById(item.targetId, user?.id);
        navigation.navigate('CommunityDetail', { communityId: comm?.id || item.targetId });
      }
    },
    [navigation, user?.id]
  );

  const cardHeight = isTabletOrLandscape
    ? Math.max(280, Math.min(420, height * 0.56))
    : Math.max(210, Math.min(270, (height - topInset - 180) / 3));

  return (
    <View style={[styles.root, { backgroundColor: glass.canvasBg, paddingTop: topInset }]}>
      <StatusBar barStyle={glass.statusBarStyle} />

      {/* Minimal Header: Discover title + compact universal search icon */}
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: glass.textPrimary }]}>Discover</Text>
        <GlassSurface
          level="control"
          borderRadius={20}
          onPress={() => {
            setInitialSearchQuery('');
            setIsSearchOpen(true);
          }}
          style={styles.searchIconBtn}
          contentStyle={styles.searchIconBtnInner}
          accessibilityLabel="Open universal search"
        >
          <Ionicons name="search-outline" size={20} color={glass.textPrimary} />
        </GlassSurface>
      </View>

      {/* Three Full-Width Editorial Discovery Destinations */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          isTabletOrLandscape && styles.scrollContentGrid,
          { paddingBottom: getBottomScrollPadding(insets.bottom) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {DISCOVER_DESTINATIONS.map((dest) => (
          <TouchableOpacity
            key={dest.key}
            activeOpacity={0.92}
            onPress={() => handleOpenDestination(dest.key)}
            accessibilityRole="button"
            accessibilityLabel={dest.accessibilityLabel}
            style={[
              styles.destinationCard,
              {
                height: cardHeight,
                borderColor: glass.borderColor.primary,
              },
              isTabletOrLandscape && styles.destinationCardGrid,
            ]}
          >
            <Image
              source={dest.imageSource}
              style={StyleSheet.absoluteFill}
              resizeMode="cover"
            />
            {/* Subtle editorial readability scrim */}
            <LinearGradient
              colors={[
                'rgba(0, 0, 0, 0.08)',
                'rgba(0, 0, 0, 0.44)',
                'rgba(0, 0, 0, 0.88)',
              ]}
              locations={[0, 0.48, 1]}
              style={StyleSheet.absoluteFill}
            />

            <View style={styles.cardOverlayContent}>
              <Text style={styles.destTitle}>{dest.title}</Text>
              <Text style={styles.destSubtitle} numberOfLines={2}>
                {dest.subtitle}
              </Text>
              <View style={styles.destActionRow}>
                <Text style={styles.destCtaText}>{dest.ctaLabel}</Text>
                <Ionicons name="arrow-forward" size={16} color="#E5C49A" />
              </View>
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Full-Screen Universal Search */}
      <UniversalSearchModal
        visible={isSearchOpen}
        currentUserId={user?.id}
        initialQuery={initialSearchQuery}
        onClose={() => setIsSearchOpen(false)}
        onSelectActivity={(act) =>
          navigation.navigate('ActivityDetail', { activityId: act.id, activity: act })
        }
        onSelectCommunity={(comm) =>
          navigation.navigate('CommunityDetail', { communityId: comm.id })
        }
        onSelectPerson={(person) =>
          navigation.navigate('PersonProfile', { userId: person.profile.id, match: person })
        }
        onNavigateViewedItem={handleNavigateViewedItem}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 14,
  },
  headerTitle: {
    fontFamily: FontFamily.extraBold,
    fontSize: 30,
    letterSpacing: -0.8,
  },
  searchIconBtn: {
    width: 42,
    height: 42,
  },
  searchIconBtnInner: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    gap: 14,
  },
  scrollContentGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  destinationCard: {
    width: '100%',
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    justifyContent: 'flex-end',
  },
  destinationCardGrid: {
    flex: 1,
    minWidth: 260,
  },
  cardOverlayContent: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    paddingTop: 16,
  },
  destTitle: {
    fontFamily: FontFamily.extraBold,
    fontSize: 26,
    letterSpacing: -0.6,
    color: '#E9E4DC',
    marginBottom: 4,
  },
  destSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 14,
    lineHeight: 19,
    color: 'rgba(233, 228, 220, 0.82)',
    marginBottom: 14,
  },
  destActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  destCtaText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: '#E5C49A',
    letterSpacing: 0.2,
  },
});

export default NewDiscoverScreen;

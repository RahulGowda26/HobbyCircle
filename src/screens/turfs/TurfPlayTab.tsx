// TurfPlayTab — Pickup games and matches at local turfs
// Strict monochrome styling matching HobbyCircle theme

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, FontSize, Radii, Spacing } from '../../theme';
import { ActivityService } from '../../services/activity.service';
import { AppDialog } from '../../components/ui';

const MONO = {
  bg: '#090A0B',
  surface: '#141618',
  surfaceSubtle: '#1A1D20',
  border: '#202428',
  borderLight: '#2D3238',
  textPrimary: '#FFFFFF',
  textSecondary: '#94A3B8',
  textMuted: '#64748B',
  white: '#FFFFFF',
  black: '#090A0B',
};

const PLAY_SPORTS = ['All', 'Football', 'Cricket', 'Badminton', 'Basketball', 'Tennis'];

interface TurfPlayTabProps {
  onBookTurf: () => void;
  onOpenActivity?: (activityId: string) => void;
}

export const TurfPlayTab = React.memo(function TurfPlayTab({
  onBookTurf,
  onOpenActivity,
}: TurfPlayTabProps) {
  const [selectedSport, setSelectedSport] = useState('All');
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [games, setGames] = useState<any[]>([]);

  const fetchGames = useCallback(async () => {
    try {
      const data = await ActivityService.getActivities('', null);
      setGames(data || []);
    } catch {
      // Fallback sample games if none yet
      setGames([
        {
          id: 'play-1',
          title: 'Sunday Morning 7v7 Football',
          sport: 'Football',
          venue: 'GamePoint Arena, Yelahanka',
          date: 'Sun, Oct 25',
          time: '7:00 AM – 9:00 AM',
          spotsFilled: 10,
          totalSpots: 14,
          skillLevel: 'Intermediate',
          entryFee: '₹150 / person',
          photo: 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?w=800&auto=format&fit=crop&q=80',
        },
        {
          id: 'play-2',
          title: 'Evening Box Cricket Blitz',
          sport: 'Cricket',
          venue: 'PlayZone Sports Hub, Kogilu',
          date: 'Sat, Oct 24',
          time: '6:00 PM – 8:00 PM',
          spotsFilled: 8,
          totalSpots: 12,
          skillLevel: 'All Levels',
          entryFee: 'Free',
          photo: 'https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?w=800&auto=format&fit=crop&q=80',
        },
        {
          id: 'play-3',
          title: 'Double Trouble Badminton Rally',
          sport: 'Badminton',
          venue: 'NXG Sports Arena, Jakkur',
          date: 'Fri, Oct 23',
          time: '8:00 PM – 10:00 PM',
          spotsFilled: 3,
          totalSpots: 4,
          skillLevel: 'Advanced',
          entryFee: '₹200 / person',
          photo: 'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?w=800&auto=format&fit=crop&q=80',
        },
      ]);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    setIsLoading(true);
    fetchGames();
  }, [fetchGames]);

  const handleJoinGame = (game: any) => {
    AppDialog.info(
      'Match Request Sent',
      `You have requested to join ${game.title || 'this match'} at ${game.venue || 'the venue'}.`
    );
  };

  const filteredGames = games.filter((g) => {
    if (selectedSport === 'All') return true;
    return (
      g.sport?.toLowerCase().includes(selectedSport.toLowerCase()) ||
      g.title?.toLowerCase().includes(selectedSport.toLowerCase())
    );
  });

  return (
    <View style={styles.container}>
      {/* Category Filter Pills */}
      <View style={styles.categoriesWrap}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoriesList}>
          {PLAY_SPORTS.map((sport) => {
            const isSelected = selectedSport === sport;
            return (
              <TouchableOpacity
                key={sport}
                style={[styles.categoryPill, isSelected && styles.categoryPillActive]}
                onPress={() => setSelectedSport(sport)}
              >
                <Text style={[styles.categoryPillText, isSelected && styles.categoryPillTextActive]}>
                  {sport}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Host CTA Banner */}
      <View style={styles.hostBanner}>
        <View style={styles.hostBannerLeft}>
          <Text style={styles.hostBannerTitle}>Need a full squad?</Text>
          <Text style={styles.hostBannerSubtitle}>Book a turf and invite nearby players.</Text>
        </View>
        <TouchableOpacity style={styles.hostBannerBtn} onPress={onBookTurf}>
          <Text style={styles.hostBannerBtnText}>Book Turf</Text>
        </TouchableOpacity>
      </View>

      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color={MONO.white} />
          <Text style={styles.loadingText}>Finding pickup matches...</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => {
                setIsRefreshing(true);
                fetchGames();
              }}
              tintColor={MONO.white}
              colors={[MONO.white]}
            />
          }
        >
          {filteredGames.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons name="football-outline" size={32} color={MONO.textMuted} />
              <Text style={styles.emptyTitle}>No Matches Found</Text>
              <Text style={styles.emptySubtitle}>No open games scheduled for {selectedSport} right now.</Text>
            </View>
          ) : (
            filteredGames.map((game) => (
              <View key={game.id} style={styles.gameCard}>
                <Image
                  source={{
                    uri:
                      game.photo ||
                      'https://images.unsplash.com/photo-1574629810360-7efbbe195018?w=800&auto=format&fit=crop&q=80',
                  }}
                  style={styles.gamePhoto}
                />
                <View style={styles.gameBody}>
                  <View style={styles.gameTopRow}>
                    <View style={styles.sportBadge}>
                      <Text style={styles.sportBadgeText}>{game.sport || 'Sports'}</Text>
                    </View>
                    <Text style={styles.skillBadge}>{game.skillLevel || 'All Levels'}</Text>
                  </View>

                  <Text style={styles.gameTitle} numberOfLines={1}>
                    {game.title}
                  </Text>

                  <View style={styles.gameMetaRow}>
                    <Ionicons name="location-outline" size={13} color={MONO.textMuted} />
                    <Text style={styles.gameMetaText} numberOfLines={1}>
                      {game.venue || game.location || 'Bengaluru'}
                    </Text>
                  </View>

                  <View style={styles.gameMetaRow}>
                    <Ionicons name="time-outline" size={13} color={MONO.textMuted} />
                    <Text style={styles.gameMetaText}>
                      {game.date || 'Today'} • {game.time || 'Evening'}
                    </Text>
                  </View>

                  <View style={styles.gameFooter}>
                    <View style={styles.spotsWrap}>
                      <Ionicons name="people-outline" size={14} color={MONO.textSecondary} />
                      <Text style={styles.spotsText}>
                        {game.spotsFilled || 6}/{game.totalSpots || 10} Joined
                      </Text>
                    </View>

                    <TouchableOpacity style={styles.joinBtn} onPress={() => handleJoinGame(game)}>
                      <Text style={styles.joinBtnText}>Join Game</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            ))
          )}
          <View style={{ height: 120 }} />
        </ScrollView>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: MONO.bg,
  },
  categoriesWrap: {
    paddingVertical: Spacing.sm,
  },
  categoriesList: {
    paddingHorizontal: Spacing.lg,
    gap: 8,
  },
  categoryPill: {
    backgroundColor: MONO.surface,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radii.full,
    borderWidth: 1,
    borderColor: MONO.border,
  },
  categoryPillActive: {
    backgroundColor: MONO.white,
    borderColor: MONO.white,
  },
  categoryPillText: {
    color: MONO.textSecondary,
    fontSize: FontSize.xs,
    fontFamily: FontFamily.semiBold,
  },
  categoryPillTextActive: {
    color: MONO.black,
  },
  hostBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: MONO.surface,
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.sm,
    padding: Spacing.md,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: MONO.border,
  },
  hostBannerLeft: {
    flex: 1,
    marginRight: 12,
  },
  hostBannerTitle: {
    color: MONO.white,
    fontSize: FontSize.sm,
    fontFamily: FontFamily.bold,
    marginBottom: 2,
  },
  hostBannerSubtitle: {
    color: MONO.textSecondary,
    fontSize: FontSize.xs,
    fontFamily: FontFamily.regular,
  },
  hostBannerBtn: {
    backgroundColor: MONO.white,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radii.sm,
  },
  hostBannerBtnText: {
    color: MONO.black,
    fontSize: FontSize.xs,
    fontFamily: FontFamily.bold,
  },
  loadingContainer: {
    paddingVertical: 40,
    alignItems: 'center',
    gap: 8,
  },
  loadingText: {
    color: MONO.textSecondary,
    fontSize: FontSize.xs,
    fontFamily: FontFamily.medium,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xs,
  },
  emptyCard: {
    backgroundColor: MONO.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: MONO.border,
    padding: Spacing.xl,
    alignItems: 'center',
    marginTop: 20,
    gap: 8,
  },
  emptyTitle: {
    color: MONO.white,
    fontSize: FontSize.md,
    fontFamily: FontFamily.bold,
  },
  emptySubtitle: {
    color: MONO.textSecondary,
    fontSize: FontSize.xs,
    fontFamily: FontFamily.regular,
    textAlign: 'center',
  },
  gameCard: {
    backgroundColor: MONO.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: MONO.border,
    overflow: 'hidden',
    marginBottom: Spacing.md,
  },
  gamePhoto: {
    width: '100%',
    height: 120,
  },
  gameBody: {
    padding: Spacing.md,
  },
  gameTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  sportBadge: {
    backgroundColor: MONO.surfaceSubtle,
    borderWidth: 1,
    borderColor: MONO.borderLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.sm,
  },
  sportBadgeText: {
    color: MONO.white,
    fontSize: 10,
    fontFamily: FontFamily.semiBold,
  },
  skillBadge: {
    color: MONO.textMuted,
    fontSize: 10,
    fontFamily: FontFamily.medium,
  },
  gameTitle: {
    color: MONO.white,
    fontSize: FontSize.md,
    fontFamily: FontFamily.bold,
    marginBottom: 6,
  },
  gameMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 4,
  },
  gameMetaText: {
    color: MONO.textSecondary,
    fontSize: FontSize.xs,
    fontFamily: FontFamily.regular,
  },
  gameFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: MONO.border,
  },
  spotsWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  spotsText: {
    color: MONO.textSecondary,
    fontSize: FontSize.xs,
    fontFamily: FontFamily.medium,
  },
  joinBtn: {
    backgroundColor: MONO.white,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: Radii.sm,
  },
  joinBtnText: {
    color: MONO.black,
    fontSize: FontSize.xs,
    fontFamily: FontFamily.bold,
  },
});

// PeopleYouMightClickWithSection — Two-Profile Focus Carousel
// Displays exactly two profile cards in the visible carousel area:
// Left card is featured (larger scale 1.0, primary blue border, soft blue glow, full-width Connect button).
// Right card is secondary (scale 0.91, compact circular Connect button).
// Smooth scroll-driven focus interpolation transitions profiles as the user swipes.

import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Animated,
  useWindowDimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontFamily, Spacing } from '../../../theme';
import type { HomeSuggestedPerson } from '../../../types/home';
import { getAvatarImageUrl } from '../../../constants/images';
import { getCanonicalAvatarUrl } from '../../../utils/avatar';

export interface PeopleYouMightClickWithSectionProps {
  people: HomeSuggestedPerson[];
  onPressCard: (person: HomeSuggestedPerson) => void;
  onPressConnect: (person: HomeSuggestedPerson) => void;
  onPressMessage?: (person: HomeSuggestedPerson) => void;
  onPressSeeAll: () => void;
  connectingUserId?: string | null;
}

export const PeopleYouMightClickWithSection = React.memo(
  function PeopleYouMightClickWithSection({
    people,
    onPressCard,
    onPressConnect,
    onPressMessage,
    onPressSeeAll,
    connectingUserId,
  }: PeopleYouMightClickWithSectionProps) {
    const { width: windowWidth } = useWindowDimensions();
    const scrollX = useRef(new Animated.Value(0)).current;
    const [activeIndex, setActiveIndex] = useState(0);
    const activeIndexRef = useRef(0);

    // Hide the entire section when there are no eligible recommendations
    if (!people || people.length === 0) {
      return null;
    }

    // Two-profile responsive geometry:
    // Exactly two cards fit side-by-side in the visible carousel width.
    const PADDING_HORIZONTAL = 16;
    const GAP = 12;
    const CARD_WIDTH = Math.round((windowWidth - 2 * PADDING_HORIZONTAL - GAP) / 2);
    const CARD_HEIGHT = Math.round(CARD_WIDTH * 1.42);
    const ITEM_INTERVAL = CARD_WIDTH + GAP;

    const handleScroll = Animated.event(
      [{ nativeEvent: { contentOffset: { x: scrollX } } }],
      {
        useNativeDriver: true,
        listener: (event: any) => {
          const offsetX = event.nativeEvent.contentOffset.x;
          const index = Math.round(offsetX / ITEM_INTERVAL);
          const clampedIndex = Math.max(0, Math.min(people.length - 1, index));
          if (clampedIndex !== activeIndexRef.current) {
            activeIndexRef.current = clampedIndex;
            setActiveIndex(clampedIndex);
          }
        },
      }
    );

    return (
      <View style={styles.container}>
        {/* Section Header with Sparkles Icon and Subtitle */}
        <View style={styles.headerRow}>
          <View style={styles.headerLeft}>
            <View style={styles.titleRow}>
              <Ionicons
                name="sparkles"
                size={20}
                color={Colors.brand.primary}
                style={styles.sparkleIcon}
              />
              <Text style={styles.sectionTitle}>People You Might Click With</Text>
            </View>
            <Text style={styles.sectionSubtitle}>
              Based on your hobbies and nearby users
            </Text>
          </View>
          <TouchableOpacity
            onPress={onPressSeeAll}
            activeOpacity={0.7}
            style={styles.seeAllButton}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={styles.seeAllText}>See all ›</Text>
          </TouchableOpacity>
        </View>

        {/* Two-Profile Focus Carousel */}
        <Animated.ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={ITEM_INTERVAL}
          snapToAlignment="start"
          decelerationRate="fast"
          bounces={true}
          nestedScrollEnabled={true}
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingLeft: PADDING_HORIZONTAL,
              paddingRight: Math.max(
                PADDING_HORIZONTAL,
                windowWidth - PADDING_HORIZONTAL - CARD_WIDTH
              ),
            },
          ]}
          onScroll={handleScroll}
          scrollEventThrottle={16}
        >
          {people.map((person, index) => {
            const firstName = person.profile?.first_name || 'Member';
            const avatarUrl = getCanonicalAvatarUrl(person.profile);

            const isConnected = person.connectionStatus === 'accepted';
            const isPending = person.connectionStatus === 'pending';
            const isConnecting = connectingUserId === person.profile.id;
            const isLast = index === people.length - 1;

            // Interpolation based on the featured focus point
            const inputRange = [
              (index - 1) * ITEM_INTERVAL,
              index * ITEM_INTERVAL,
              (index + 1) * ITEM_INTERVAL,
            ];

            // Scale: 1.0 when at featured focus, 0.91 when secondary
            const scale = scrollX.interpolate({
              inputRange,
              outputRange: [0.91, 1.0, 0.91],
              extrapolate: 'clamp',
            });

            // Primary border highlight when featured
            const borderOpacity = scrollX.interpolate({
              inputRange: [
                (index - 0.45) * ITEM_INTERVAL,
                index * ITEM_INTERVAL,
                (index + 0.45) * ITEM_INTERVAL,
              ],
              outputRange: [0, 1, 0],
              extrapolate: 'clamp',
            });

            // Full-width Connect button fades and slides up when approaching featured focus
            const fullConnectOpacity = scrollX.interpolate({
              inputRange: [
                (index - 0.45) * ITEM_INTERVAL,
                index * ITEM_INTERVAL,
                (index + 0.45) * ITEM_INTERVAL,
              ],
              outputRange: [0, 1, 0],
              extrapolate: 'clamp',
            });

            const fullConnectTranslateY = scrollX.interpolate({
              inputRange: [
                (index - 0.45) * ITEM_INTERVAL,
                index * ITEM_INTERVAL,
                (index + 0.45) * ITEM_INTERVAL,
              ],
              outputRange: [10, 0, 10],
              extrapolate: 'clamp',
            });

            // Compact circular Connect button is visible on secondary card
            const compactConnectOpacity = scrollX.interpolate({
              inputRange: [
                (index - 1.2) * ITEM_INTERVAL,
                (index - 1) * ITEM_INTERVAL,
                (index - 0.4) * ITEM_INTERVAL,
              ],
              outputRange: [0, 1, 0],
              extrapolate: 'clamp',
            });

            // Username smoothly moves down on secondary card to sit beside the circular button
            const usernameTranslateY = scrollX.interpolate({
              inputRange: [
                (index - 0.45) * ITEM_INTERVAL,
                index * ITEM_INTERVAL,
                (index + 0.45) * ITEM_INTERVAL,
              ],
              outputRange: [40, 0, 40],
              extrapolate: 'clamp',
            });

            const isFeatured = activeIndex === index;
            const isSecondary = activeIndex + 1 === index;

            return (
              <Animated.View
                key={person.profile.id}
                style={[
                  styles.cardWrapper,
                  {
                    width: CARD_WIDTH,
                    marginRight: isLast ? 0 : GAP,
                    transform: [{ scale }],
                    zIndex: isFeatured ? 10 : 1,
                  },
                ]}
              >
                <TouchableOpacity
                  activeOpacity={0.92}
                  style={[
                    styles.card,
                    {
                      width: CARD_WIDTH,
                      height: CARD_HEIGHT,
                    },
                    isFeatured ? styles.cardFeaturedShadow : styles.cardSecondaryShadow,
                  ]}
                  onPress={() => onPressCard(person)}
                >
                  {/* Full-bleed portrait profile photo */}
                  {avatarUrl ? (
                    <Image
                      source={{ uri: avatarUrl }}
                      style={styles.cardImage}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={[styles.cardImage, styles.fallbackContainer]}>
                      <Text style={styles.fallbackInitial}>
                        {firstName.charAt(0).toUpperCase()}
                      </Text>
                    </View>
                  )}

                  {/* Restrained dark gradient overlay for text readability */}
                  <LinearGradient
                    colors={[
                      'transparent',
                      'rgba(17, 24, 39, 0.25)',
                      'rgba(17, 24, 39, 0.88)',
                    ]}
                    locations={[0.35, 0.62, 1.0]}
                    style={StyleSheet.absoluteFill}
                    pointerEvents="none"
                  />

                  {/* Subtle primary border overlay on featured card */}
                  <Animated.View
                    pointerEvents="none"
                    style={[
                      styles.activeBorderOverlay,
                      { opacity: borderOpacity },
                    ]}
                  />

                  {/* Bottom Card Footer */}
                  <View style={styles.cardFooter}>
                    {/* Username row with optional compact Connect button */}
                    <Animated.View
                      style={[
                        styles.usernameRow,
                        { transform: [{ translateY: usernameTranslateY }] },
                      ]}
                    >
                      <Text style={styles.username} numberOfLines={1}>
                        {firstName}
                      </Text>

                      {/* Compact circular button for secondary card */}
                      <Animated.View
                        style={[
                          styles.compactConnectWrapper,
                          { opacity: compactConnectOpacity },
                        ]}
                        pointerEvents={isSecondary ? 'auto' : 'none'}
                      >
                        <TouchableOpacity
                          style={[
                            styles.compactConnectBtn,
                            isConnected && styles.compactConnectBtnConnected,
                            isPending && styles.compactConnectBtnPending,
                          ]}
                          disabled={
                            isConnecting ||
                            isPending ||
                            (isConnected && !onPressMessage)
                          }
                          activeOpacity={0.8}
                          onPress={(e) => {
                            e.stopPropagation?.();
                            if (isConnected && onPressMessage) {
                              onPressMessage(person);
                            } else if (
                              !isPending &&
                              !isConnected &&
                              !isConnecting
                            ) {
                              onPressConnect(person);
                            }
                          }}
                        >
                          {isConnecting ? (
                            <ActivityIndicator size="small" color="#FFFFFF" />
                          ) : isConnected ? (
                            <Ionicons
                              name="checkmark-circle"
                              size={16}
                              color="#16A34A"
                            />
                          ) : isPending ? (
                            <Ionicons
                              name="time-outline"
                              size={16}
                              color="#FFFFFF"
                            />
                          ) : (
                            <Ionicons
                              name="person-add"
                              size={15}
                              color="#FFFFFF"
                            />
                          )}
                        </TouchableOpacity>
                      </Animated.View>
                    </Animated.View>

                    {/* Prominent full-width Connect button for featured card */}
                    <Animated.View
                      style={[
                        styles.fullConnectWrapper,
                        {
                          opacity: fullConnectOpacity,
                          transform: [{ translateY: fullConnectTranslateY }],
                        },
                      ]}
                      pointerEvents={isFeatured ? 'auto' : 'none'}
                    >
                      <TouchableOpacity
                        style={[
                          styles.connectButton,
                          isConnected && styles.connectButtonConnected,
                          isPending && styles.connectButtonPending,
                        ]}
                        disabled={
                          isConnecting ||
                          isPending ||
                          (isConnected && !onPressMessage)
                        }
                        activeOpacity={0.8}
                        onPress={(e) => {
                          e.stopPropagation?.();
                          if (isConnected && onPressMessage) {
                            onPressMessage(person);
                          } else if (
                            !isPending &&
                            !isConnected &&
                            !isConnecting
                          ) {
                            onPressConnect(person);
                          }
                        }}
                      >
                        {isConnecting ? (
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : isConnected ? (
                          <>
                            <Ionicons
                              name="checkmark-circle"
                              size={13}
                              color="#16A34A"
                            />
                            <Text style={styles.connectTextConnected}>
                              Connected
                            </Text>
                          </>
                        ) : isPending ? (
                          <>
                            <Ionicons
                              name="time-outline"
                              size={13}
                              color={Colors.brand.primary}
                            />
                            <Text style={styles.connectTextPending}>
                              Pending
                            </Text>
                          </>
                        ) : (
                          <>
                            <Ionicons
                              name="person-add"
                              size={13}
                              color="#FFFFFF"
                            />
                            <Text style={styles.connectTextPrimary}>
                              Connect
                            </Text>
                          </>
                        )}
                      </TouchableOpacity>
                    </Animated.View>
                  </View>
                </TouchableOpacity>
              </Animated.View>
            );
          })}
        </Animated.ScrollView>

        {/* Carousel Pagination Dots */}
        {people.length > 1 && (
          <View style={styles.paginationContainer}>
            {people.map((_, i) => {
              const isDotActive = activeIndex === i;
              return (
                <View
                  key={i}
                  style={[
                    styles.dot,
                    isDotActive ? styles.dotActive : styles.dotInactive,
                  ]}
                />
              );
            })}
          </View>
        )}
      </View>
    );
  }
);

const styles = StyleSheet.create({
  container: {
    marginTop: Spacing[1],
    marginBottom: Spacing[5],
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing[4],
    marginBottom: 14,
  },
  headerLeft: {
    flex: 1,
    paddingRight: 10,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sparkleIcon: {
    marginRight: 6,
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 19,
    color: Colors.neutral.charcoal,
    letterSpacing: -0.3,
  },
  sectionSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    color: Colors.neutral.gray500,
    marginTop: 2,
  },
  seeAllButton: {
    paddingVertical: 5,
    paddingHorizontal: 10,
    backgroundColor: '#F1F5F9',
    borderRadius: 14,
  },
  seeAllText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: Colors.brand.primary,
  },
  scrollContent: {
    paddingVertical: 10,
    alignItems: 'center',
  },
  cardWrapper: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: {
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: Colors.neutral.gray200,
    position: 'relative',
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.06)',
  },
  cardFeaturedShadow: {
    shadowColor: Colors.brand.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 6,
  },
  cardSecondaryShadow: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  cardImage: {
    width: '100%',
    height: '100%',
  },
  fallbackContainer: {
    backgroundColor: Colors.neutral.gray200,
    justifyContent: 'center',
    alignItems: 'center',
  },
  fallbackInitial: {
    fontFamily: FontFamily.bold,
    fontSize: 30,
    color: Colors.neutral.charcoal,
  },
  activeBorderOverlay: {
    ...StyleSheet.absoluteFill,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: Colors.brand.primary,
  },
  cardFooter: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 92,
    paddingHorizontal: 12,
  },
  usernameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 34,
  },
  username: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: Colors.neutral.white,
    letterSpacing: -0.2,
    textShadowColor: 'rgba(0, 0, 0, 0.6)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
    flex: 1,
    paddingRight: 6,
  },
  compactConnectWrapper: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  compactConnectBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(17, 24, 39, 0.55)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  compactConnectBtnPending: {
    backgroundColor: 'rgba(37, 99, 235, 0.85)',
    borderColor: Colors.brand.primary,
  },
  compactConnectBtnConnected: {
    backgroundColor: 'rgba(22, 163, 74, 0.85)',
    borderColor: '#16A34A',
  },
  fullConnectWrapper: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 12,
  },
  connectButton: {
    backgroundColor: Colors.brand.primary,
    borderRadius: 14,
    height: 36,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    shadowColor: Colors.brand.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 2,
  },
  connectButtonPending: {
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderWidth: 1,
    borderColor: Colors.brand.primary,
    shadowOpacity: 0,
    elevation: 0,
  },
  connectButtonConnected: {
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderWidth: 1,
    borderColor: '#16A34A',
    shadowOpacity: 0,
    elevation: 0,
  },
  connectTextPrimary: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: Colors.neutral.white,
  },
  connectTextPending: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: Colors.brand.primary,
  },
  connectTextConnected: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#16A34A',
  },
  paginationContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 12,
    gap: 6,
  },
  dot: {
    height: 5,
    borderRadius: 2.5,
  },
  dotActive: {
    width: 18,
    backgroundColor: Colors.brand.primary,
  },
  dotInactive: {
    width: 5,
    backgroundColor: '#BFDBFE',
  },
});

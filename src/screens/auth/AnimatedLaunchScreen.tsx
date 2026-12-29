// AnimatedLaunchScreen — Production-ready branded launch experience for HobbyCircle
// Sequence (~2.3-2.6s total):
// Stage 1 (0.0-0.3s): Icon Appears — Logo fades in with subtle scale up.
// Stage 2 (0.3-0.6s): Logo Settles — Logo scales to full size with purple radial glow & rays.
// Stage 3 & 4 (0.6-1.8s): Hobbies & Stars Emerge & Spread — 11 sports & hobby elements emerge from behind logo,
//                         floating purple stars fade up and twinkle, speed streaks radiate outward.
// Stage 5, 6, 7 (1.8-2.4s): THE BURST & TRANSITION — Elements accelerate outward beyond the screen bounds,
//                           radial burst rays explode outward, logo zooms through portal, and screen
//                           crossfades seamlessly into the Home screen.
// Supports AccessibilityInfo.isReduceMotionEnabled().

import React, { useEffect, useRef, useCallback } from 'react';
import {
  View,
  Animated,
  StyleSheet,
  Dimensions,
  StatusBar,
  AccessibilityInfo,
  Easing,
  Image,
} from 'react-native';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Approved brand assets
const LOGO_SOURCE = require('../../assets/images/splash/logo_approved.png');
const RIPPLE_SOURCE = require('../../assets/images/splash/glow_ripple.png');
const BURST_RAYS_SOURCE = require('../../assets/images/splash/burst_rays.png');
const SPARKLE_STAR_SOURCE = require('../../assets/images/splash/sparkle_star.png');

// 11 Sports and Hobby assets
const SOCCER_BALL = require('../../assets/images/splash/soccer_ball.png');
const BASKETBALL = require('../../assets/images/splash/basketball.png');
const TENNIS_BALL = require('../../assets/images/splash/tennis_ball.png');
const SHUTTLECOCK = require('../../assets/images/splash/shuttlecock.png');
const CONTROLLER = require('../../assets/images/splash/controller.png');
const CAMERA = require('../../assets/images/splash/camera.png');
const SNEAKER = require('../../assets/images/splash/sneaker.png');
const BOOK = require('../../assets/images/splash/book.png');
const PALETTE = require('../../assets/images/splash/palette.png');
const HEADPHONES = require('../../assets/images/splash/headphones.png');
const MUSIC_NOTE = require('../../assets/images/splash/music_note.png');

// Approved brand colors
const BG_COLOR = '#08090C'; // Foray dark canvas
const LOGO_SIZE = 132;

interface AnimatedLaunchScreenProps {
  /** Called when the animation has completed and underlying screen should be active */
  onAnimationComplete: () => void;
  /** Whether the startup service / destination is ready */
  isReady: boolean;
}

interface HobbyItemConfig {
  id: string;
  source: any;
  width: number;
  height: number;
  targetX: number;
  targetY: number;
  targetRotate: string;
  burstRotate: string;
  targetScale: number;
  delayMs: number;
}

const HOBBY_ITEMS: HobbyItemConfig[] = [
  // 1. Soccer ball — Top-Left
  {
    id: 'soccer',
    source: SOCCER_BALL,
    width: 66,
    height: 66,
    targetX: -SCREEN_WIDTH * 0.32,
    targetY: -SCREEN_HEIGHT * 0.25,
    targetRotate: '-16deg',
    burstRotate: '-28deg',
    targetScale: 1.0,
    delayMs: 0,
  },
  // 2. Basketball — Top-Right
  {
    id: 'basketball',
    source: BASKETBALL,
    width: 68,
    height: 68,
    targetX: SCREEN_WIDTH * 0.32,
    targetY: -SCREEN_HEIGHT * 0.24,
    targetRotate: '15deg',
    burstRotate: '28deg',
    targetScale: 1.0,
    delayMs: 30,
  },
  // 3. Headphones — Top-Center (above logo)
  {
    id: 'headphones',
    source: HEADPHONES,
    width: 58,
    height: 68,
    targetX: -SCREEN_WIDTH * 0.05,
    targetY: -SCREEN_HEIGHT * 0.33,
    targetRotate: '10deg',
    burstRotate: '18deg',
    targetScale: 0.95,
    delayMs: 60,
  },
  // 4. Tennis ball — Mid-Left
  {
    id: 'tennis',
    source: TENNIS_BALL,
    width: 54,
    height: 54,
    targetX: -SCREEN_WIDTH * 0.37,
    targetY: -SCREEN_HEIGHT * 0.08,
    targetRotate: '20deg',
    burstRotate: '35deg',
    targetScale: 0.9,
    delayMs: 90,
  },
  // 5. Shuttlecock — Mid-Right
  {
    id: 'shuttlecock',
    source: SHUTTLECOCK,
    width: 60,
    height: 60,
    targetX: SCREEN_WIDTH * 0.36,
    targetY: -SCREEN_HEIGHT * 0.08,
    targetRotate: '-30deg',
    burstRotate: '-45deg',
    targetScale: 0.92,
    delayMs: 120,
  },
  // 6. Game controller — Lower-Mid-Left
  {
    id: 'controller',
    source: CONTROLLER,
    width: 68,
    height: 48,
    targetX: -SCREEN_WIDTH * 0.32,
    targetY: SCREEN_HEIGHT * 0.08,
    targetRotate: '-12deg',
    burstRotate: '-22deg',
    targetScale: 0.95,
    delayMs: 150,
  },
  // 7. Camera — Lower-Mid-Right
  {
    id: 'camera',
    source: CAMERA,
    width: 64,
    height: 52,
    targetX: SCREEN_WIDTH * 0.32,
    targetY: SCREEN_HEIGHT * 0.08,
    targetRotate: '12deg',
    burstRotate: '24deg',
    targetScale: 0.95,
    delayMs: 180,
  },
  // 8. Running sneaker — Bottom-Left
  {
    id: 'sneaker',
    source: SNEAKER,
    width: 70,
    height: 38,
    targetX: -SCREEN_WIDTH * 0.28,
    targetY: SCREEN_HEIGHT * 0.25,
    targetRotate: '-14deg',
    burstRotate: '-26deg',
    targetScale: 0.95,
    delayMs: 210,
  },
  // 9. Book — Bottom-Right
  {
    id: 'book',
    source: BOOK,
    width: 62,
    height: 50,
    targetX: SCREEN_WIDTH * 0.25,
    targetY: SCREEN_HEIGHT * 0.26,
    targetRotate: '16deg',
    burstRotate: '30deg',
    targetScale: 0.95,
    delayMs: 240,
  },
  // 10. Paint palette — Lower-Right Edge
  {
    id: 'palette',
    source: PALETTE,
    width: 64,
    height: 52,
    targetX: SCREEN_WIDTH * 0.36,
    targetY: SCREEN_HEIGHT * 0.19,
    targetRotate: '-10deg',
    burstRotate: '-20deg',
    targetScale: 0.92,
    delayMs: 270,
  },
  // 11. Music note — Bottom-Center (below logo)
  {
    id: 'music_note',
    source: MUSIC_NOTE,
    width: 56,
    height: 56,
    targetX: 0,
    targetY: SCREEN_HEIGHT * 0.17,
    targetRotate: '0deg',
    burstRotate: '0deg',
    targetScale: 0.95,
    delayMs: 300,
  },
];

// 6 Floating glowing stars / sparkles
const SPARKLE_STARS = [
  { id: 's1', targetX: -SCREEN_WIDTH * 0.18, targetY: -SCREEN_HEIGHT * 0.20, size: 24, delayMs: 80 },
  { id: 's2', targetX: SCREEN_WIDTH * 0.18, targetY: -SCREEN_HEIGHT * 0.20, size: 28, delayMs: 120 },
  { id: 's3', targetX: -SCREEN_WIDTH * 0.22, targetY: -SCREEN_HEIGHT * 0.02, size: 20, delayMs: 160 },
  { id: 's4', targetX: SCREEN_WIDTH * 0.22, targetY: -SCREEN_HEIGHT * 0.01, size: 22, delayMs: 200 },
  { id: 's5', targetX: -SCREEN_WIDTH * 0.16, targetY: SCREEN_HEIGHT * 0.14, size: 24, delayMs: 240 },
  { id: 's6', targetX: SCREEN_WIDTH * 0.16, targetY: SCREEN_HEIGHT * 0.14, size: 26, delayMs: 280 },
];

export function AnimatedLaunchScreen({
  onAnimationComplete,
  isReady,
}: AnimatedLaunchScreenProps) {
  // Master container opacity for crossfade into Home screen
  const containerOpacity = useRef(new Animated.Value(1)).current;

  // Ambient corner glows
  const ambientGlowOpacity = useRef(new Animated.Value(0)).current;

  // Logo animation node:
  // 0 -> 1: entrance (scale 0.75 -> 1.0, opacity 0 -> 1)
  // 1 -> 2: burst zoom through portal (scale 1.0 -> 2.4, opacity 1 -> 0)
  const logoProgress = useRef(new Animated.Value(0)).current;

  // Glow ripple (scale 0.6 -> 2.1, opacity 0 -> 0.75 -> 0.35)
  const rippleScale = useRef(new Animated.Value(0.6)).current;
  const rippleOpacity = useRef(new Animated.Value(0)).current;

  // Radial speed streaks / burst rays node:
  // 0 -> 1: fade in (opacity 0 -> 0.45, scale 0.8 -> 1.05)
  // 1 -> 2: burst explosion (opacity 0.45 -> 0.9 -> 0, scale 1.05 -> 3.4)
  const raysProgress = useRef(new Animated.Value(0)).current;

  // 11 Hobby items animation progress values (0: tucked, 1: spread, 2: burst beyond edges)
  const objectAnims = useRef(
    HOBBY_ITEMS.map(() => new Animated.Value(0))
  ).current;

  // 6 Floating stars animation progress values (0: hidden, 1: floating/twinkling, 2: burst out)
  const starAnims = useRef(
    SPARKLE_STARS.map(() => new Animated.Value(0))
  ).current;

  const hasCompletedRef = useRef(false);
  const isReadyRef = useRef(isReady);
  isReadyRef.current = isReady;

  const animationSequenceFinishedRef = useRef(false);
  const burstStartedRef = useRef(false);

  const complete = useCallback(() => {
    if (hasCompletedRef.current) return;
    hasCompletedRef.current = true;
    console.log('[Splash] Complete called, handing over to Home screen');
    onAnimationComplete();
  }, [onAnimationComplete]);

  // Stage 5, 6, 7: Explosive Burst Transition into Home Screen
  const startBurstTransition = useCallback(() => {
    if (burstStartedRef.current || hasCompletedRef.current) return;
    burstStartedRef.current = true;
    console.log('[Splash] Starting explosive burst transition into Home screen');

    const burstParallel: Animated.CompositeAnimation[] = [
      // Master container crossfades smoothly
      Animated.timing(containerOpacity, {
        toValue: 0,
        duration: 480,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }),
      // Logo magnifies forward like a portal zoom
      Animated.timing(logoProgress, {
        toValue: 2,
        duration: 450,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }),
      // Radial burst rays explode outward
      Animated.timing(raysProgress, {
        toValue: 2,
        duration: 480,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      // Ripple fades out
      Animated.timing(rippleOpacity, {
        toValue: 0,
        duration: 250,
        useNativeDriver: true,
      }),
    ];

    // All 11 hobby objects accelerate rapidly outward past the screen bounds
    HOBBY_ITEMS.forEach((_, index) => {
      burstParallel.push(
        Animated.timing(objectAnims[index], {
          toValue: 2,
          duration: 480,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        })
      );
    });

    // All 6 stars burst outward
    SPARKLE_STARS.forEach((_, index) => {
      burstParallel.push(
        Animated.timing(starAnims[index], {
          toValue: 2,
          duration: 450,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        })
      );
    });

    Animated.parallel(burstParallel).start(() => {
      complete();
    });
  }, [complete, containerOpacity, logoProgress, raysProgress, rippleOpacity, objectAnims, starAnims]);

  useEffect(() => {
    let isMounted = true;
    console.log('[Splash] Component mounted, starting orchestrated choreography');

    // Ambient background fade (0.0-0.2s)
    Animated.timing(ambientGlowOpacity, {
      toValue: 1,
      duration: 200,
      useNativeDriver: true,
    }).start();

    // Check reduce motion without delaying
    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduceMotion) => {
        if (!isMounted) return;
        if (reduceMotion) {
          console.log('[Splash] Reduce motion active, fast fade');
          logoProgress.setValue(1);
          animationSequenceFinishedRef.current = true;
          if (isReadyRef.current) {
            startBurstTransition();
          }
        }
      })
      .catch(() => {});

    // Stage 1 & 2: Logo Entrance (0.1-0.5s)
    Animated.timing(logoProgress, {
      toValue: 1,
      duration: 440,
      easing: Easing.out(Easing.back(1.15)),
      useNativeDriver: true,
    }).start(() => {
      if (!isMounted) return;
      console.log('[Splash] Logo entrance settled, starting ripple, rays, and elements emergence');

      // Stage 2: Glow Ripple
      Animated.parallel([
        Animated.timing(rippleScale, {
          toValue: 2.1,
          duration: 650,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.sequence([
          Animated.timing(rippleOpacity, {
            toValue: 0.75,
            duration: 260,
            useNativeDriver: true,
          }),
          Animated.timing(rippleOpacity, {
            toValue: 0.35,
            duration: 390,
            useNativeDriver: true,
          }),
        ]),
        // Radial speed rays fade in
        Animated.timing(raysProgress, {
          toValue: 1,
          duration: 650,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ]).start();

      // Stage 3 & 4: 11 Hobby & Sports objects emerge with staggered delays
      let completedCount = 0;
      HOBBY_ITEMS.forEach((item, index) => {
        setTimeout(() => {
          if (!isMounted) return;
          Animated.timing(objectAnims[index], {
            toValue: 1,
            duration: 540,
            easing: Easing.out(Easing.back(1.2)),
            useNativeDriver: true,
          }).start(() => {
            completedCount++;
            if (completedCount === HOBBY_ITEMS.length) {
              console.log('[Splash] All 11 elements and stars spread across screen');
              animationSequenceFinishedRef.current = true;

              // Hold layout for 450ms so user can enjoy the full arrangement
              setTimeout(() => {
                if (!isMounted) return;
                if (isReadyRef.current) {
                  startBurstTransition();
                }
              }, 450);
            }
          });
        }, item.delayMs);
      });

      // 6 Floating stars fade up and twinkle
      SPARKLE_STARS.forEach((star, index) => {
        setTimeout(() => {
          if (!isMounted) return;
          Animated.timing(starAnims[index], {
            toValue: 1,
            duration: 480,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }).start();
        }, star.delayMs);
      });
    });

    // Failsafe timer only helps recover after the destination is ready. It must
    // not dismiss the launch screen while auth/session restoration is pending.
    const failsafe = setTimeout(() => {
      if (isMounted && isReadyRef.current && !hasCompletedRef.current) {
        console.warn('[Splash] Failsafe timer fired');
        startBurstTransition();
      }
    }, 4800);

    return () => {
      isMounted = false;
      clearTimeout(failsafe);
    };
  }, [
    ambientGlowOpacity,
    logoProgress,
    rippleOpacity,
    rippleScale,
    raysProgress,
    objectAnims,
    starAnims,
    startBurstTransition,
  ]);

  // When app data becomes ready after the emergence choreography has completed
  useEffect(() => {
    if (isReady && animationSequenceFinishedRef.current && !burstStartedRef.current) {
      startBurstTransition();
    }
  }, [isReady, startBurstTransition]);

  // Interpolations for central logo:
  const logoScale = logoProgress.interpolate({
    inputRange: [0, 1, 2],
    outputRange: [0.75, 1.0, 2.4],
  });

  const logoOpacity = logoProgress.interpolate({
    inputRange: [0, 0.35, 1, 1.25, 2],
    outputRange: [0, 1, 1, 0.7, 0],
  });

  // Interpolations for radial burst rays:
  const raysScale = raysProgress.interpolate({
    inputRange: [0, 1, 2],
    outputRange: [0.8, 1.05, 3.4],
  });

  const raysOpacity = raysProgress.interpolate({
    inputRange: [0, 0.5, 1, 1.2, 2],
    outputRange: [0, 0.2, 0.45, 0.9, 0],
  });

  return (
    <Animated.View
      style={[styles.container, { opacity: containerOpacity }]}
      pointerEvents="auto"
    >
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      {/* Ambient background glows */}
      <Animated.View
        style={[styles.ambientGlowContainer, { opacity: ambientGlowOpacity }]}
        pointerEvents="none"
      >
        <View style={styles.topRightGlow} />
        <View style={styles.bottomLeftGlow} />
      </Animated.View>

      {/* Center stage */}
      <View style={styles.centerStage}>
        {/* Radial burst rays / speed streaks */}
        <Animated.View
          style={[
            styles.raysWrapper,
            {
              opacity: raysOpacity,
              transform: [{ scale: raysScale }],
            },
          ]}
          pointerEvents="none"
        >
          <Image
            source={BURST_RAYS_SOURCE}
            style={styles.raysImage}
            resizeMode="contain"
          />
        </Animated.View>

        {/* Purple Glow Ripple behind logo and objects */}
        <Animated.View
          style={[
            styles.rippleWrapper,
            {
              opacity: rippleOpacity,
              transform: [{ scale: rippleScale }],
            },
          ]}
          pointerEvents="none"
        >
          <Image
            source={RIPPLE_SOURCE}
            style={styles.rippleImage}
            resizeMode="contain"
          />
        </Animated.View>

        {/* 6 Floating stars / sparkles */}
        {SPARKLE_STARS.map((star, index) => {
          const anim = starAnims[index];

          const translateX = anim.interpolate({
            inputRange: [0, 1, 2],
            outputRange: [0, star.targetX, star.targetX * 2.8],
          });

          const translateY = anim.interpolate({
            inputRange: [0, 1, 2],
            outputRange: [0, star.targetY, star.targetY * 2.8],
          });

          const scale = anim.interpolate({
            inputRange: [0, 1, 2],
            outputRange: [0.1, 1.0, 1.8],
          });

          const opacity = anim.interpolate({
            inputRange: [0, 0.2, 1, 1.3, 2],
            outputRange: [0, 1, 0.95, 0.6, 0],
          });

          return (
            <Animated.View
              key={star.id}
              style={[
                styles.starWrapper,
                {
                  width: star.size,
                  height: star.size,
                  opacity,
                  transform: [
                    { translateX },
                    { translateY },
                    { scale },
                  ],
                },
              ]}
              pointerEvents="none"
            >
              <Image
                source={SPARKLE_STAR_SOURCE}
                style={styles.starImage}
                resizeMode="contain"
              />
            </Animated.View>
          );
        })}

        {/* 11 Hobby & Sports objects emerging & bursting */}
        {HOBBY_ITEMS.map((item, index) => {
          const anim = objectAnims[index];

          const translateX = anim.interpolate({
            inputRange: [0, 1, 2],
            outputRange: [0, item.targetX, item.targetX * 3.2],
          });

          const translateY = anim.interpolate({
            inputRange: [0, 1, 2],
            outputRange: [0, item.targetY, item.targetY * 3.2],
          });

          const scale = anim.interpolate({
            inputRange: [0, 1, 2],
            outputRange: [0.15, item.targetScale, item.targetScale * 1.65],
          });

          const opacity = anim.interpolate({
            inputRange: [0, 0.12, 1, 1.35, 2],
            outputRange: [0, 1, 1, 0.85, 0],
          });

          const rotate = anim.interpolate({
            inputRange: [0, 1, 2],
            outputRange: ['0deg', item.targetRotate, item.burstRotate],
          });

          return (
            <Animated.View
              key={item.id}
              style={[
                styles.hobbyObjectWrapper,
                {
                  width: item.width,
                  height: item.height,
                  opacity,
                  transform: [
                    { translateX },
                    { translateY },
                    { scale },
                    { rotate },
                  ],
                },
              ]}
              pointerEvents="none"
            >
              <Image
                source={item.source}
                style={styles.hobbyObjectImage}
                resizeMode="contain"
              />
            </Animated.View>
          );
        })}

        {/* Centered Approved HobbyCircle Logo */}
        <Animated.View
          style={[
            styles.logoWrapper,
            {
              opacity: logoOpacity,
              transform: [{ scale: logoScale }],
            },
          ]}
        >
          <Image
            source={LOGO_SOURCE}
            style={styles.logoImage}
            resizeMode="contain"
          />
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    backgroundColor: BG_COLOR,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 9999,
  },
  ambientGlowContainer: {
    ...StyleSheet.absoluteFill,
  },
  topRightGlow: {
    position: 'absolute',
    top: -SCREEN_WIDTH * 0.25,
    right: -SCREEN_WIDTH * 0.25,
    width: SCREEN_WIDTH * 0.9,
    height: SCREEN_WIDTH * 0.9,
    borderRadius: (SCREEN_WIDTH * 0.9) / 2,
    backgroundColor: 'rgba(48, 58, 73, 0.15)',
  },
  bottomLeftGlow: {
    position: 'absolute',
    bottom: -SCREEN_WIDTH * 0.3,
    left: -SCREEN_WIDTH * 0.3,
    width: SCREEN_WIDTH * 0.85,
    height: SCREEN_WIDTH * 0.85,
    borderRadius: (SCREEN_WIDTH * 0.85) / 2,
    backgroundColor: 'rgba(17, 24, 39, 0.04)',
  },
  centerStage: {
    width: LOGO_SIZE,
    height: LOGO_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  raysWrapper: {
    position: 'absolute',
    width: LOGO_SIZE * 3.4,
    height: LOGO_SIZE * 3.4,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 0,
  },
  raysImage: {
    width: '100%',
    height: '100%',
  },
  rippleWrapper: {
    position: 'absolute',
    width: LOGO_SIZE * 2.2,
    height: LOGO_SIZE * 2.2,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  rippleImage: {
    width: '100%',
    height: '100%',
  },
  starWrapper: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 4,
  },
  starImage: {
    width: '100%',
    height: '100%',
  },
  hobbyObjectWrapper: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 6,
  },
  hobbyObjectImage: {
    width: '100%',
    height: '100%',
  },
  logoWrapper: {
    width: LOGO_SIZE,
    height: LOGO_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
    shadowColor: '#111827',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 16,
    elevation: 8,
  },
  logoImage: {
    width: LOGO_SIZE,
    height: LOGO_SIZE,
    borderRadius: 28,
  },
});

// HomeChallengesSection.tsx
// FORAY Home Screen — Section 02: MY CHALLENGES
// Design: Avant-garde Swiss Editorial × Art-school Graphic Design
// Asymmetric gallery of challenge "poster artworks"

import React, { useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import { useAppTheme } from '../../../theme';
import type { TaskWithDetails } from '../../../types/task';

// ─── Palette ────────────────────────────────────────────────────────────────
const CORAL = '#E8826A';
const OCHRE = '#D4A843';
const SKY_BLUE = '#7BA8C4';
const DUSTY_PINK = '#D4927A';
const INK = '#0E0E0E';
const IVORY = '#FAF8F3';
const IVORY_DIM = '#EDE9E0';

// Cover accent palette cycles per slot
const COVER_ACCENTS = [CORAL, OCHRE, SKY_BLUE, DUSTY_PINK];

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const SECTION_H = 240; // total gallery height
const GUTTER = 12;
const HORIZONTAL_PAD = 16;
const INNER_W = SCREEN_WIDTH - HORIZONTAL_PAD * 2;
const FEATURED_W = Math.floor(INNER_W * 0.62);
const SMALL_W = INNER_W - FEATURED_W - GUTTER;
const SMALL_H = (SECTION_H - GUTTER) / 2;

// ─── Props ───────────────────────────────────────────────────────────────────
export interface HomeChallengesSectionProps {
  myTasks: TaskWithDetails[];
  partnerTasks: TaskWithDetails[];
  isLoading?: boolean;
  onPressChallenge: (task: TaskWithDetails) => void;
  onPressCreateChallenge: () => void;
  onPressSeeAll: () => void;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────
function getCategoryLabel(task: TaskWithDetails): string {
  if (task.hobby?.name) {
    return task.hobby.name.toUpperCase().slice(0, 10);
  }
  if (task.recurrence_type === 'daily') return 'DAILY';
  if (task.recurrence_type === 'one_off') return 'ONE-OFF';
  return 'CHALLENGE';
}

function getProgressRatio(task: TaskWithDetails): number {
  const target = (task as any).target_days ?? task.frequency_target ?? task.target_value ?? 1;
  const current = task.current_streak ?? 0;
  if (target <= 0) return 0;
  return Math.min(current / target, 1);
}

function getStreakLabel(task: TaskWithDetails): string {
  const streak = task.current_streak ?? 0;
  const target = (task as any).target_days ?? task.frequency_target ?? task.target_value ?? 0;
  if (target > 0) return `${streak} / ${target}`;
  return `${streak}`;
}

// ─── Geometric background patterns ───────────────────────────────────────────
// Diagonal stripe pattern — alternating thin bars at ~45deg using skewed Views
function DiagonalPattern({
  color,
  opacity = 0.12,
}: {
  color: string;
  opacity?: number;
}) {
  const bars = Array.from({ length: 10 });
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {bars.map((_, i) => (
        <View
          key={i}
          style={{
            position: 'absolute',
            width: 1.5,
            top: 0,
            bottom: 0,
            left: i * 22 - 10,
            backgroundColor: color,
            opacity,
            transform: [{ skewX: '-18deg' }],
          }}
        />
      ))}
    </View>
  );
}

// Dot grid pattern
function DotGrid({
  color,
  opacity = 0.15,
}: {
  color: string;
  opacity?: number;
}) {
  const rows = 5;
  const cols = 5;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {Array.from({ length: rows }).map((_, row) =>
        Array.from({ length: cols }).map((_, col) => (
          <View
            key={`${row}-${col}`}
            style={{
              position: 'absolute',
              width: 2,
              height: 2,
              borderRadius: 1,
              backgroundColor: color,
              opacity,
              top: 10 + row * 16,
              left: 10 + col * 16,
            }}
          />
        ))
      )}
    </View>
  );
}

// ─── Progress Bar ─────────────────────────────────────────────────────────────
function ProgressBar({
  ratio,
  accent,
  trackColor,
}: {
  ratio: number;
  accent: string;
  trackColor: string;
}) {
  return (
    <View
      style={{
        height: 2,
        backgroundColor: trackColor,
        borderRadius: 1,
        overflow: 'hidden',
        marginTop: 6,
      }}
    >
      <View
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          bottom: 0,
          width: `${Math.max(ratio * 100, 2)}%`,
          backgroundColor: accent,
          borderRadius: 1,
        }}
      />
    </View>
  );
}

// ─── Challenge Cover Card (featured large) ────────────────────────────────────
interface CoverCardProps {
  task: TaskWithDetails;
  index: number;
  width: number;
  height: number;
  onPress: (task: TaskWithDetails) => void;
  isDark: boolean;
  useDotsPattern?: boolean;
}

const CoverCard = React.memo(function CoverCard({
  task,
  index,
  width,
  height,
  onPress,
  isDark,
  useDotsPattern = false,
}: CoverCardProps) {
  const accent = COVER_ACCENTS[index % COVER_ACCENTS.length];
  const bgBase = isDark ? INK : IVORY_DIM;
  const textBase = isDark ? IVORY : INK;
  const progressRatio = getProgressRatio(task);
  const categoryLabel = getCategoryLabel(task);
  const streakLabel = getStreakLabel(task);
  const edNum = String(index + 1).padStart(2, '0');
  const isCompleted = task.status === 'completed';

  return (
    <TouchableOpacity
      onPress={() => onPress(task)}
      activeOpacity={0.88}
      style={[
        styles.coverCard,
        {
          width,
          height,
          backgroundColor: bgBase,
          borderColor: accent + '55',
        },
      ]}
    >
      {/* Background pattern */}
      {useDotsPattern ? (
        <DotGrid color={accent} opacity={0.2} />
      ) : (
        <DiagonalPattern color={accent} opacity={0.14} />
      )}

      {/* Top accent bar */}
      <View
        style={[
          styles.accentBar,
          { backgroundColor: accent },
        ]}
      />

      {/* Edition number — top right */}
      <View style={styles.edNumWrap}>
        <Text
          style={[
            styles.edNum,
            { color: accent, fontFamily: 'Inter_700Bold' },
          ]}
        >
          {edNum}
        </Text>
      </View>

      {/* Category label */}
      <View style={styles.cardBody}>
        <Text
          style={[
            styles.categoryLabel,
            { color: accent, fontFamily: 'Inter_700Bold' },
          ]}
          numberOfLines={1}
        >
          {categoryLabel}
        </Text>

        {/* Title */}
        <Text
          style={[
            styles.coverTitle,
            {
              color: textBase,
              fontFamily: 'Inter_800ExtraBold',
              marginTop: 4,
            },
          ]}
          numberOfLines={3}
        >
          {task.title}
        </Text>

        {/* Status badge */}
        {isCompleted && (
          <View
            style={[
              styles.completedBadge,
              { borderColor: accent + '88', backgroundColor: accent + '22' },
            ]}
          >
            <Text
              style={[
                styles.completedBadgeText,
                { color: accent, fontFamily: 'Inter_600SemiBold' },
              ]}
            >
              DONE
            </Text>
          </View>
        )}
      </View>

      {/* Footer — streak & progress */}
      <View style={styles.cardFooter}>
        <ProgressBar
          ratio={progressRatio}
          accent={accent}
          trackColor={isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.12)'}
        />
        <View style={styles.footerRow}>
          <Text
            style={[
              styles.streakLabel,
              {
                color: isDark ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.4)',
                fontFamily: 'Inter_400Regular',
              },
            ]}
          >
            STREAK
          </Text>
          <Text
            style={[
              styles.streakValue,
              { color: textBase, fontFamily: 'Inter_700Bold' },
            ]}
          >
            {streakLabel}
          </Text>
        </View>
      </View>

      {/* Bottom edge rule */}
      <View
        style={[
          styles.bottomRule,
          { backgroundColor: accent + 'AA' },
        ]}
      />
    </TouchableOpacity>
  );
});

// ─── Empty State ─────────────────────────────────────────────────────────────
const EmptyState = React.memo(function EmptyState({
  isDark,
  onPressCreate,
}: {
  isDark: boolean;
  onPressCreate: () => void;
}) {
  const textBase = isDark ? IVORY : INK;
  const subColor = isDark ? 'rgba(250,248,243,0.4)' : 'rgba(14,14,14,0.4)';

  return (
    <View
      style={[
        styles.emptyWrap,
        {
          borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.1)',
          backgroundColor: isDark ? '#0C0C0A' : IVORY_DIM,
        },
      ]}
    >
      {/* Graphic accent — large diagonal cross */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <View
          style={[
            styles.crossBar,
            {
              backgroundColor: CORAL + '33',
              transform: [{ rotate: '45deg' }],
              top: -40,
              left: -40,
            },
          ]}
        />
        <View
          style={[
            styles.crossBar,
            {
              backgroundColor: OCHRE + '22',
              transform: [{ rotate: '-45deg' }],
              top: 20,
              left: 60,
            },
          ]}
        />
      </View>

      <View style={styles.emptyContent}>
        <Text
          style={[
            styles.emptyHeadline,
            { color: textBase, fontFamily: 'Inter_800ExtraBold' },
          ]}
        >
          NO ACTIVE{'\n'}CHALLENGES
        </Text>
        <View style={[styles.emptyRule, { backgroundColor: CORAL }]} />
        <Text
          style={[
            styles.emptySubtitle,
            { color: subColor, fontFamily: 'Inter_400Regular' },
          ]}
        >
          Dare yourself — set a challenge
        </Text>
        <TouchableOpacity
          onPress={onPressCreate}
          activeOpacity={0.85}
          style={[styles.emptyBtn, { borderColor: CORAL }]}
        >
          <Text
            style={[
              styles.emptyBtnText,
              { color: CORAL, fontFamily: 'Inter_700Bold' },
            ]}
          >
            + CREATE CHALLENGE
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
});

// ─── Loading State ────────────────────────────────────────────────────────────
const LoadingState = React.memo(function LoadingState({ isDark }: { isDark: boolean }) {
  const shimmer = isDark ? '#1A1A17' : '#E8E4DC';
  return (
    <View style={styles.loadingRow}>
      {[0.62, 0.35].map((ratio, i) => (
        <View
          key={i}
          style={{
            width: i === 0 ? FEATURED_W : SMALL_W,
            height: SECTION_H,
            backgroundColor: shimmer,
            borderRadius: 6,
            marginLeft: i === 0 ? 0 : GUTTER,
          }}
        />
      ))}
    </View>
  );
});

// ─── Main Component ───────────────────────────────────────────────────────────
export const HomeChallengesSection = React.memo(function HomeChallengesSection({
  myTasks,
  partnerTasks,
  isLoading = false,
  onPressChallenge,
  onPressCreateChallenge,
  onPressSeeAll,
}: HomeChallengesSectionProps) {
  const { isDark } = useAppTheme();

  // Combine tasks: my tasks first, then partner tasks — take up to 3 for the gallery
  const allTasks = useMemo(() => {
    const combined = [...myTasks, ...partnerTasks];
    // Active tasks first
    return combined
      .sort((a, b) => {
        if (a.status === 'active' && b.status !== 'active') return -1;
        if (b.status === 'active' && a.status !== 'active') return 1;
        return 0;
      })
      .slice(0, 3);
  }, [myTasks, partnerTasks]);

  const textBase = isDark ? IVORY : INK;
  const subColor = isDark ? 'rgba(250,248,243,0.4)' : 'rgba(14,14,14,0.4)';
  const totalCount = myTasks.length + partnerTasks.length;

  return (
    <View
      style={[
        styles.section,
        {
          borderTopColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)',
        },
      ]}
    >
      {/* Section Header */}
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <Text
            style={[
              styles.sectionNumber,
              { color: CORAL, fontFamily: 'Inter_700Bold' },
            ]}
          >
            02
          </Text>
          <View
            style={[
              styles.headerDivider,
              { backgroundColor: isDark ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.15)' },
            ]}
          />
          <Text
            style={[
              styles.sectionTitle,
              { color: textBase, fontFamily: 'Inter_800ExtraBold' },
            ]}
          >
            CHALLENGES
          </Text>
        </View>

        {totalCount > 3 && (
          <TouchableOpacity onPress={onPressSeeAll} activeOpacity={0.7}>
            <Text
              style={[
                styles.seeAll,
                { color: subColor, fontFamily: 'Inter_500Medium' },
              ]}
            >
              ALL {totalCount} →
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Body */}
      {isLoading ? (
        <LoadingState isDark={isDark} />
      ) : allTasks.length === 0 ? (
        <EmptyState isDark={isDark} onPressCreate={onPressCreateChallenge} />
      ) : (
        <View style={styles.gallery}>
          {/* Featured — large left card */}
          <CoverCard
            task={allTasks[0]}
            index={0}
            width={FEATURED_W}
            height={SECTION_H}
            onPress={onPressChallenge}
            isDark={isDark}
            useDotsPattern={false}
          />

          {/* Right stack — up to 2 smaller cards */}
          <View style={styles.smallStack}>
            {allTasks.slice(1, 3).map((task, i) => (
              <CoverCard
                key={task.id}
                task={task}
                index={i + 1}
                width={SMALL_W}
                height={SMALL_H}
                onPress={onPressChallenge}
                isDark={isDark}
                useDotsPattern={i % 2 === 1}
              />
            ))}

            {/* If only 1 task, fill the bottom slot with a create CTA */}
            {allTasks.length === 1 && (
              <TouchableOpacity
                onPress={onPressCreateChallenge}
                activeOpacity={0.85}
                style={[
                  styles.addSlot,
                  {
                    width: SMALL_W,
                    height: SMALL_H,
                    borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)',
                    backgroundColor: isDark ? '#0C0C0A' : IVORY_DIM,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.addSlotPlus,
                    { color: OCHRE, fontFamily: 'Inter_700Bold' },
                  ]}
                >
                  +
                </Text>
                <Text
                  style={[
                    styles.addSlotLabel,
                    {
                      color: isDark ? 'rgba(250,248,243,0.35)' : 'rgba(14,14,14,0.35)',
                      fontFamily: 'Inter_500Medium',
                    },
                  ]}
                >
                  NEW
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}

      {/* Create CTA below gallery when tasks exist */}
      {!isLoading && allTasks.length > 0 && (
        <TouchableOpacity
          onPress={onPressCreateChallenge}
          activeOpacity={0.8}
          style={styles.createRow}
        >
          <View
            style={[
              styles.createRule,
              {
                backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)',
              },
            ]}
          />
          <Text
            style={[
              styles.createLabel,
              {
                color: CORAL,
                fontFamily: 'Inter_600SemiBold',
              },
            ]}
          >
            + ADD CHALLENGE
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
});

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  section: {
    paddingTop: 20,
    paddingHorizontal: HORIZONTAL_PAD,
    paddingBottom: 8,
    borderTopWidth: 1,
  },
  // Header
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionNumber: {
    fontSize: 11,
    letterSpacing: 2,
  },
  headerDivider: {
    width: 1,
    height: 12,
    borderRadius: 1,
  },
  sectionTitle: {
    fontSize: 13,
    letterSpacing: 3,
  },
  seeAll: {
    fontSize: 11,
    letterSpacing: 1.5,
  },
  // Gallery layout
  gallery: {
    flexDirection: 'row',
    height: SECTION_H,
    gap: GUTTER,
  },
  smallStack: {
    flexDirection: 'column',
    gap: GUTTER,
  },
  // Cover card
  coverCard: {
    borderRadius: 6,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  accentBar: {
    height: 3,
    width: '100%',
  },
  edNumWrap: {
    position: 'absolute',
    top: 10,
    right: 10,
  },
  edNum: {
    fontSize: 10,
    letterSpacing: 2,
  },
  cardBody: {
    flex: 1,
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 4,
  },
  categoryLabel: {
    fontSize: 9,
    letterSpacing: 2.5,
  },
  coverTitle: {
    fontSize: 15,
    lineHeight: 18,
    letterSpacing: -0.3,
  },
  completedBadge: {
    alignSelf: 'flex-start',
    marginTop: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 2,
    borderWidth: 1,
  },
  completedBadgeText: {
    fontSize: 8,
    letterSpacing: 2,
  },
  // Footer
  cardFooter: {
    paddingHorizontal: 10,
    paddingBottom: 8,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 5,
  },
  streakLabel: {
    fontSize: 8,
    letterSpacing: 1.5,
  },
  streakValue: {
    fontSize: 11,
    letterSpacing: 0.5,
  },
  bottomRule: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 1.5,
  },
  // Loading
  loadingRow: {
    flexDirection: 'row',
    height: SECTION_H,
  },
  // Empty
  emptyWrap: {
    height: SECTION_H,
    borderRadius: 6,
    borderWidth: 1,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  emptyContent: {
    paddingHorizontal: 24,
    zIndex: 1,
  },
  emptyHeadline: {
    fontSize: 26,
    letterSpacing: -0.5,
    lineHeight: 30,
  },
  emptyRule: {
    width: 32,
    height: 2,
    marginTop: 10,
    marginBottom: 8,
    borderRadius: 1,
  },
  emptySubtitle: {
    fontSize: 12,
    letterSpacing: 0.5,
    marginBottom: 14,
  },
  emptyBtn: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: 3,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  emptyBtnText: {
    fontSize: 11,
    letterSpacing: 2,
  },
  crossBar: {
    position: 'absolute',
    width: 200,
    height: 60,
    borderRadius: 4,
  },
  // Add slot
  addSlot: {
    borderRadius: 6,
    borderWidth: 1,
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
  },
  addSlotPlus: {
    fontSize: 22,
    lineHeight: 26,
  },
  addSlotLabel: {
    fontSize: 9,
    letterSpacing: 2,
    marginTop: 2,
  },
  // Create row
  createRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
    gap: 10,
  },
  createRule: {
    flex: 1,
    height: 1,
  },
  createLabel: {
    fontSize: 11,
    letterSpacing: 2,
  },
});

export default HomeChallengesSection;

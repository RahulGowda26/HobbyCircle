// src/screens/tracker/HobbyHistoryScreen.tsx
// FORAY — Tracking History: Journal + Compact Performance Overview
// Displays real weekly/monthly performance summaries using user-local date boundaries
// alongside a chronological editorial journal of saved tracked activities.

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { FontFamily } from '../../theme';
import type { HobbySession } from '../../types/hobby-session';
import { hobbySessionService } from '../../services/tracker/hobby-session.service';
import { formatDuration, formatPace } from '../../services/tracker/gps-math';
import { getTemplateForHobby } from '../../services/tracker/hobby-templates';
import { UniversalSessionDetailModal } from './UniversalSessionDetailModal';
import { ActivityShareComposerModal } from './ActivityShareComposerModal';
import { useAuth } from '../../hooks/useAuth';

interface HobbyHistoryScreenProps {
  onBack?: () => void;
  onStartNewSession?: () => void;
  onShareActivity?: (session: HobbySession) => void;
}

function formatTotalActiveTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  if (hrs > 0) return `${hrs}h ${mins}m`;
  if (mins > 0) return `${mins}m`;
  return s > 0 ? `${s}s` : '0m';
}

function getLocalDateGroupLabel(isoString: string, now: Date): string {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return 'Recent';
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const itemStart = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((todayStart - itemStart) / 86400000);
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return d.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function HobbyHistoryScreen({
  onBack,
  onStartNewSession,
  onShareActivity,
}: HobbyHistoryScreenProps) {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const { user } = useAuth();

  const [period, setPeriod] = useState<'week' | 'month'>('week');
  const [sessions, setSessions] = useState<HobbySession[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [selectedSession, setSelectedSession] = useState<HobbySession | null>(null);
  const [isShareComposerOpen, setIsShareComposerOpen] = useState(false);
  const [sessionToShare, setSessionToShare] = useState<HobbySession | null>(null);

  const handleBack = onBack || (() => navigation.goBack());

  const loadSessions = useCallback(
    async (silent = false) => {
      if (!silent) setIsLoading(true);
      try {
        const data = await hobbySessionService.getUserSessions(user?.id || 'anonymous_user');
        setSessions(data || []);
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [user?.id]
  );

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  const overview = useMemo(
    () => hobbySessionService.computeTrackingOverview(sessions, period),
    [sessions, period]
  );

  // Group chronologically by user-local date
  const groupedJournal = useMemo(() => {
    const now = new Date();
    const groups: { label: string; items: HobbySession[] }[] = [];
    const indexByLabel: Record<string, number> = {};

    for (const s of sessions) {
      const label = getLocalDateGroupLabel(s.started_at, now);
      if (indexByLabel[label] === undefined) {
        indexByLabel[label] = groups.length;
        groups.push({ label, items: [s] });
      } else {
        groups[indexByLabel[label]].items.push(s);
      }
    }
    return groups;
  }, [sessions]);

  const renderRelevantPerformanceMetric = (item: HobbySession): string => {
    const isCycling =
      item.template_id === 'cycling' ||
      (item.hobby_name || '').toLowerCase().includes('cycl');

    if (item.distance_meters > 0) {
      if (isCycling && item.avg_speed_kmh && item.avg_speed_kmh > 0) {
        return `${item.avg_speed_kmh.toFixed(1)} km/h`;
      }
      if (item.avg_pace_seconds_per_km && item.avg_pace_seconds_per_km > 0) {
        return `${formatPace(item.avg_pace_seconds_per_km)} /km`;
      }
    }

    if (item.structured_data?.sets && item.structured_data.sets.length > 0) {
      return `${item.structured_data.sets.length} sets`;
    }
    if (item.structured_data?.match) {
      return `${item.structured_data.match.scoreUs ?? 0}–${item.structured_data.match.scoreThem ?? 0}`;
    }
    return item.category.charAt(0).toUpperCase() + item.category.slice(1);
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={handleBack}
          style={styles.backBtn}
          accessibilityLabel="Back"
        >
          <Ionicons name="arrow-back" size={20} color="#F9FAFB" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Tracking History</Text>
        {onStartNewSession ? (
          <TouchableOpacity style={styles.newBtn} onPress={onStartNewSession}>
            <Ionicons name="add" size={16} color="#050505" />
            <Text style={styles.newBtnText}>Track</Text>
          </TouchableOpacity>
        ) : (
          <View style={{ width: 36 }} />
        )}
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => {
              setIsRefreshing(true);
              loadSessions(true);
            }}
            tintColor="#FFFFFF"
          />
        }
      >
        {/* Compact Performance Overview */}
        <View style={styles.overviewCard}>
          <View style={styles.overviewTopRow}>
            <View>
              <Text style={styles.overviewKicker}>PERFORMANCE OVERVIEW</Text>
              <Text style={styles.overviewPeriodTitle}>{overview.label}</Text>
            </View>

            <View style={styles.periodToggle}>
              {(['week', 'month'] as const).map((p) => {
                const active = period === p;
                return (
                  <TouchableOpacity
                    key={p}
                    style={[styles.periodPill, active && styles.periodPillActive]}
                    onPress={() => setPeriod(p)}
                  >
                    <Text style={[styles.periodPillText, active && styles.periodPillTextActive]}>
                      {p === 'week' ? 'Week' : 'Month'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={styles.overviewStatsRow}>
            <View style={styles.overviewStatCol}>
              <Text style={styles.overviewStatValue}>
                {(overview.totalDistanceMeters / 1000).toFixed(1)}
                <Text style={styles.overviewStatUnit}> km</Text>
              </Text>
              <Text style={styles.overviewStatLabel}>Distance</Text>
            </View>

            <View style={styles.overviewDivider} />

            <View style={styles.overviewStatCol}>
              <Text style={styles.overviewStatValue}>
                {formatTotalActiveTime(overview.totalActiveSeconds)}
              </Text>
              <Text style={styles.overviewStatLabel}>Active Time</Text>
            </View>

            <View style={styles.overviewDivider} />

            <View style={styles.overviewStatCol}>
              <Text style={styles.overviewStatValue}>{overview.sessionCount}</Text>
              <Text style={styles.overviewStatLabel}>
                {overview.sessionCount === 1 ? 'Activity' : 'Activities'}
              </Text>
            </View>
          </View>
        </View>

        {/* Chronological Activity Journal */}
        <Text style={styles.journalHeading}>Activity Journal</Text>

        {isLoading && sessions.length === 0 ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="small" color="#FFFFFF" />
          </View>
        ) : groupedJournal.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIcon}>
              <Ionicons name="compass-outline" size={24} color="#9CA3AF" />
            </View>
            <Text style={styles.emptyTitle}>No tracked activities yet</Text>
            <Text style={styles.emptyDesc}>
              Completed GPS routes and practice sessions will appear in chronological order here.
            </Text>
            {onStartNewSession && (
              <TouchableOpacity style={styles.emptyCta} onPress={onStartNewSession}>
                <Text style={styles.emptyCtaText}>Start Tracking</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          <View style={styles.journalGroups}>
            {groupedJournal.map((group) => (
              <View key={group.label} style={styles.groupBlock}>
                <Text style={styles.groupLabel}>{group.label}</Text>

                {group.items.map((item) => {
                  const template = getTemplateForHobby(item.hobby_name);
                  const startTimeStr = new Date(item.started_at).toLocaleTimeString('en-US', {
                    hour: 'numeric',
                    minute: '2-digit',
                  });
                  const hasRoute =
                    (item.route_summary?.coordinates?.length ||
                      item.route_summary?.points?.length ||
                      0) >= 2;
                  const perfMetric = renderRelevantPerformanceMetric(item);

                  return (
                    <TouchableOpacity
                      key={item.id}
                      style={styles.journalRow}
                      onPress={() => setSelectedSession(item)}
                      activeOpacity={0.82}
                    >
                      <View style={styles.rowIconWrap}>
                        <Ionicons name={template.icon as any} size={18} color="#F9FAFB" />
                      </View>

                      <View style={styles.rowBody}>
                        <View style={styles.rowTop}>
                          <Text style={styles.rowTitle} numberOfLines={1}>
                            {item.title || item.hobby_name}
                          </Text>
                          {hasRoute && (
                            <Ionicons name="git-commit-outline" size={14} color="#9CA3AF" />
                          )}
                        </View>
                        <Text style={styles.rowMeta} numberOfLines={1}>
                          {[
                            item.hobby_name,
                            startTimeStr,
                            item.distance_meters > 0
                              ? `${(item.distance_meters / 1000).toFixed(2)} km`
                              : null,
                            formatDuration(item.duration_seconds),
                            perfMetric,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </Text>
                      </View>

                      <Ionicons name="chevron-forward" size={16} color="#71717A" />
                    </TouchableOpacity>
                  );
                })}
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      <UniversalSessionDetailModal
        visible={Boolean(selectedSession)}
        session={selectedSession}
        onClose={() => setSelectedSession(null)}
        onDeleted={(id) => {
          setSessions((prev) => prev.filter((s) => s.id !== id));
          setSelectedSession(null);
        }}
        onShareActivity={(sess) => {
          setSelectedSession(null);
          if (onShareActivity) {
            onShareActivity(sess);
          } else {
            setSessionToShare(sess);
            setIsShareComposerOpen(true);
          }
        }}
      />

      {user?.id && (
        <ActivityShareComposerModal
          visible={isShareComposerOpen}
          session={sessionToShare}
          userId={user.id}
          onClose={() => {
            setIsShareComposerOpen(false);
            setSessionToShare(null);
          }}
          onPublished={() => {
            setIsShareComposerOpen(false);
            setSessionToShare(null);
            loadSessions(true);
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050505',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#0C111A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 17,
    color: '#F9FAFB',
  },
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
  },
  newBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 12.5,
    color: '#050505',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
    gap: 18,
  },
  overviewCard: {
    backgroundColor: '#0C111A',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 16,
    gap: 16,
  },
  overviewTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  overviewKicker: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    letterSpacing: 1.5,
    color: '#71717A',
  },
  overviewPeriodTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: '#F9FAFB',
    marginTop: 2,
  },
  periodToggle: {
    flexDirection: 'row',
    backgroundColor: '#050505',
    borderRadius: 9,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    padding: 2,
  },
  periodPill: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 7,
  },
  periodPillActive: {
    backgroundColor: '#FFFFFF',
  },
  periodPillText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
    color: '#9CA3AF',
  },
  periodPillTextActive: {
    color: '#050505',
  },
  overviewStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  overviewStatCol: {
    flex: 1,
    gap: 3,
  },
  overviewDivider: {
    width: 1,
    height: 30,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    marginHorizontal: 10,
  },
  overviewStatValue: {
    fontFamily: FontFamily.extraBold,
    fontSize: 20,
    color: '#FFFFFF',
  },
  overviewStatUnit: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    color: '#9CA3AF',
  },
  overviewStatLabel: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#71717A',
  },
  journalHeading: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    color: '#F9FAFB',
  },
  loadingWrap: {
    paddingVertical: 32,
    alignItems: 'center',
  },
  emptyCard: {
    backgroundColor: '#0C111A',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 24,
    alignItems: 'center',
    gap: 8,
  },
  emptyIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: '#F9FAFB',
  },
  emptyDesc: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    lineHeight: 19,
    color: '#9CA3AF',
    textAlign: 'center',
    marginBottom: 6,
  },
  emptyCta: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
  },
  emptyCtaText: {
    fontFamily: FontFamily.bold,
    fontSize: 13.5,
    color: '#050505',
  },
  journalGroups: {
    gap: 18,
  },
  groupBlock: {
    gap: 4,
  },
  groupLabel: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    letterSpacing: 0.6,
    color: '#71717A',
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  journalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
    gap: 12,
  },
  rowIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowBody: {
    flex: 1,
    gap: 2,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rowTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14.5,
    color: '#F9FAFB',
    flexShrink: 1,
  },
  rowMeta: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    color: '#9CA3AF',
  },
});

export default HobbyHistoryScreen;

// src/screens/tracker/UniversalSessionDetailModal.tsx
// FORAY — Historical Activity Detail
// Displays saved session route on MapLibre (no fabricated routes/stats),
// verified performance metrics, route replay, share, and delete actions.

import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Share,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FontFamily } from '../../theme';
import type { HobbySession } from '../../types/hobby-session';
import { hobbySessionService } from '../../services/tracker/hobby-session.service';
import { formatDuration, formatPace } from '../../services/tracker/gps-math';
import { TrackRouteMapView } from '../../components/maps/TrackRouteMapView';
import { AppDialog } from '../../components/ui';
import { RouteReplayModal } from './RouteReplayModal';
import { getActivityLogger } from '../../services/tracker/loggers';

interface UniversalSessionDetailModalProps {
  visible: boolean;
  session: HobbySession | null;
  onClose: () => void;
  onDeleted?: (sessionId: string) => void;
  onShareActivity?: (session: HobbySession) => void;
}

export function UniversalSessionDetailModal({
  visible,
  session,
  onClose,
  onDeleted,
  onShareActivity,
}: UniversalSessionDetailModalProps) {
  const insets = useSafeAreaInsets();
  const [showReplay, setShowReplay] = useState(false);

  if (!visible || !session) return null;

  const isCycling =
    session.template_id === 'cycling' ||
    (session.hobby_name || '').toLowerCase().includes('cycl');

  const routeCoordinates: [number, number][] =
    session.route_summary?.coordinates || session.route_summary?.points || [];
  const hasRealRoute = routeCoordinates.length >= 2;

  const durationStr = formatDuration(session.duration_seconds);
  const distanceKmStr = ((session.distance_meters || 0) / 1000).toFixed(2);
  const startDate = new Date(session.started_at);
  const endDate = new Date(session.ended_at);
  const formattedDateTime = `${startDate.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })} · ${startDate.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  })} – ${endDate.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  })}`;

  const bestPaceSec = session.route_summary?.bestPaceSecondsPerKm ?? null;
  const maxSpeedKmh = session.route_summary?.maxSpeedKmh ?? null;
  const elevationReliable =
    session.route_summary?.elevationReliable ??
    Boolean(session.metrics_payload?.['elevation_reliable']);

  const activityLogger = getActivityLogger(session.hobby_name || session.template_id);
  const summaryDisplay = activityLogger.formatSummary(session);

  const handleShareSystem = async () => {
    try {
      await Share.share({
        message: `${session.title || session.hobby_name} on FORAY (${durationStr}${
          session.distance_meters > 0 ? `, ${distanceKmStr} km` : ''
        })`,
      });
    } catch {}
  };

  const handleDelete = () => {
    AppDialog.confirm({
      title: 'Delete Activity?',
      message: 'Permanently delete this tracked session? This cannot be undone.',
      confirmText: 'Delete',
      cancelText: 'Cancel',
      isDestructive: true,
      onConfirm: async () => {
        const deleted = await hobbySessionService.deleteSession(session.id);
        if (deleted) {
          onDeleted?.(session.id);
          onClose();
        } else {
          AppDialog.error('Error', 'Could not delete session.');
        }
      },
    });
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity style={styles.iconBtn} onPress={onClose} accessibilityLabel="Back">
            <Ionicons name="arrow-back" size={20} color="#F9FAFB" />
          </TouchableOpacity>
          <View style={styles.headerTitleCol}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {session.title || session.hobby_name}
            </Text>
            <Text style={styles.headerSub} numberOfLines={1}>
              {session.hobby_name}
            </Text>
          </View>
          <View style={styles.headerActions}>
            <TouchableOpacity style={styles.iconBtn} onPress={handleShareSystem}>
              <Ionicons name="share-outline" size={18} color="#F9FAFB" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.iconBtn} onPress={handleDelete}>
              <Ionicons name="trash-outline" size={18} color="#9CA3AF" />
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.dateLine}>{formattedDateTime}</Text>

          {/* Saved Route Map */}
          {hasRealRoute && (
            <View style={styles.mapCard}>
              <TrackRouteMapView
                coordinates={routeCoordinates}
                interactive={true}
                isLive={false}
                showControls={true}
                showLayerButton={false}
                routeColor="#FFFFFF"
                style={{ flex: 1 }}
              />
              <TouchableOpacity
                style={styles.replayPill}
                onPress={() => setShowReplay(true)}
                activeOpacity={0.85}
              >
                <Ionicons name="play" size={13} color="#050505" />
                <Text style={styles.replayText}>Replay Route</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Recorded Metrics */}
          <View style={styles.statsCard}>
            <View style={styles.primaryRow}>
              <View style={styles.statBlock}>
                <Text style={styles.statLabel}>DURATION</Text>
                <Text style={styles.statLarge}>{durationStr}</Text>
              </View>

              {(session.distance_meters || 0) > 0 && (
                <>
                  <View style={styles.vDivider} />
                  <View style={styles.statBlock}>
                    <Text style={styles.statLabel}>DISTANCE</Text>
                    <Text style={styles.statLarge}>{distanceKmStr} km</Text>
                  </View>
                </>
              )}
            </View>

            {(session.distance_meters || 0) > 0 && (
              <View style={styles.secondaryRow}>
                {isCycling ? (
                  <>
                    {session.avg_speed_kmh ? (
                      <View style={styles.secCell}>
                        <Text style={styles.secLabel}>AVG SPEED</Text>
                        <Text style={styles.secVal}>{session.avg_speed_kmh.toFixed(1)} km/h</Text>
                      </View>
                    ) : null}
                    {maxSpeedKmh ? (
                      <View style={styles.secCell}>
                        <Text style={styles.secLabel}>BEST SPEED</Text>
                        <Text style={styles.secVal}>{maxSpeedKmh.toFixed(1)} km/h</Text>
                      </View>
                    ) : null}
                  </>
                ) : (
                  <>
                    {session.avg_pace_seconds_per_km ? (
                      <View style={styles.secCell}>
                        <Text style={styles.secLabel}>AVG PACE</Text>
                        <Text style={styles.secVal}>
                          {formatPace(session.avg_pace_seconds_per_km)} /km
                        </Text>
                      </View>
                    ) : null}
                    {bestPaceSec ? (
                      <View style={styles.secCell}>
                        <Text style={styles.secLabel}>BEST PACE</Text>
                        <Text style={styles.secVal}>{formatPace(bestPaceSec)} /km</Text>
                      </View>
                    ) : null}
                  </>
                )}

                {elevationReliable && (session.elevation_gain_meters || 0) > 0 && (
                  <View style={styles.secCell}>
                    <Text style={styles.secLabel}>ELEVATION GAIN</Text>
                    <Text style={styles.secVal}>
                      {Math.round(session.elevation_gain_meters || 0)} m
                    </Text>
                  </View>
                )}
              </View>
            )}

            {summaryDisplay.secondaryMetric ? (
              <View style={styles.extraBlock}>
                <Text style={styles.secLabel}>
                  {(summaryDisplay.secondaryLabel || 'SESSION SUMMARY').toUpperCase()}
                </Text>
                <Text style={styles.secVal}>{summaryDisplay.secondaryMetric}</Text>
              </View>
            ) : null}
          </View>

          {session.notes ? (
            <View style={styles.notesCard}>
              <Text style={styles.secLabel}>NOTES</Text>
              <Text style={styles.notesText}>{session.notes}</Text>
            </View>
          ) : null}

          {onShareActivity && (
            <TouchableOpacity
              style={styles.shareFeedBtn}
              onPress={() => onShareActivity(session)}
              activeOpacity={0.85}
            >
              <Ionicons name="paper-plane-outline" size={16} color="#050505" />
              <Text style={styles.shareFeedText}>Share to Feed</Text>
            </TouchableOpacity>
          )}
        </ScrollView>

        <RouteReplayModal
          visible={showReplay}
          session={session}
          onClose={() => setShowReplay(false)}
        />
      </View>
    </Modal>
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
    gap: 10,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#0C111A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleCol: {
    flex: 1,
  },
  headerTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    color: '#F9FAFB',
  },
  headerSub: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#71717A',
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
    gap: 14,
  },
  dateLine: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#9CA3AF',
  },
  mapCard: {
    height: 240,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    backgroundColor: '#0C111A',
    position: 'relative',
  },
  replayPill: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  replayText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    color: '#050505',
  },
  statsCard: {
    backgroundColor: '#0C111A',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 16,
    gap: 14,
  },
  primaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statBlock: {
    flex: 1,
    gap: 3,
  },
  vDivider: {
    width: 1,
    height: 36,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    marginHorizontal: 14,
  },
  statLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: 10.5,
    letterSpacing: 1,
    color: '#71717A',
  },
  statLarge: {
    fontFamily: FontFamily.extraBold,
    fontSize: 26,
    color: '#FFFFFF',
  },
  secondaryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
  },
  secCell: {
    minWidth: '42%',
    gap: 2,
  },
  secLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: 10,
    letterSpacing: 0.9,
    color: '#71717A',
  },
  secVal: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: '#E5E7EB',
  },
  extraBlock: {
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
    gap: 4,
  },
  notesCard: {
    backgroundColor: '#0C111A',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 16,
    gap: 6,
  },
  notesText: {
    fontFamily: FontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
    color: '#D1D5DB',
  },
  shareFeedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingVertical: 14,
  },
  shareFeedText: {
    fontFamily: FontFamily.bold,
    fontSize: 14.5,
    color: '#050505',
  },
});

export default UniversalSessionDetailModal;

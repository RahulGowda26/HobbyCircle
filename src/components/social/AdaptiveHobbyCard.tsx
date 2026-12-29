// src/components/social/AdaptiveHobbyCard.tsx
// HobbyCircle Social System — Universal Adaptive Hobby Card
// Renders dynamic, polished monochrome activity cards across all 5 tracking modes:
// 1. GPS Activities (Route preview, distance, duration, pace/speed, elevation, calories)
// 2. Sports & Match Results (Scoreboard, outcome badge, opponent, sets, duration)
// 3. Structured Metrics / Gym (Total volume, completed sets, exercise breakdown)
// 4. Timed Practice (Duration highlight, focus areas, notes)
// 5. Creative Projects (Project title, milestone badge, media showcase, duration)
// 6. Custom / Learning Hobbies (Topic, progress measurements, genuine metrics)
// Follows strict HobbyCircle Monochrome UI (#111111 card, #222222 border, #FFFFFF text, #8E8E93 secondary)

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Dimensions,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, FontSize, Radii, Spacing } from '../../theme';
import { TrackRouteMapView } from '../maps/TrackRouteMapView';
import { formatPace, formatSpeedKmh, formatDuration } from '../../services/tracker/gps-math';
import { getTemplateForHobby } from '../../services/tracker/hobby-templates';
import type { HobbySession, TrackingMode } from '../../types/hobby-session';
import type { TrackedActivityType } from '../../types/tracker';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export interface AdaptiveHobbyCardProps {
  session: Partial<HobbySession> & {
    id: string;
    title: string;
    hobby_name?: string;
    tracking_mode?: TrackingMode | string;
    category?: string;
    duration_seconds?: number;
    distance_meters?: number;
    calories?: number;
    avg_pace_seconds_per_km?: number | null;
    avg_speed_kmh?: number | null;
    elevation_gain_meters?: number;
    metrics_payload?: Record<string, any>;
    structured_data?: any;
    route_summary?: any;
    media_urls?: string[];
    location_name?: string | null;
  };
  showRouteMap?: boolean;
  showMetrics?: boolean;
  mediaUrls?: string[];
  aspectRatio?: number;
  onPress?: () => void;
  onPressReplay?: (session: any) => void;
  style?: StyleProp<ViewStyle>;
}

export function AdaptiveHobbyCard({
  session,
  showRouteMap = true,
  showMetrics = true,
  mediaUrls,
  aspectRatio = 1,
  onPress,
  onPressReplay,
  style,
}: AdaptiveHobbyCardProps) {
  const hobbyName = session.hobby_name || 'Activity';
  const template = getTemplateForHobby(hobbyName);
  const trackingMode = (session.tracking_mode || template.recommendedMode) as TrackingMode;

  const routeCoords: [number, number][] =
    session.route_summary?.coordinates || [];

  const displayMedia = mediaUrls || session.media_urls || [];
  const primaryMedia = displayMedia.length > 0 ? displayMedia[0] : null;

  // Bounded aspect ratio: between 0.75 (4:5 or 3:4 portrait) and 1.8 (16:9 landscape)
  const safeAspectRatio = Math.min(Math.max(aspectRatio || 1, 0.75), 1.8);

  const getHobbyIcon = (): { name: any; color: string } => {
    switch (trackingMode) {
      case 'gps':
        if (hobbyName.toLowerCase().includes('cycle') || hobbyName.toLowerCase().includes('bike')) {
          return { name: 'bicycle-outline', color: '#00E676' };
        }
        if (hobbyName.toLowerCase().includes('walk')) {
          return { name: 'footsteps-outline', color: '#00E676' };
        }
        if (hobbyName.toLowerCase().includes('hike')) {
          return { name: 'compass-outline', color: '#00E676' };
        }
        return { name: 'walk-outline', color: '#00E676' };
      case 'match_result':
        return { name: 'trophy-outline', color: '#FFD700' };
      case 'structured_metrics':
        return { name: 'barbell-outline', color: '#FF5252' };
      case 'timer':
        return { name: 'timer-outline', color: '#38BDF8' };
      case 'project_progress':
        return { name: 'color-palette-outline', color: '#A78BFA' };
      default:
        return { name: (template.icon as any) || 'pulse-outline', color: '#00E676' };
    }
  };

  const iconInfo = getHobbyIcon();

  // Render internal contents based on mode
  const renderCardContent = () => {
    switch (trackingMode) {
      case 'gps':
        return renderGpsActivity();
      case 'match_result':
        return renderMatchResult();
      case 'structured_metrics':
        return renderStructuredMetrics();
      case 'project_progress':
        return renderProjectProgress();
      case 'timer':
      default:
        return renderTimedPractice();
    }
  };

  // ─────────────────────────────────────────────────────────────────────────────
  // 1. GPS Activities (Running, Cycling, Hiking, Walking)
  // ─────────────────────────────────────────────────────────────────────────────
  const renderGpsActivity = () => {
    const hasRoute = routeCoords.length > 1;
    const isCycling =
      hobbyName.toLowerCase().includes('cycle') || hobbyName.toLowerCase().includes('bike');
    const distanceKm = session.distance_meters ? (session.distance_meters / 1000).toFixed(2) : null;
    const duration = session.duration_seconds ? formatDuration(session.duration_seconds) : null;
    const paceOrSpeed = isCycling
      ? session.avg_speed_kmh
        ? formatSpeedKmh(session.avg_speed_kmh)
        : null
      : session.avg_pace_seconds_per_km
      ? `${formatPace(session.avg_pace_seconds_per_km)}`
      : null;

    return (
      <View style={styles.modeContainer}>
        {/* Optional Route Map Preview with Play Replay Button */}
        {showRouteMap && hasRoute && (
          <View style={styles.mapContainer}>
            <TrackRouteMapView
              coordinates={routeCoords}
              interactive={false}
              showControls={false}
              activityType={
                (isCycling ? 'cycle' : 'run') as TrackedActivityType
              }
              style={styles.mapView}
            />

            <TouchableOpacity
              style={styles.replayPillBtn}
              onPress={() => (onPressReplay ? onPressReplay(session) : onPress?.())}
              activeOpacity={0.85}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="play" size={11} color="#08090C" />
              <Text style={styles.replayPillText}>Play Replay</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Attached Photo if provided */}
        {primaryMedia && !primaryMedia.startsWith('activity://') && (
          <View style={[styles.mediaWrapper, { aspectRatio: safeAspectRatio }]}>
            <Image
              source={{ uri: primaryMedia }}
              style={styles.mediaImage}
              resizeMode="cover"
            />
          </View>
        )}

        {/* Metrics Strip */}
        {showMetrics && (
          <View style={styles.metricsStrip}>
            {distanceKm != null && (
              <View style={styles.metricItem}>
                <Text style={styles.metricVal}>{distanceKm}</Text>
                <Text style={styles.metricLabel}>km</Text>
              </View>
            )}

            {duration != null && (
              <>
                {distanceKm != null && <View style={styles.metricDivider} />}
                <View style={styles.metricItem}>
                  <Text style={styles.metricVal}>{duration}</Text>
                  <Text style={styles.metricLabel}>Time</Text>
                </View>
              </>
            )}

            {paceOrSpeed != null && (
              <>
                <View style={styles.metricDivider} />
                <View style={styles.metricItem}>
                  <Text style={styles.metricVal}>{paceOrSpeed}</Text>
                  <Text style={styles.metricLabel}>{isCycling ? 'km/h' : '/km'}</Text>
                </View>
              </>
            )}

            {session.elevation_gain_meters != null && session.elevation_gain_meters > 0 && (
              <>
                <View style={styles.metricDivider} />
                <View style={styles.metricItem}>
                  <Text style={styles.metricVal}>{Math.round(session.elevation_gain_meters)}</Text>
                  <Text style={styles.metricLabel}>m gain</Text>
                </View>
              </>
            )}

            {session.calories != null && session.calories > 0 && (
              <>
                <View style={styles.metricDivider} />
                <View style={styles.metricItem}>
                  <Text style={styles.metricVal}>{session.calories}</Text>
                  <Text style={styles.metricLabel}>kcal</Text>
                </View>
              </>
            )}
          </View>
        )}
      </View>
    );
  };

  // ─────────────────────────────────────────────────────────────────────────────
  // 2. Sports & Match Results (Badminton, Football, Tennis, Chess)
  // ─────────────────────────────────────────────────────────────────────────────
  const renderMatchResult = () => {
    const match = session.structured_data?.match;
    const scoreUs = match?.scoreUs != null ? match.scoreUs : session.metrics_payload?.['score_us'];
    const scoreThem =
      match?.scoreThem != null ? match.scoreThem : session.metrics_payload?.['score_them'];
    const opponent = match?.opponentName || session.metrics_payload?.['opponent_name'];
    const outcome = match?.outcome || session.metrics_payload?.['outcome'] || 'friendly';
    const matchType = match?.matchType || session.metrics_payload?.['match_type'];
    const duration = session.duration_seconds ? formatDuration(session.duration_seconds) : null;

    const outcomeColor =
      outcome === 'win'
        ? '#00E676'
        : outcome === 'loss'
        ? '#FF5252'
        : outcome === 'draw'
        ? '#F59E0B'
        : '#8E8E93';

    const outcomeLabel =
      outcome === 'win'
        ? 'VICTORY'
        : outcome === 'loss'
        ? 'DEFEAT'
        : outcome === 'draw'
        ? 'DRAW'
        : 'MATCH';

    return (
      <View style={styles.modeContainer}>
        {/* Scoreboard Card */}
        <View style={styles.scoreboardBox}>
          <View style={styles.scoreRow}>
            <View style={styles.playerColumn}>
              <Text style={styles.playerTitle}>You</Text>
              <Text style={styles.scoreDigit}>{scoreUs != null ? String(scoreUs) : '-'}</Text>
            </View>

            <View style={styles.scoreVersus}>
              <View style={[styles.outcomeBadge, { borderColor: outcomeColor }]}>
                <Text style={[styles.outcomeText, { color: outcomeColor }]}>
                  {outcomeLabel}
                </Text>
              </View>
              <Text style={styles.vsText}>VS</Text>
            </View>

            <View style={styles.playerColumn}>
              <Text style={styles.playerTitle} numberOfLines={1}>
                {opponent ? String(opponent) : 'Opponent'}
              </Text>
              <Text style={styles.scoreDigit}>{scoreThem != null ? String(scoreThem) : '-'}</Text>
            </View>
          </View>

          {/* Sub Match Details */}
          <View style={styles.matchMetaRow}>
            {matchType && (
              <View style={styles.tagChip}>
                <Text style={styles.tagChipText}>{String(matchType)}</Text>
              </View>
            )}
            {duration && (
              <View style={styles.tagChip}>
                <Ionicons name="time-outline" size={12} color="#8E8E93" style={{ marginRight: 4 }} />
                <Text style={styles.tagChipText}>{duration}</Text>
              </View>
            )}
            {session.location_name && (
              <View style={styles.tagChip}>
                <Ionicons name="location-outline" size={12} color="#8E8E93" style={{ marginRight: 4 }} />
                <Text style={styles.tagChipText} numberOfLines={1}>
                  {session.location_name}
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Attached Photo */}
        {primaryMedia && !primaryMedia.startsWith('activity://') && (
          <View style={[styles.mediaWrapper, { aspectRatio: safeAspectRatio, marginTop: 12 }]}>
            <Image
              source={{ uri: primaryMedia }}
              style={styles.mediaImage}
              resizeMode="cover"
            />
          </View>
        )}
      </View>
    );
  };

  // ─────────────────────────────────────────────────────────────────────────────
  // 3. Structured Metrics & Gym (Weights, Laps, Sets)
  // ─────────────────────────────────────────────────────────────────────────────
  const renderStructuredMetrics = () => {
    const sets = session.structured_data?.sets || [];
    const totalVolume =
      session.metrics_payload?.['total_volume_kg'] ||
      sets.reduce(
        (sum: number, s: any) => sum + (Number(s.weightKg) || 0) * (Number(s.reps) || 0),
        0
      );
    const completedSetsCount =
      session.metrics_payload?.['total_sets'] || sets.length;
    const duration = session.duration_seconds ? formatDuration(session.duration_seconds) : null;
    const focusArea = session.metrics_payload?.['muscle_group'] || 'Workout';

    return (
      <View style={styles.modeContainer}>
        {/* Attached Photo */}
        {primaryMedia && !primaryMedia.startsWith('activity://') && (
          <View style={[styles.mediaWrapper, { aspectRatio: safeAspectRatio, marginBottom: 12 }]}>
            <Image
              source={{ uri: primaryMedia }}
              style={styles.mediaImage}
              resizeMode="cover"
            />
          </View>
        )}

        {/* Structured Gym Metrics Strip */}
        {showMetrics && (
          <View style={styles.metricsStrip}>
            {completedSetsCount > 0 && (
              <View style={styles.metricItem}>
                <Text style={styles.metricVal}>{completedSetsCount}</Text>
                <Text style={styles.metricLabel}>Sets</Text>
              </View>
            )}

            {totalVolume > 0 && (
              <>
                <View style={styles.metricDivider} />
                <View style={styles.metricItem}>
                  <Text style={styles.metricVal}>{Number(totalVolume).toLocaleString()}</Text>
                  <Text style={styles.metricLabel}>kg volume</Text>
                </View>
              </>
            )}

            {duration != null && (
              <>
                <View style={styles.metricDivider} />
                <View style={styles.metricItem}>
                  <Text style={styles.metricVal}>{duration}</Text>
                  <Text style={styles.metricLabel}>Duration</Text>
                </View>
              </>
            )}

            {session.calories != null && session.calories > 0 && (
              <>
                <View style={styles.metricDivider} />
                <View style={styles.metricItem}>
                  <Text style={styles.metricVal}>{session.calories}</Text>
                  <Text style={styles.metricLabel}>kcal</Text>
                </View>
              </>
            )}
          </View>
        )}

        {/* Exercises Preview if recorded */}
        {sets.length > 0 && (
          <View style={styles.exercisesBox}>
            <Text style={styles.boxTitle}>COMPLETED SETS ({sets.length})</Text>
            <View style={styles.exerciseChipsRow}>
              {sets.slice(0, 4).map((set: any, idx: number) => (
                <View key={set.id || idx} style={styles.exerciseChip}>
                  <Text style={styles.exerciseChipName} numberOfLines={1}>
                    {set.exercise || `Set ${idx + 1}`}
                  </Text>
                  <Text style={styles.exerciseChipDetails}>
                    {set.weightKg ? `${set.weightKg}kg` : ''}
                    {set.weightKg && set.reps ? ' × ' : ''}
                    {set.reps ? `${set.reps} reps` : ''}
                  </Text>
                </View>
              ))}
              {sets.length > 4 && (
                <View style={styles.moreSetsChip}>
                  <Text style={styles.moreSetsText}>+{sets.length - 4} more</Text>
                </View>
              )}
            </View>
          </View>
        )}
      </View>
    );
  };

  // ─────────────────────────────────────────────────────────────────────────────
  // 4. Timed Practice / Focus (Music, Meditation, Coding, Study)
  // ─────────────────────────────────────────────────────────────────────────────
  const renderTimedPractice = () => {
    const duration = session.duration_seconds ? formatDuration(session.duration_seconds) : null;
    const focusAreas = session.structured_data?.focusAreas || [];
    const pieces = session.structured_data?.pieces || [];
    const pagesRead = session.metrics_payload?.['pages_read'];
    const bookTitle = session.metrics_payload?.['book_title'];

    return (
      <View style={styles.modeContainer}>
        {/* Attached Photo */}
        {primaryMedia && !primaryMedia.startsWith('activity://') && (
          <View style={[styles.mediaWrapper, { aspectRatio: safeAspectRatio, marginBottom: 12 }]}>
            <Image
              source={{ uri: primaryMedia }}
              style={styles.mediaImage}
              resizeMode="cover"
            />
          </View>
        )}

        {/* Highlighted Duration & Measurements */}
        {showMetrics && (
          <View style={styles.timedHeroBox}>
            <View style={styles.timedRow}>
              {duration != null && (
                <View style={styles.timedBlock}>
                  <Ionicons name="time" size={16} color="#00E676" style={{ marginRight: 6 }} />
                  <Text style={styles.timedValue}>{duration}</Text>
                  <Text style={styles.timedUnit}>Total Practice</Text>
                </View>
              )}

              {pagesRead != null && (
                <View style={styles.timedBlock}>
                  <Ionicons name="book" size={16} color="#38BDF8" style={{ marginRight: 6 }} />
                  <Text style={styles.timedValue}>{pagesRead}</Text>
                  <Text style={styles.timedUnit}>Pages Read</Text>
                </View>
              )}

              {session.calories != null && session.calories > 0 && (
                <View style={styles.timedBlock}>
                  <Ionicons name="flame" size={16} color="#FB923C" style={{ marginRight: 6 }} />
                  <Text style={styles.timedValue}>{session.calories}</Text>
                  <Text style={styles.timedUnit}>kcal</Text>
                </View>
              )}
            </View>
          </View>
        )}

        {/* Focus Chips / Book Title */}
        {(bookTitle || focusAreas.length > 0 || pieces.length > 0) && (
          <View style={styles.chipsContainer}>
            {bookTitle && (
              <View style={styles.focusChip}>
                <Ionicons name="book-outline" size={13} color="#38BDF8" style={{ marginRight: 5 }} />
                <Text style={styles.focusChipText} numberOfLines={1}>
                  {String(bookTitle)}
                </Text>
              </View>
            )}

            {focusAreas.map((fa: string, idx: number) => (
              <View key={idx} style={styles.focusChip}>
                <Ionicons name="checkmark-circle-outline" size={13} color="#00E676" style={{ marginRight: 5 }} />
                <Text style={styles.focusChipText} numberOfLines={1}>
                  {fa}
                </Text>
              </View>
            ))}

            {pieces.map((p: string, idx: number) => (
              <View key={`piece_${idx}`} style={styles.focusChip}>
                <Ionicons name="musical-notes-outline" size={13} color="#A78BFA" style={{ marginRight: 5 }} />
                <Text style={styles.focusChipText} numberOfLines={1}>
                  {p}
                </Text>
              </View>
            ))}
          </View>
        )}
      </View>
    );
  };

  // ─────────────────────────────────────────────────────────────────────────────
  // 5. Creative Projects (Art, Pottery, Photography, Cooking, Coding)
  // ─────────────────────────────────────────────────────────────────────────────
  const renderProjectProgress = () => {
    const project = session.structured_data?.project;
    const milestone = project?.milestone || session.metrics_payload?.['milestone'];
    const medium = project?.medium || session.metrics_payload?.['medium'];
    const duration = session.duration_seconds ? formatDuration(session.duration_seconds) : null;

    return (
      <View style={styles.modeContainer}>
        {/* Attached Project Photo or Video Showcase */}
        {primaryMedia && !primaryMedia.startsWith('activity://') && (
          <View style={[styles.mediaWrapper, { aspectRatio: safeAspectRatio, marginBottom: 12 }]}>
            <Image
              source={{ uri: primaryMedia }}
              style={styles.mediaImage}
              resizeMode="cover"
            />
          </View>
        )}

        {/* Project Details Banner */}
        <View style={styles.projectBanner}>
          <View style={styles.projectMetaHeader}>
            <View style={styles.projectBadge}>
              <Ionicons name="sparkles" size={13} color="#A78BFA" style={{ marginRight: 4 }} />
              <Text style={styles.projectBadgeText}>Project Progress</Text>
            </View>
            {duration && (
              <Text style={styles.projectDurationText}>
                <Ionicons name="time-outline" size={12} color="#8E8E93" /> {duration}
              </Text>
            )}
          </View>

          {milestone && (
            <View style={styles.milestoneRow}>
              <Ionicons name="flag-outline" size={14} color="#00E676" style={{ marginRight: 6 }} />
              <Text style={styles.milestoneText} numberOfLines={2}>
                {String(milestone)}
              </Text>
            </View>
          )}

          {medium && (
            <Text style={styles.mediumText}>Medium: {String(medium)}</Text>
          )}
        </View>
      </View>
    );
  };

  const WrapperComponent = onPress ? TouchableOpacity : View;

  return (
    <WrapperComponent
      style={[styles.card, style]}
      activeOpacity={0.92}
      onPress={onPress}
    >
      {/* Activity Card Header */}
      <View style={styles.header}>
        <View style={[styles.iconWrap, { backgroundColor: 'rgba(255, 255, 255, 0.06)' }]}>
          <Ionicons name={iconInfo.name} size={18} color={iconInfo.color} />
        </View>
        <View style={styles.headerTitles}>
          <View style={styles.titleRow}>
            <Text style={styles.hobbyTag}>{hobbyName.toUpperCase()}</Text>
            {session.recording_type === 'manual' && (
              <View style={styles.manualPill}>
                <Text style={styles.manualPillText}>LOGGED</Text>
              </View>
            )}
          </View>
          <Text style={styles.sessionTitle} numberOfLines={1}>
            {session.title || `${hobbyName} Session`}
          </Text>
        </View>
      </View>

      {/* Mode Content */}
      {renderCardContent()}
    </WrapperComponent>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#12141C',
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: '#161922',
    overflow: 'hidden',
    padding: Spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.sm,
  },
  headerTitles: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  hobbyTag: {
    fontFamily: FontFamily.semiBold,
    fontSize: 10,
    color: '#8E8E93',
    letterSpacing: 0.8,
  },
  manualPill: {
    backgroundColor: '#1E2330',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
  },
  manualPillText: {
    fontFamily: FontFamily.medium,
    fontSize: 9,
    color: '#AAAAAA',
  },
  sessionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.md,
    color: '#FFFFFF',
  },
  modeContainer: {
    width: '100%',
  },

  // GPS Map and Media
  mapContainer: {
    height: 190,
    borderRadius: Radii.md,
    overflow: 'hidden',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#161922',
  },
  mapView: {
    flex: 1,
  },
  mediaWrapper: {
    width: '100%',
    minHeight: 180,
    maxHeight: 380,
    borderRadius: Radii.md,
    overflow: 'hidden',
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#161922',
  },
  mediaImage: {
    width: '100%',
    height: '100%',
  },

  // Metrics Strip
  metricsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: '#12141C',
    borderRadius: Radii.md,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#161922',
    marginTop: 4,
  },
  metricItem: {
    alignItems: 'center',
    flex: 1,
  },
  metricVal: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.lg,
    color: '#FFFFFF',
  },
  metricLabel: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#8E8E93',
    marginTop: 2,
  },
  metricDivider: {
    width: 1,
    height: 24,
    backgroundColor: '#1E2330',
  },

  // Match Result
  scoreboardBox: {
    backgroundColor: '#12141C',
    borderRadius: Radii.md,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: '#161922',
  },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  playerColumn: {
    flex: 1,
    alignItems: 'center',
  },
  playerTitle: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.sm,
    color: '#8E8E93',
    marginBottom: 4,
  },
  scoreDigit: {
    fontFamily: FontFamily.bold,
    fontSize: 28,
    color: '#FFFFFF',
  },
  scoreVersus: {
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  outcomeBadge: {
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginBottom: 4,
  },
  outcomeText: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    letterSpacing: 0.5,
  },
  vsText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    color: '#64748B',
  },
  matchMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#161922',
  },
  tagChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#161922',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  tagChipText: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#CCCCCC',
  },

  // Gym / Structured Sets
  exercisesBox: {
    marginTop: 12,
    backgroundColor: '#12141C',
    borderRadius: Radii.md,
    padding: Spacing.sm,
    borderWidth: 1,
    borderColor: '#161922',
  },
  boxTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 10,
    color: '#8E8E93',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  exerciseChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  exerciseChip: {
    backgroundColor: '#161922',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#1E2330',
  },
  exerciseChipName: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#FFFFFF',
  },
  exerciseChipDetails: {
    fontFamily: FontFamily.regular,
    fontSize: 10,
    color: '#00E676',
    marginTop: 1,
  },
  moreSetsChip: {
    backgroundColor: '#12141C',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 6,
    justifyContent: 'center',
  },
  moreSetsText: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#8E8E93',
  },

  // Timed Practice
  timedHeroBox: {
    backgroundColor: '#12141C',
    borderRadius: Radii.md,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: '#161922',
    marginBottom: 8,
  },
  timedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  timedBlock: {
    alignItems: 'center',
  },
  timedValue: {
    fontFamily: FontFamily.bold,
    fontSize: 20,
    color: '#FFFFFF',
    marginTop: 4,
  },
  timedUnit: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#8E8E93',
    marginTop: 2,
  },
  chipsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  focusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#161922',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#262626',
  },
  focusChipText: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#E0E0E0',
  },

  // Creative Project
  projectBanner: {
    backgroundColor: '#12141C',
    borderRadius: Radii.md,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: '#161922',
  },
  projectMetaHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  projectBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(167, 139, 250, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  projectBadgeText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#A78BFA',
  },
  projectDurationText: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#8E8E93',
  },
  milestoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  milestoneText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#FFFFFF',
    flex: 1,
  },
  mediumText: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#8E8E93',
    marginTop: 4,
  },
  replayPillBtn: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#00E676',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    shadowColor: '#08090C',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.5,
    shadowRadius: 4,
    elevation: 5,
  },
  replayPillText: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
    color: '#08090C',
    letterSpacing: 0.3,
  },
});

// src/screens/tracker/UniversalSessionReviewModal.tsx
// FORAY — Tracking Screen D: Finish & Activity Summary
// Displays verified post-session stats (omitting unverified/fabricated metrics),
// real MapLibre route preview, retryable Save Activity + confirmed Discard Activity.

import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Alert,
  Switch,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FontFamily } from '../../theme';
import type { HobbySession } from '../../types/hobby-session';
import type { ActivityVisibility } from '../../types/tracker';
import { hobbySessionService } from '../../services/tracker/hobby-session.service';
import { formatDuration, formatPace } from '../../services/tracker/gps-math';
import { routeReplayService } from '../../services/tracker/route-replay.service';
import { TrackRouteMapView } from '../../components/maps/TrackRouteMapView';
import { useAuth } from '../../hooks/useAuth';
import { AppDialog } from '../../components/ui';

interface UniversalSessionReviewModalProps {
  visible: boolean;
  session: HobbySession | null;
  onClose: () => void;
  onSaved: (savedSession: HobbySession) => void;
  onShareToFeed?: (savedSession: HobbySession) => void;
}

export function UniversalSessionReviewModal({
  visible,
  session,
  onClose,
  onSaved,
  onShareToFeed,
}: UniversalSessionReviewModalProps) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [visibility, setVisibility] = useState<ActivityVisibility>('private');
  const [redactPrivacyZones, setRedactPrivacyZones] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [queuedOfflineNotice, setQueuedOfflineNotice] = useState(false);

  useEffect(() => {
    if (session) {
      setTitle(session.title || `${session.hobby_name} Session`);
      setNotes(session.notes || '');
      setVisibility(session.visibility || 'private');
      setSaveError(null);
      setQueuedOfflineNotice(false);
    }
  }, [session?.id]);

  if (!visible || !session) return null;

  const isCycling =
    session.template_id === 'cycling' ||
    (session.hobby_name || '').toLowerCase().includes('cycl');

  const routeCoordinates: [number, number][] =
    session.route_summary?.coordinates || session.route_summary?.points || [];
  const hasRealRoute = routeCoordinates.length >= 2;

  const durationStr = formatDuration(session.duration_seconds);
  const distanceKmStr = ((session.distance_meters || 0) / 1000).toFixed(2);
  const avgPaceSec = session.avg_pace_seconds_per_km;
  const avgSpeedKmh = session.avg_speed_kmh;

  const bestPaceSec =
    session.route_summary?.bestPaceSecondsPerKm ??
    (session.metrics_payload?.['best_pace_seconds_per_km'] as number | undefined) ??
    null;
  const maxSpeedKmh =
    session.route_summary?.maxSpeedKmh ??
    (session.metrics_payload?.['max_speed_kmh'] as number | undefined) ??
    null;
  const elevationReliable =
    session.route_summary?.elevationReliable ??
    Boolean(session.metrics_payload?.['elevation_reliable']);

  const startDate = new Date(session.started_at);
  const endDate = new Date(session.ended_at);
  const dateTimeLabel = `${startDate.toLocaleDateString('en-US', {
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

  const handleSave = async (shareAfter = false) => {
    if (isSaving) return;
    setIsSaving(true);
    setSaveError(null);

    try {
      const updatedSession: HobbySession = {
        ...session,
        user_id: user?.id || session.user_id,
        title: title.trim() || session.title,
        notes: notes.trim() || null,
        visibility: shareAfter ? 'followers' : visibility,
        updated_at: new Date().toISOString(),
      };

      const res = await hobbySessionService.saveCanonicalSessionWithStatus(updatedSession);
      if (res.status === 'failed') {
        setSaveError(res.error || 'Could not save activity. Please try again.');
        return;
      }

      if (res.status === 'queued_offline') {
        setQueuedOfflineNotice(true);
        AppDialog.info(
          'Saved Locally',
          'You appear offline. Your session is saved on this device and queued to sync automatically.'
        );
      }

      onSaved(res.session);

      if (shareAfter && onShareToFeed) {
        const sharePayload: HobbySession = {
          ...res.session,
          route_summary:
            redactPrivacyZones && res.session.route_summary?.coordinates
              ? {
                  ...res.session.route_summary,
                  coordinates: routeReplayService.applyRoutePrivacyZones(
                    res.session.route_summary.coordinates,
                    200
                  ),
                }
              : res.session.route_summary,
        };
        onShareToFeed(sharePayload);
      }
    } catch (err: any) {
      setSaveError(err?.message || 'Save failed. Your session data has been preserved.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDiscard = () => {
    Alert.alert(
      'Discard Activity?',
      'Are you sure you want to permanently discard this completed session? Recorded route and statistics cannot be recovered.',
      [
        { text: 'Keep Editing', style: 'cancel' },
        {
          text: 'Discard Activity',
          style: 'destructive',
          onPress: async () => {
            await hobbySessionService.clearPendingUnsavedCompletedSession();
            onClose();
          },
        },
      ]
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={handleConfirmDiscard}
    >
      <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        {/* Header */}
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.kicker}>ACTIVITY SUMMARY</Text>
            <Text style={styles.headerTitle}>{session.hobby_name}</Text>
          </View>
          <TouchableOpacity
            onPress={handleConfirmDiscard}
            style={styles.discardIconBtn}
            disabled={isSaving}
            accessibilityLabel="Discard activity"
          >
            <Ionicons name="trash-outline" size={19} color="#9CA3AF" />
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.dateLabel}>{dateTimeLabel}</Text>

          {/* Real Recorded Route Map Preview */}
          {hasRealRoute && (
            <View style={styles.mapPreviewCard}>
              <TrackRouteMapView
                coordinates={routeCoordinates}
                interactive={false}
                isLive={false}
                showControls={false}
                showLayerButton={false}
                routeColor="#FFFFFF"
                style={{ flex: 1 }}
              />
            </View>
          )}

          {/* Primary Metrics */}
          <View style={styles.statsCard}>
            <View style={styles.primaryGrid}>
              <View style={styles.statCell}>
                <Text style={styles.statLabel}>DURATION</Text>
                <Text style={styles.statValueLarge}>{durationStr}</Text>
              </View>
              {(session.tracking_mode === 'gps' || session.distance_meters > 0) && (
                <>
                  <View style={styles.dividerV} />
                  <View style={styles.statCell}>
                    <Text style={styles.statLabel}>DISTANCE</Text>
                    <Text style={styles.statValueLarge}>{distanceKmStr} km</Text>
                  </View>
                </>
              )}
            </View>

            {/* Verified Secondary Stats (only displayed when reliably available) */}
            {(session.tracking_mode === 'gps' || session.distance_meters > 0) && (
              <View style={styles.secondaryGrid}>
                {isCycling ? (
                  <>
                    <View style={styles.secCell}>
                      <Text style={styles.secLabel}>AVG SPEED</Text>
                      <Text style={styles.secValue}>
                        {avgSpeedKmh != null && avgSpeedKmh > 0
                          ? `${avgSpeedKmh.toFixed(1)} km/h`
                          : 'Unavailable'}
                      </Text>
                    </View>
                    {maxSpeedKmh != null && (
                      <View style={styles.secCell}>
                        <Text style={styles.secLabel}>BEST SPEED</Text>
                        <Text style={styles.secValue}>{maxSpeedKmh.toFixed(1)} km/h</Text>
                      </View>
                    )}
                  </>
                ) : (
                  <>
                    <View style={styles.secCell}>
                      <Text style={styles.secLabel}>AVG PACE</Text>
                      <Text style={styles.secValue}>
                        {avgPaceSec != null && avgPaceSec > 0
                          ? `${formatPace(avgPaceSec)} /km`
                          : 'Unavailable'}
                      </Text>
                    </View>
                    {bestPaceSec != null && (
                      <View style={styles.secCell}>
                        <Text style={styles.secLabel}>BEST PACE</Text>
                        <Text style={styles.secValue}>{formatPace(bestPaceSec)} /km</Text>
                      </View>
                    )}
                  </>
                )}

                {elevationReliable && (session.elevation_gain_meters || 0) > 0 && (
                  <View style={styles.secCell}>
                    <Text style={styles.secLabel}>ELEV GAIN</Text>
                    <Text style={styles.secValue}>{Math.round(session.elevation_gain_meters || 0)} m</Text>
                  </View>
                )}
              </View>
            )}

            {/* Structured Mode Summary */}
            {session.structured_data?.sets && session.structured_data.sets.length > 0 && (
              <View style={styles.extraBlock}>
                <Text style={styles.secLabel}>COMPLETED SETS</Text>
                <Text style={styles.secValue}>
                  {session.structured_data.sets.length} sets ·{' '}
                  {session.metrics_payload?.['total_volume_kg'] || 0} kg total volume
                </Text>
              </View>
            )}

            {session.structured_data?.match && (
              <View style={styles.extraBlock}>
                <Text style={styles.secLabel}>MATCH SCORE</Text>
                <Text style={styles.secValue}>
                  {session.structured_data.match.scoreUs ?? 0} –{' '}
                  {session.structured_data.match.scoreThem ?? 0}
                  {session.structured_data.match.opponentName
                    ? ` vs ${session.structured_data.match.opponentName}`
                    : ''}
                </Text>
              </View>
            )}
          </View>

          {/* Editable Title & Notes */}
          <View style={styles.formCard}>
            <Text style={styles.inputLabel}>Title</Text>
            <TextInput
              style={styles.textInput}
              value={title}
              onChangeText={setTitle}
              placeholder="Activity title"
              placeholderTextColor="#71717A"
            />

            <Text style={[styles.inputLabel, { marginTop: 12 }]}>Notes</Text>
            <TextInput
              style={[styles.textInput, { minHeight: 74, textAlignVertical: 'top' }]}
              value={notes}
              onChangeText={setNotes}
              placeholder="How did this session go?"
              placeholderTextColor="#71717A"
              multiline
            />
          </View>

          {/* Privacy Options */}
          <View style={styles.formCard}>
            <Text style={styles.inputLabel}>Visibility</Text>
            <View style={styles.visRow}>
              {(['private', 'followers'] as ActivityVisibility[]).map((vis) => {
                const active = visibility === vis;
                return (
                  <TouchableOpacity
                    key={vis}
                    style={[styles.visPill, active && styles.visPillActive]}
                    onPress={() => setVisibility(vis)}
                  >
                    <Text style={[styles.visText, active && styles.visTextActive]}>
                      {vis === 'private' ? 'Only Me' : 'Friends'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {hasRealRoute && (
              <View style={styles.switchRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.switchTitle}>Hide Start & End Points (200m)</Text>
                  <Text style={styles.switchSub}>Applies when shared with others</Text>
                </View>
                <Switch
                  value={redactPrivacyZones}
                  onValueChange={setRedactPrivacyZones}
                  trackColor={{ false: '#27272A', true: '#FFFFFF' }}
                  thumbColor={redactPrivacyZones ? '#050505' : '#D1D5DB'}
                />
              </View>
            )}
          </View>

          {saveError && (
            <View style={styles.errorBanner}>
              <Text style={styles.errorText}>{saveError}</Text>
            </View>
          )}
          {queuedOfflineNotice && (
            <View style={styles.infoBanner}>
              <Text style={styles.infoText}>
                Saved offline cleanly — sync will complete automatically when connected.
              </Text>
            </View>
          )}
        </ScrollView>

        {/* Actions Footer */}
        <View style={styles.footer}>
          <TouchableOpacity
            style={styles.discardBtn}
            onPress={handleConfirmDiscard}
            disabled={isSaving}
          >
            <Text style={styles.discardBtnText}>Discard</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.saveBtn, isSaving && { opacity: 0.7 }]}
            onPress={() => handleSave(false)}
            disabled={isSaving}
          >
            {isSaving ? (
              <ActivityIndicator size="small" color="#050505" />
            ) : (
              <Text style={styles.saveBtnText}>
                {saveError ? 'Retry Save' : 'Save Activity'}
              </Text>
            )}
          </TouchableOpacity>
        </View>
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
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  kicker: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    letterSpacing: 2,
    color: '#71717A',
    marginBottom: 2,
  },
  headerTitle: {
    fontFamily: FontFamily.extraBold,
    fontSize: 20,
    color: '#F9FAFB',
  },
  discardIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#0C111A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    gap: 14,
  },
  dateLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#9CA3AF',
  },
  mapPreviewCard: {
    height: 200,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    backgroundColor: '#0C111A',
  },
  statsCard: {
    backgroundColor: '#0C111A',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 16,
    gap: 14,
  },
  primaryGrid: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statCell: {
    flex: 1,
    gap: 3,
  },
  dividerV: {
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
  statValueLarge: {
    fontFamily: FontFamily.extraBold,
    fontSize: 26,
    color: '#FFFFFF',
  },
  secondaryGrid: {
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
  secValue: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: '#E5E7EB',
  },
  extraBlock: {
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
    gap: 3,
  },
  formCard: {
    backgroundColor: '#0C111A',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 16,
    gap: 8,
  },
  inputLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12.5,
    color: '#D1D5DB',
  },
  textInput: {
    backgroundColor: '#050505',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#F9FAFB',
    fontFamily: FontFamily.regular,
    fontSize: 14,
  },
  visRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  visPill: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
  },
  visPillActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  visText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#9CA3AF',
  },
  visTextActive: {
    color: '#050505',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
  },
  switchTitle: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#F9FAFB',
  },
  switchSub: {
    fontFamily: FontFamily.regular,
    fontSize: 11.5,
    color: '#71717A',
  },
  errorBanner: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    padding: 12,
  },
  errorText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#FFFFFF',
  },
  infoBanner: {
    backgroundColor: '#0C111A',
    borderRadius: 10,
    padding: 12,
  },
  infoText: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    color: '#D1D5DB',
  },
  footer: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
  },
  discardBtn: {
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  discardBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: '#D1D5DB',
  },
  saveBtn: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 14.5,
    color: '#050505',
  },
});

export default UniversalSessionReviewModal;

// src/screens/tracker/ActivityReviewModal.tsx
// Screen 5 & 6 in Reference: Activity Summary Review, Route Preview, Metadata Editing & Save/Share

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Platform,
  StatusBar,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FontFamily, FontSize, Radii, Spacing } from '../../theme';
import type {
  LiveTrackingMetrics,
  TrackedActivity,
  ActivityVisibility,
} from '../../types/tracker';
import { trackerService } from '../../services/tracker/activity-tracker.service';
import { formatDuration, formatPace } from '../../services/tracker/gps-math';
import { TrackRouteMapView } from '../../components/maps/TrackRouteMapView';
import { RouteReplayModal } from './RouteReplayModal';
import { useAuth } from '../../hooks/useAuth';
import { AppDialog } from '../../components/ui';

interface ActivityReviewModalProps {
  visible: boolean;
  metrics: LiveTrackingMetrics | null;
  onClose: () => void;
  onSaved: (activity: TrackedActivity) => void;
  onShareToPost?: (activity: TrackedActivity) => void;
}

export function ActivityReviewModal({
  visible,
  metrics,
  onClose,
  onSaved,
  onShareToPost,
}: ActivityReviewModalProps) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [step, setStep] = useState<'review' | 'saved_success'>('review');
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [visibility, setVisibility] = useState<ActivityVisibility>('private');
  const [isSaving, setIsSaving] = useState(false);
  const [savedActivity, setSavedActivity] = useState<TrackedActivity | null>(null);
  const [showReplay, setShowReplay] = useState(false);

  // Initialize title when metrics load
  React.useEffect(() => {
    if (metrics) {
      const typeStr =
        metrics.activityType.charAt(0).toUpperCase() + metrics.activityType.slice(1);
      const hr = new Date().getHours();
      const prefix = hr < 12 ? 'Morning' : hr < 17 ? 'Afternoon' : 'Evening';
      setTitle(`${prefix} ${typeStr}`);
      setNotes('');
      setVisibility('private');
      setStep('review');
      setSavedActivity(null);
    }
  }, [metrics]);

  if (!visible || !metrics) return null;

  const durationStr = formatDuration(metrics.durationSeconds);
  const distanceKmStr = (metrics.distanceMeters / 1000).toFixed(2);
  const paceStr =
    metrics.activityType === 'cycle'
      ? `${metrics.avgSpeedKmh.toFixed(1)} km/h`
      : `${formatPace(metrics.avgPaceSecondsPerKm)} min/km`;

  const routeCoordinates: [number, number][] = metrics.acceptedPoints.map((p) => [
    p.longitude,
    p.latitude,
  ]);

  // Handle Save
  const handleSave = async () => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      const result = await trackerService.finishTracking({
        userId: user?.id || 'anonymous_user',
        title: title.trim(),
        notes: notes.trim(),
        visibility,
      });

      setSavedActivity(result);
      setStep('saved_success');
      onSaved(result);
    } catch (err: any) {
      AppDialog.error('Save Failed', err?.message || 'Could not save your activity.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDiscard = async () => {
    await trackerService.discardTracking();
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.container,
          {
            paddingTop: Math.max(
              insets.top,
              Platform.OS === 'android' ? StatusBar.currentHeight ?? 24 : 24
            ),
            paddingBottom: Math.max(insets.bottom, 24),
          },
        ]}
      >
        {step === 'review' ? (
          /* Step 1: Summary Review Screen */
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Top Bar */}
            <View style={styles.topHeader}>
              <TouchableOpacity
                style={styles.closeCircleBtn}
                onPress={onClose}
                activeOpacity={0.7}
              >
                <Ionicons name="arrow-back" size={20} color="#FFFFFF" />
              </TouchableOpacity>
              <Text style={styles.headerTitle}>Activity Summary</Text>
              <View style={{ width: 36 }} />
            </View>

            {/* Route Map Preview */}
            <View style={styles.mapCardWrap}>
              <TrackRouteMapView
                coordinates={routeCoordinates}
                currentPoint={null}
                isLive={false}
                interactive={false}
                style={styles.mapPreview}
                attributionBottom={4}
              />
              {routeCoordinates.length >= 2 && (
                <TouchableOpacity
                  style={styles.replayPreviewBtn}
                  onPress={() => setShowReplay(true)}
                  activeOpacity={0.85}
                >
                  <Ionicons name="play" size={13} color="#050505" style={{ marginRight: 4 }} />
                  <Text style={styles.replayPreviewBtnText}>Preview Replay</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Editable Title Row */}
            <View style={styles.titleCard}>
              <View style={styles.titleRow}>
                <Ionicons name="fitness-outline" size={22} color="#FFFFFF" />
                <TextInput
                  style={styles.titleInput}
                  value={title}
                  onChangeText={setTitle}
                  placeholder="Activity Title"
                  placeholderTextColor="#8E8E93"
                  maxLength={40}
                />
                <Ionicons name="pencil" size={16} color="#8E8E93" />
              </View>
              <Text style={styles.timestampSub}>
                {new Date().toLocaleDateString('en-US', {
                  weekday: 'short',
                  day: 'numeric',
                  month: 'short',
                  hour: 'numeric',
                  minute: '2-digit',
                })}
              </Text>
            </View>

            {/* Key Metrics Grid */}
            <View style={styles.statsGrid}>
              <View style={styles.statCell}>
                <Text style={styles.statCellLabel}>Distance</Text>
                <Text style={styles.statCellValue}>{distanceKmStr} km</Text>
              </View>
              <View style={styles.statCell}>
                <Text style={styles.statCellLabel}>Duration</Text>
                <Text style={styles.statCellValue}>{durationStr}</Text>
              </View>
              <View style={styles.statCell}>
                <Text style={styles.statCellLabel}>
                  {metrics.activityType === 'cycle' ? 'Avg Speed' : 'Avg Pace'}
                </Text>
                <Text style={styles.statCellValue}>{paceStr}</Text>
              </View>
              <View style={styles.statCell}>
                <Text style={styles.statCellLabel}>Calories</Text>
                <Text style={styles.statCellValue}>{metrics.calories} kcal</Text>
              </View>
              <View style={styles.statCell}>
                <Text style={styles.statCellLabel}>Elevation Gain</Text>
                <Text style={styles.statCellValue}>
                  {Math.round(metrics.elevationGainMeters)} m
                </Text>
              </View>
              <View style={styles.statCell}>
                <Text style={styles.statCellLabel}>Location</Text>
                <Text style={styles.statCellValue}>Bengaluru</Text>
              </View>
            </View>

            {/* Notes Input */}
            <View style={styles.notesBlock}>
              <Text style={styles.notesLabel}>Notes (optional)</Text>
              <TextInput
                style={styles.notesInput}
                value={notes}
                onChangeText={setNotes}
                placeholder="How did it go? Add reflections or achievements..."
                placeholderTextColor="#666666"
                multiline
                numberOfLines={3}
                maxLength={200}
              />
            </View>

            {/* Action Buttons */}
            <View style={styles.actionsRow}>
              <TouchableOpacity
                style={styles.discardBtn}
                onPress={handleDiscard}
                activeOpacity={0.8}
                disabled={isSaving}
              >
                <Text style={styles.discardBtnText}>Discard</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.saveBtn}
                onPress={handleSave}
                activeOpacity={0.85}
                disabled={isSaving}
              >
                {isSaving ? (
                  <ActivityIndicator size="small" color="#050505" />
                ) : (
                  <Text style={styles.saveBtnText}>Save Activity</Text>
                )}
              </TouchableOpacity>
            </View>
          </ScrollView>
        ) : (
          /* Step 2: Activity Saved & Share Visibility Screen */
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.savedHeroWrap}>
              <View style={styles.successCircle}>
                <Ionicons name="checkmark" size={48} color="#050505" />
              </View>
              <Text style={styles.screenHeading}>Activity Saved!</Text>
              <Text style={styles.subHeading}>
                Your {metrics.activityType} has been saved to your activity history.
              </Text>
            </View>

            {/* Route Replay Ready Banner */}
            {routeCoordinates.length >= 2 && (
              <TouchableOpacity
                style={styles.savedReplayCard}
                onPress={() => setShowReplay(true)}
                activeOpacity={0.85}
              >
                <View style={styles.savedReplayIconWrap}>
                  <Ionicons name="videocam" size={20} color="#00E676" />
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={styles.savedReplayTitle}>Route Replay Ready</Text>
                  <Text style={styles.savedReplaySubtitle}>
                    Automatic animated replay is ready to watch or share
                  </Text>
                </View>
                <View style={styles.savedReplayPlayPill}>
                  <Ionicons name="play" size={12} color="#050505" style={{ marginRight: 4 }} />
                  <Text style={styles.savedReplayPlayText}>Play</Text>
                </View>
              </TouchableOpacity>
            )}

            {/* Visibility Options */}
            <View style={styles.shareBlock}>
              <Text style={styles.shareSectionTitle}>Share with your circle?</Text>

              <TouchableOpacity
                style={[
                  styles.visibilityCard,
                  visibility === 'private' && styles.visibilityCardSelected,
                ]}
                onPress={() => setVisibility('private')}
                activeOpacity={0.8}
              >
                <View style={styles.visIconWrap}>
                  <Ionicons name="lock-closed" size={20} color="#FFFFFF" />
                </View>
                <View style={styles.visTextCol}>
                  <Text style={styles.visTitle}>Keep it private</Text>
                  <Text style={styles.visDesc}>Only you can see this.</Text>
                </View>
                <View
                  style={[
                    styles.radioOuter,
                    visibility === 'private' && styles.radioOuterSelected,
                  ]}
                >
                  {visibility === 'private' ? <View style={styles.radioInner} /> : null}
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.visibilityCard,
                  visibility === 'followers' && styles.visibilityCardSelected,
                ]}
                onPress={() => setVisibility('followers')}
                activeOpacity={0.8}
              >
                <View style={styles.visIconWrap}>
                  <Ionicons name="people" size={20} color="#FFFFFF" />
                </View>
                <View style={styles.visTextCol}>
                  <Text style={styles.visTitle}>Share with connections</Text>
                  <Text style={styles.visDesc}>Visible to your circle.</Text>
                </View>
                <View
                  style={[
                    styles.radioOuter,
                    visibility === 'followers' && styles.radioOuterSelected,
                  ]}
                >
                  {visibility === 'followers' ? <View style={styles.radioInner} /> : null}
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.visibilityCard,
                  visibility === 'community' && styles.visibilityCardSelected,
                ]}
                onPress={() => setVisibility('community')}
                activeOpacity={0.8}
              >
                <View style={styles.visIconWrap}>
                  <Ionicons name="globe-outline" size={20} color="#FFFFFF" />
                </View>
                <View style={styles.visTextCol}>
                  <Text style={styles.visTitle}>Share to a community</Text>
                  <Text style={styles.visDesc}>Choose a community to share with.</Text>
                </View>
                <View
                  style={[
                    styles.radioOuter,
                    visibility === 'community' && styles.radioOuterSelected,
                  ]}
                >
                  {visibility === 'community' ? <View style={styles.radioInner} /> : null}
                </View>
              </TouchableOpacity>
            </View>

            {/* Share / Done Actions */}
            <View style={styles.successActionsCol}>
              {visibility !== 'private' ? (
                <TouchableOpacity
                  style={styles.primaryShareBtn}
                  onPress={() => {
                    if (savedActivity && onShareToPost) {
                      onShareToPost(savedActivity);
                    }
                    onClose();
                  }}
                  activeOpacity={0.85}
                >
                  <Ionicons name="paper-plane" size={18} color="#050505" style={{ marginRight: 6 }} />
                  <Text style={styles.primaryBtnText}>Share to Circle Feed</Text>
                </TouchableOpacity>
              ) : null}

              <TouchableOpacity
                style={styles.doneBtn}
                onPress={onClose}
                activeOpacity={0.8}
              >
                <Text style={styles.doneBtnText}>Done</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        )}

        {/* Automatic Route Replay Modal */}
        <RouteReplayModal
          visible={showReplay}
          session={
            savedActivity ||
            (metrics
              ? ({
                  id: 'review-preview',
                  title,
                  category: metrics.activityType,
                  activity_type: metrics.activityType,
                  distance_meters: metrics.distanceMeters,
                  duration_seconds: metrics.durationSeconds,
                  avg_speed_kmh: metrics.avgSpeedKmh,
                  avg_pace_seconds_per_km: metrics.avgPaceSecondsPerKm,
                  elevation_gain_meters: metrics.elevationGainMeters,
                  route_summary: {
                    coordinates: routeCoordinates,
                    points: routeCoordinates,
                    samples: metrics.acceptedPoints,
                  },
                } as any)
              : null)
          }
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
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  closeCircleBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#262626',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: '#FFFFFF',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 32,
  },
  mapCardWrap: {
    width: '100%',
    height: 200,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#262626',
    marginBottom: 20,
  },
  mapPreview: {
    flex: 1,
  },
  titleCard: {
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#101722',
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  titleInput: {
    flex: 1,
    fontFamily: FontFamily.semiBold,
    fontSize: 18,
    color: '#FFFFFF',
  },
  timestampSub: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#8E8E93',
    marginTop: 6,
    marginLeft: 34,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 20,
  },
  statCell: {
    width: '48.5%',
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#101722',
    borderRadius: 14,
    padding: 14,
  },
  statCellLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#8E8E93',
    marginBottom: 4,
  },
  statCellValue: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: '#FFFFFF',
  },
  notesBlock: {
    marginBottom: 28,
  },
  notesLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 13.5,
    color: '#8E8E93',
    marginBottom: 8,
  },
  notesInput: {
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#101722',
    borderRadius: 14,
    padding: 14,
    color: '#FFFFFF',
    fontFamily: FontFamily.regular,
    fontSize: 14,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  discardBtn: {
    flex: 1,
    height: 52,
    backgroundColor: '#1C1C1E',
    borderWidth: 1,
    borderColor: '#1E2330',
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  discardBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 15,
    color: '#FF3B30',
  },
  saveBtn: {
    flex: 2,
    height: 52,
    backgroundColor: '#00E676',
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    color: '#050505',
  },
  savedHeroWrap: {
    alignItems: 'center',
    marginTop: 24,
    marginBottom: 32,
    textAlign: 'center',
  },
  successCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#00E676',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  screenHeading: {
    fontFamily: FontFamily.bold,
    fontSize: 26,
    color: '#FFFFFF',
    marginBottom: 8,
  },
  subHeading: {
    fontFamily: FontFamily.regular,
    fontSize: 14.5,
    color: '#8E8E93',
    textAlign: 'center',
    paddingHorizontal: 16,
  },
  replayPreviewBtn: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#00E676',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 18,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
    elevation: 4,
  },
  replayPreviewBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    color: '#050505',
  },
  savedReplayCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#262626',
    borderRadius: 16,
    padding: 16,
    marginBottom: 24,
  },
  savedReplayIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0, 230, 118, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  savedReplayTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 15,
    color: '#FFFFFF',
    marginBottom: 2,
  },
  savedReplaySubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#8E8E93',
  },
  savedReplayPlayPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#00E676',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
  },
  savedReplayPlayText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    color: '#050505',
  },
  shareBlock: {
    gap: 12,
    marginBottom: 32,
  },
  shareSectionTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 15,
    color: '#FFFFFF',
    marginBottom: 4,
  },
  visibilityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12141C',
    borderWidth: 1.5,
    borderColor: '#101722',
    borderRadius: 16,
    padding: 16,
    gap: 14,
  },
  visibilityCardSelected: {
    borderColor: '#00E676',
    backgroundColor: '#161618',
  },
  visIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#1E1E20',
    alignItems: 'center',
    justifyContent: 'center',
  },
  visTextCol: {
    flex: 1,
  },
  visTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 15,
    color: '#FFFFFF',
    marginBottom: 2,
  },
  visDesc: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    color: '#8E8E93',
  },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#232836',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterSelected: {
    borderColor: '#00E676',
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#00E676',
  },
  successActionsCol: {
    gap: 12,
    alignItems: 'center',
  },
  primaryShareBtn: {
    width: '100%',
    height: 52,
    backgroundColor: '#00E676',
    borderRadius: 26,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    color: '#050505',
  },
  doneBtn: {
    width: '100%',
    height: 50,
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#1E2330',
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 15,
    color: '#FFFFFF',
  },
});

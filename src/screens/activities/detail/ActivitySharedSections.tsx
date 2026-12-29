// Shared UI sections & modals for FORAY Attendee & Host Activity Detail screens

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Modal,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Map, Camera, Marker } from '@maplibre/maplibre-react-native';
import { FontFamily } from '../../../theme';
import {
  DEFAULT_MAP_STYLE,
  isValidCoordinate,
  openExternalDirections,
} from '../../../services/maplibre.config';
import type { ActivityWithDetails } from '../../../types/database';
import type { CommunityWithDetails } from '../../../types/community';
import type { OrganizerReportReason } from '../../../types/reputation';
import { F, isConfirmedLocation, type FormattedSchedule } from './detailTheme';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// ─── 1. Top Navigation ───────────────────────────────────────────────────────
export function DetailTopBar({
  onBack,
  onShare,
  isHost,
  isSaved,
  isSaving,
  onToggleSave,
  onEdit,
  onMore,
}: {
  onBack: () => void;
  onShare: () => void;
  isHost: boolean;
  isSaved?: boolean;
  isSaving?: boolean;
  onToggleSave?: () => void;
  onEdit?: () => void;
  onMore: () => void;
}) {
  return (
    <View style={styles.topBar}>
      <TouchableOpacity
        style={styles.topIconBtn}
        onPress={onBack}
        activeOpacity={0.75}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        accessibilityRole="button"
        accessibilityLabel="Back"
      >
        <Ionicons name="arrow-back" size={20} color={F.textPrimary} />
      </TouchableOpacity>

      <View style={styles.topRightRow}>
        <TouchableOpacity
          style={styles.topIconBtn}
          onPress={onShare}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Share activity"
        >
          <Ionicons name="share-outline" size={19} color={F.textPrimary} />
        </TouchableOpacity>

        {isHost ? (
          <TouchableOpacity
            style={styles.topIconBtn}
            onPress={onEdit}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Edit activity"
          >
            <Ionicons name="create-outline" size={19} color={F.textPrimary} />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={styles.topIconBtn}
            onPress={onToggleSave}
            disabled={isSaving}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel={isSaved ? 'Remove bookmark' : 'Save activity'}
          >
            {isSaving ? (
              <ActivityIndicator size="small" color={F.textPrimary} />
            ) : (
              <Ionicons
                name={isSaved ? 'bookmark' : 'bookmark-outline'}
                size={19}
                color={F.textPrimary}
              />
            )}
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={styles.topIconBtn}
          onPress={onMore}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="More actions"
        >
          <Ionicons name="ellipsis-horizontal" size={19} color={F.textPrimary} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ─── 2. Cover Image Banner ───────────────────────────────────────────────────
export function ActivityCoverBanner({
  photos,
  categoryName,
  onPressPhoto,
}: {
  photos: string[];
  categoryName?: string | null;
  onPressPhoto?: (index: number) => void;
}) {
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});
  const [loadingUrl, setLoadingUrl] = useState<boolean>(true);
  const validPhotos = photos.filter((u) => Boolean(u) && !failedUrls[u]);

  if (validPhotos.length === 0) {
    return (
      <View style={styles.coverPlaceholder}>
        <View style={styles.coverPlaceholderIcon}>
          <Ionicons name="images-outline" size={28} color={F.textMuted} />
        </View>
        <Text style={styles.coverPlaceholderTitle}>
          {categoryName ? `${categoryName} Session` : 'FORAY Activity'}
        </Text>
        <Text style={styles.coverPlaceholderSub}>No cover photo uploaded yet</Text>
      </View>
    );
  }

  const primary = validPhotos[0];

  return (
    <TouchableOpacity
      style={styles.coverWrap}
      activeOpacity={0.92}
      onPress={() => onPressPhoto?.(0)}
      disabled={!onPressPhoto}
    >
      <Image
        source={{ uri: primary }}
        style={styles.coverImage}
        resizeMode="cover"
        onLoadEnd={() => setLoadingUrl(false)}
        onError={() => {
          setLoadingUrl(false);
          setFailedUrls((prev) => ({ ...prev, [primary]: true }));
        }}
      />
      {loadingUrl && (
        <View style={styles.coverLoader}>
          <ActivityIndicator size="small" color={F.textSecondary} />
        </View>
      )}
      {validPhotos.length > 1 && (
        <View style={styles.coverCountBadge}>
          <Ionicons name="images-outline" size={12} color="#FFFFFF" />
          <Text style={styles.coverCountText}>{validPhotos.length} photos</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

// ─── 3. Date & Time Row ──────────────────────────────────────────────────────
export function ActivityDateTimeRow({
  schedule,
  isEnded,
  isCancelled,
  onAddToCalendar,
}: {
  schedule: FormattedSchedule;
  isEnded: boolean;
  isCancelled: boolean;
  onAddToCalendar: () => void;
}) {
  return (
    <View style={styles.infoRow}>
      <View style={styles.infoIconBox}>
        <Ionicons name="calendar-outline" size={18} color={F.textPrimary} />
      </View>
      <View style={styles.infoBody}>
        <View style={styles.infoTitleLine}>
          <Text style={styles.infoPrimary}>{schedule.dateLabel}</Text>
          {schedule.isMultiDay && (
            <View style={styles.subtleTag}>
              <Text style={styles.subtleTagText}>Multi-day</Text>
            </View>
          )}
        </View>
        <Text style={styles.infoSecondary}>
          {schedule.timeRangeLabel}
          {schedule.timezoneLabel ? ` (${schedule.timezoneLabel})` : ''}
        </Text>
        {!isEnded && !isCancelled && (
          <TouchableOpacity
            style={styles.inlineLinkBtn}
            onPress={onAddToCalendar}
            activeOpacity={0.75}
          >
            <Text style={styles.inlineLinkText}>Add to calendar</Text>
            <Ionicons name="chevron-forward" size={13} color={F.textSecondary} />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

// ─── 4. Location Row with MapLibre Preview ───────────────────────────────────
export function ActivityLocationRow({
  activity,
  canViewExactLocation,
  meetingDirections,
}: {
  activity: ActivityWithDetails;
  canViewExactLocation: boolean;
  meetingDirections?: string;
}) {
  const confirmed = isConfirmedLocation(activity.location_name);
  const hasCoords = isValidCoordinate(activity.latitude, activity.longitude);
  const showPrecise = confirmed && canViewExactLocation;

  const displayName = !confirmed
    ? 'Location to be announced'
    : !canViewExactLocation
    ? 'Exact location shared after approval'
    : activity.location_name;

  return (
    <View style={styles.locationBlock}>
      <View style={styles.infoRow}>
        <View style={styles.infoIconBox}>
          <Ionicons name="location-outline" size={18} color={F.textPrimary} />
        </View>
        <View style={styles.infoBody}>
          <Text style={styles.infoPrimary}>{displayName}</Text>
          {activity.distance_km != null && showPrecise && (
            <Text style={styles.infoSecondary}>
              {activity.distance_km < 1 ? '< 1' : activity.distance_km.toFixed(1)} km from you
            </Text>
          )}
          {showPrecise && hasCoords && (
            <TouchableOpacity
              style={styles.inlineLinkBtn}
              onPress={() =>
                openExternalDirections({
                  latitude: Number(activity.latitude),
                  longitude: Number(activity.longitude),
                  title: activity.location_name || activity.title,
                  address: activity.location_name,
                })
              }
              activeOpacity={0.75}
            >
              <Text style={styles.inlineLinkText}>Get directions</Text>
              <Ionicons name="chevron-forward" size={13} color={F.textSecondary} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {showPrecise && hasCoords && (
        <TouchableOpacity
          style={styles.miniMapCard}
          activeOpacity={0.9}
          onPress={() =>
            openExternalDirections({
              latitude: Number(activity.latitude),
              longitude: Number(activity.longitude),
              title: activity.location_name || activity.title,
              address: activity.location_name,
            })
          }
        >
          <Map
            mapStyle={DEFAULT_MAP_STYLE}
            style={StyleSheet.absoluteFill}
            dragPan={false}
            touchZoom={false}
            doubleTapZoom={false}
            touchRotate={false}
            touchPitch={false}
            compass={false}
            logo={false}
            attribution={false}
          >
            <Camera
              initialViewState={{
                center: [Number(activity.longitude), Number(activity.latitude)],
                zoom: 14,
              }}
            />
            <Marker
              id={`act-loc-${activity.id}`}
              lngLat={[Number(activity.longitude), Number(activity.latitude)]}
            >
              <View style={styles.mapPin}>
                <View style={styles.mapPinInner} />
              </View>
            </Marker>
          </Map>
          <View style={styles.miniMapOverlayPill}>
            <Ionicons name="navigate-outline" size={12} color="#FFFFFF" />
            <Text style={styles.miniMapOverlayText}>Open in Maps</Text>
          </View>
        </TouchableOpacity>
      )}

      {showPrecise && !!meetingDirections && (
        <View style={styles.noteBox}>
          <Text style={styles.noteLabel}>MEETING POINT NOTES</Text>
          <Text style={styles.noteBody}>{meetingDirections}</Text>
        </View>
      )}
    </View>
  );
}

// ─── 5. Organising Community Section ─────────────────────────────────────────
export function ActivityCommunitySection({
  community,
  onPressCommunity,
}: {
  community: CommunityWithDetails;
  onPressCommunity: () => void;
}) {
  const logoUrl = community.avatar_url || community.cover_url;
  return (
    <TouchableOpacity
      style={styles.communityCard}
      onPress={onPressCommunity}
      activeOpacity={0.82}
    >
      {logoUrl ? (
        <Image source={{ uri: logoUrl }} style={styles.communityLogo} resizeMode="cover" />
      ) : (
        <View style={styles.communityLogoFallback}>
          <Ionicons name="people-outline" size={18} color={F.textSecondary} />
        </View>
      )}
      <View style={{ flex: 1 }}>
        <Text style={styles.communityEyebrow}>ORGANISED BY COMMUNITY</Text>
        <Text style={styles.communityName} numberOfLines={1}>
          {community.name}
        </Text>
        <Text style={styles.communityMeta} numberOfLines={1}>
          {community.member_count != null ? `${community.member_count} members` : 'Public community'}
          {community.city ? ` · ${community.city}` : ''}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={F.textSecondary} />
    </TouchableOpacity>
  );
}

// ─── 6. Photo Lightbox Modal ─────────────────────────────────────────────────
export function ActivityPhotoGalleryModal({
  visible,
  photos,
  initialIndex = 0,
  onClose,
}: {
  visible: boolean;
  photos: string[];
  initialIndex?: number;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  if (!visible || photos.length === 0) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.lightboxBackdrop}>
        <TouchableOpacity
          style={[styles.lightboxClose, { top: Math.max(insets.top + 10, 20) }]}
          onPress={onClose}
        >
          <Ionicons name="close" size={22} color="#FFFFFF" />
        </TouchableOpacity>
        <ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          contentOffset={{ x: initialIndex * SCREEN_WIDTH, y: 0 }}
        >
          {photos.map((uri, i) => (
            <View key={`${uri}-${i}`} style={{ width: SCREEN_WIDTH, justifyContent: 'center' }}>
              <Image source={{ uri }} style={styles.lightboxImage} resizeMode="contain" />
            </View>
          ))}
        </ScrollView>
      </View>
    </Modal>
  );
}

// ─── 7. More Options & Report Modals ─────────────────────────────────────────
const REPORT_REASONS: { id: OrganizerReportReason; label: string }[] = [
  { id: 'incorrect_time_location', label: 'Incorrect time or location' },
  { id: 'uncommunicated_changes', label: 'Uncommunicated schedule changes' },
  { id: 'venue_unavailable', label: 'Venue unavailable or inaccessible' },
  { id: 'facilities_not_provided', label: 'Promised facilities not provided' },
  { id: 'organizer_no_show', label: 'Host reliability / no-show' },
  { id: 'other', label: 'Other safety or policy issue' },
];

export function ActivityMoreMenuModal({
  visible,
  isHost,
  canComplete,
  canCancel,
  onClose,
  onShare,
  onToggleSave,
  isSaved,
  onReport,
  onEdit,
  onComplete,
  onCancel,
}: {
  visible: boolean;
  isHost: boolean;
  canComplete?: boolean;
  canCancel?: boolean;
  onClose: () => void;
  onShare: () => void;
  onToggleSave?: () => void;
  isSaved?: boolean;
  onReport?: () => void;
  onEdit?: () => void;
  onComplete?: () => void;
  onCancel?: () => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.sheetOverlay}>
        <TouchableOpacity style={styles.sheetBackdrop} activeOpacity={1} onPress={onClose} />
        <View style={[styles.sheetCard, { paddingBottom: Math.max(insets.bottom, 20) }]}>
          <View style={styles.sheetHandle} />
          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => {
              onClose();
              onShare();
            }}
          >
            <Ionicons name="share-outline" size={19} color={F.textPrimary} />
            <Text style={styles.menuRowText}>Share activity</Text>
          </TouchableOpacity>

          {!isHost && onToggleSave && (
            <TouchableOpacity
              style={styles.menuRow}
              onPress={() => {
                onClose();
                onToggleSave();
              }}
            >
              <Ionicons
                name={isSaved ? 'bookmark' : 'bookmark-outline'}
                size={19}
                color={F.textPrimary}
              />
              <Text style={styles.menuRowText}>
                {isSaved ? 'Remove from saved' : 'Save activity'}
              </Text>
            </TouchableOpacity>
          )}

          {!isHost && onReport && (
            <TouchableOpacity
              style={styles.menuRow}
              onPress={() => {
                onClose();
                onReport();
              }}
            >
              <Ionicons name="flag-outline" size={19} color={F.textPrimary} />
              <Text style={styles.menuRowText}>Report activity</Text>
            </TouchableOpacity>
          )}

          {isHost && onEdit && (
            <TouchableOpacity
              style={styles.menuRow}
              onPress={() => {
                onClose();
                onEdit();
              }}
            >
              <Ionicons name="create-outline" size={19} color={F.textPrimary} />
              <Text style={styles.menuRowText}>Edit activity details</Text>
            </TouchableOpacity>
          )}

          {isHost && canComplete && onComplete && (
            <TouchableOpacity
              style={styles.menuRow}
              onPress={() => {
                onClose();
                onComplete();
              }}
            >
              <Ionicons name="checkmark-done-outline" size={19} color={F.textPrimary} />
              <Text style={styles.menuRowText}>Mark activity as completed</Text>
            </TouchableOpacity>
          )}

          {isHost && canCancel && onCancel && (
            <TouchableOpacity
              style={styles.menuRow}
              onPress={() => {
                onClose();
                onCancel();
              }}
            >
              <Ionicons name="close-circle-outline" size={19} color={F.dangerText} />
              <Text style={[styles.menuRowText, { color: F.dangerText }]}>Cancel activity</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </Modal>
  );
}

export function ActivityReportModal({
  visible,
  isSubmitting,
  onClose,
  onSubmit,
}: {
  visible: boolean;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (reason: OrganizerReportReason, details: string) => void;
}) {
  const insets = useSafeAreaInsets();
  const [selectedReason, setSelectedReason] = useState<OrganizerReportReason>('other');
  const [details, setDetails] = useState('');

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.sheetOverlay}>
        <TouchableOpacity style={styles.sheetBackdrop} activeOpacity={1} onPress={onClose} />
        <View style={[styles.sheetCard, { paddingBottom: Math.max(insets.bottom, 20) }]}>
          <View style={styles.sheetHandle} />
          <Text style={styles.sheetTitle}>Report Activity</Text>
          <Text style={styles.sheetSub}>
            Tell us what happened. Reports are reviewed through FORAY safety moderation.
          </Text>

          <View style={styles.reasonList}>
            {REPORT_REASONS.map((r) => {
              const active = selectedReason === r.id;
              return (
                <TouchableOpacity
                  key={r.id}
                  style={[styles.reasonRow, active && styles.reasonRowActive]}
                  onPress={() => setSelectedReason(r.id)}
                >
                  <Text style={[styles.reasonText, active && styles.reasonTextActive]}>
                    {r.label}
                  </Text>
                  <Ionicons
                    name={active ? 'radio-button-on' : 'radio-button-off'}
                    size={18}
                    color={active ? '#FFFFFF' : F.textMuted}
                  />
                </TouchableOpacity>
              );
            })}
          </View>

          <TextInput
            style={styles.textArea}
            value={details}
            onChangeText={setDetails}
            placeholder="Add specific details (optional)..."
            placeholderTextColor={F.textMuted}
            multiline
            numberOfLines={3}
          />

          <TouchableOpacity
            style={styles.primaryCta}
            disabled={isSubmitting}
            onPress={() => onSubmit(selectedReason, details)}
          >
            {isSubmitting ? (
              <ActivityIndicator size="small" color={F.ctaText} />
            ) : (
              <Text style={styles.primaryCtaText}>Submit Report</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

// ─── 8. Host Edit Activity & Announcement Modals ─────────────────────────────
export function EditActivitySheet({
  visible,
  activity,
  isSaving,
  onClose,
  onSave,
}: {
  visible: boolean;
  activity: ActivityWithDetails;
  isSaving: boolean;
  onClose: () => void;
  onSave: (updates: {
    title: string;
    description: string;
    location_name: string;
    instructions: string;
  }) => void;
}) {
  const insets = useSafeAreaInsets();
  const [title, setTitle] = useState(activity.title || '');
  const [description, setDescription] = useState(activity.description || '');
  const [locationName, setLocationName] = useState(activity.location_name || '');
  const [instructions, setInstructions] = useState(activity.instructions || '');

  React.useEffect(() => {
    if (visible) {
      setTitle(activity.title || '');
      setDescription(activity.description || '');
      setLocationName(activity.location_name || '');
      setInstructions(activity.instructions || '');
    }
  }, [visible, activity]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.sheetOverlay}>
        <TouchableOpacity style={styles.sheetBackdrop} activeOpacity={1} onPress={onClose} />
        <View style={[styles.sheetCard, { paddingBottom: Math.max(insets.bottom, 20), maxHeight: '86%' }]}>
          <View style={styles.sheetHandle} />
          <Text style={styles.sheetTitle}>Edit Activity</Text>
          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <Text style={styles.inputLabel}>TITLE</Text>
            <TextInput
              style={styles.textInput}
              value={title}
              onChangeText={setTitle}
              placeholder="Activity title"
              placeholderTextColor={F.textMuted}
            />

            <Text style={styles.inputLabel}>LOCATION</Text>
            <TextInput
              style={styles.textInput}
              value={locationName}
              onChangeText={setLocationName}
              placeholder="Venue or area"
              placeholderTextColor={F.textMuted}
            />

            <Text style={styles.inputLabel}>DESCRIPTION</Text>
            <TextInput
              style={[styles.textArea, { minHeight: 96 }]}
              value={description}
              onChangeText={setDescription}
              placeholder="Describe what attendees should expect"
              placeholderTextColor={F.textMuted}
              multiline
            />

            <Text style={styles.inputLabel}>MEETING NOTES & INSTRUCTIONS</Text>
            <TextInput
              style={[styles.textArea, { minHeight: 76 }]}
              value={instructions}
              onChangeText={setInstructions}
              placeholder="Entry gates, gear to bring, rules..."
              placeholderTextColor={F.textMuted}
              multiline
            />
          </ScrollView>

          <TouchableOpacity
            style={styles.primaryCta}
            disabled={isSaving || !title.trim()}
            onPress={() =>
              onSave({
                title: title.trim(),
                description: description.trim(),
                location_name: locationName.trim() || activity.location_name,
                instructions: instructions.trim(),
              })
            }
          >
            {isSaving ? (
              <ActivityIndicator size="small" color={F.ctaText} />
            ) : (
              <Text style={styles.primaryCtaText}>Save Changes</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

export function PostAnnouncementSheet({
  visible,
  isSending,
  onClose,
  onSend,
}: {
  visible: boolean;
  isSending: boolean;
  onClose: () => void;
  onSend: (message: string) => void;
}) {
  const insets = useSafeAreaInsets();
  const [message, setMessage] = useState('');

  React.useEffect(() => {
    if (visible) setMessage('');
  }, [visible]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.sheetOverlay}>
        <TouchableOpacity style={styles.sheetBackdrop} activeOpacity={1} onPress={onClose} />
        <View style={[styles.sheetCard, { paddingBottom: Math.max(insets.bottom, 20) }]}>
          <View style={styles.sheetHandle} />
          <Text style={styles.sheetTitle}>Post Update</Text>
          <Text style={styles.sheetSub}>
            Published to this activity's group discussion for approved attendees.
          </Text>
          <TextInput
            style={[styles.textArea, { minHeight: 96 }]}
            value={message}
            onChangeText={setMessage}
            placeholder="Share timing updates, gate instructions, or reminders..."
            placeholderTextColor={F.textMuted}
            multiline
          />
          <TouchableOpacity
            style={styles.primaryCta}
            disabled={isSending || !message.trim()}
            onPress={() => onSend(message.trim())}
          >
            {isSending ? (
              <ActivityIndicator size="small" color={F.ctaText} />
            ) : (
              <Text style={styles.primaryCtaText}>Publish Update</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  topRightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  topIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: F.surface,
    borderWidth: 1,
    borderColor: F.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  coverWrap: {
    marginHorizontal: 16,
    height: 224,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: F.surface,
    borderWidth: 1,
    borderColor: F.border,
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  coverLoader: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: F.surface,
  },
  coverCountBadge: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(5,5,5,0.78)',
    borderWidth: 1,
    borderColor: F.borderStrong,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  coverCountText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#FFFFFF',
  },
  coverPlaceholder: {
    marginHorizontal: 16,
    height: 196,
    borderRadius: 16,
    backgroundColor: F.surface,
    borderWidth: 1,
    borderColor: F.border,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  coverPlaceholderIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: F.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  coverPlaceholderTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 15,
    color: F.textPrimary,
  },
  coverPlaceholderSub: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: F.textMuted,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
  },
  infoIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: F.surface,
    borderWidth: 1,
    borderColor: F.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoBody: {
    flex: 1,
    gap: 3,
  },
  infoTitleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  infoPrimary: {
    fontFamily: FontFamily.semiBold,
    fontSize: 15,
    color: F.textPrimary,
    lineHeight: 21,
  },
  infoSecondary: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: F.textSecondary,
    lineHeight: 19,
  },
  subtleTag: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    backgroundColor: F.surfaceElevated,
    borderWidth: 1,
    borderColor: F.border,
  },
  subtleTagText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: F.textSecondary,
  },
  inlineLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    marginTop: 4,
  },
  inlineLinkText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: F.textPrimary,
  },
  locationBlock: {
    gap: 12,
  },
  miniMapCard: {
    height: 132,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: F.surface,
    borderWidth: 1,
    borderColor: F.border,
  },
  mapPin: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapPinInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FFFFFF',
  },
  miniMapOverlayPill: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(5,5,5,0.85)',
    borderWidth: 1,
    borderColor: F.borderStrong,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  miniMapOverlayText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#FFFFFF',
  },
  noteBox: {
    backgroundColor: F.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: F.border,
    padding: 12,
    gap: 4,
  },
  noteLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: 10,
    color: F.textMuted,
    letterSpacing: 0.7,
  },
  noteBody: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: F.textSecondary,
    lineHeight: 19,
  },
  communityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: F.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: F.border,
    padding: 12,
  },
  communityLogo: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: F.surfaceElevated,
  },
  communityLogoFallback: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: F.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  communityEyebrow: {
    fontFamily: FontFamily.semiBold,
    fontSize: 10,
    color: F.textMuted,
    letterSpacing: 0.6,
  },
  communityName: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: F.textPrimary,
    marginTop: 1,
  },
  communityMeta: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: F.textSecondary,
  },
  lightboxBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.96)',
    justifyContent: 'center',
  },
  lightboxClose: {
    position: 'absolute',
    right: 18,
    zIndex: 10,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lightboxImage: {
    width: SCREEN_WIDTH,
    height: '78%',
  },
  sheetOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.68)',
  },
  sheetBackdrop: {
    flex: 1,
  },
  sheetCard: {
    backgroundColor: F.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    borderTopColor: F.border,
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignSelf: 'center',
    marginBottom: 16,
  },
  sheetTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 19,
    color: F.textPrimary,
    marginBottom: 4,
  },
  sheetSub: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: F.textSecondary,
    marginBottom: 14,
    lineHeight: 18,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: F.border,
  },
  menuRowText: {
    fontFamily: FontFamily.medium,
    fontSize: 15,
    color: F.textPrimary,
  },
  reasonList: {
    gap: 8,
    marginBottom: 12,
  },
  reasonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: F.surfaceElevated,
    borderWidth: 1,
    borderColor: F.border,
  },
  reasonRowActive: {
    borderColor: 'rgba(255,255,255,0.35)',
  },
  reasonText: {
    fontFamily: FontFamily.regular,
    fontSize: 14,
    color: F.textSecondary,
  },
  reasonTextActive: {
    color: F.textPrimary,
    fontFamily: FontFamily.medium,
  },
  inputLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    color: F.textMuted,
    letterSpacing: 0.7,
    marginTop: 10,
    marginBottom: 6,
  },
  textInput: {
    backgroundColor: F.surfaceElevated,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: F.border,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontFamily: FontFamily.regular,
    fontSize: 14,
    color: F.textPrimary,
  },
  textArea: {
    backgroundColor: F.surfaceElevated,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: F.border,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontFamily: FontFamily.regular,
    fontSize: 14,
    color: F.textPrimary,
    textAlignVertical: 'top',
    marginBottom: 14,
  },
  primaryCta: {
    backgroundColor: F.ctaBg,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  primaryCtaText: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: F.ctaText,
  },
});

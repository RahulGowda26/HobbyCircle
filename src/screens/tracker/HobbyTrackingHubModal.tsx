// src/screens/tracker/HobbyTrackingHubModal.tsx
// FORAY — Track Activity Usability Redesign
// Activity-first layout: no preselected activity, no bulky top controls,
// immediate activity catalogue with search & category filters,
// inline expanding horizontal actions: [ Track Live ]  [ Log Activity ],
// early location permission explanation modal with "Allow Location Access" and "Not Now",
// and full preservation of live GPS tracking, timer/sets/match modes, and manual logging.

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FontFamily } from '../../theme';
import type { HobbyTemplate, TrackingMode } from '../../types/hobby-session';
import {
  BUILT_IN_TEMPLATES,
  getTemplateById,
} from '../../services/tracker/hobby-templates';
import { locationManager } from '../../services/tracker/location-manager.service';
import { GlassSurface, useGlassTokens } from '../../components/ui';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export interface HobbyTrackingHubModalProps {
  visible: boolean;
  initialMode?: 'track' | 'log';
  onClose: () => void;
  onStartLiveSession: (template: HobbyTemplate, mode?: TrackingMode) => void;
  onQuickLogSession: (template: HobbyTemplate) => void;
  onOpenHistory: () => void;
  onOpenShareComposer?: () => void;
}

const CATEGORY_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'outdoor', label: 'Outdoor' },
  { id: 'fitness', label: 'Fitness' },
  { id: 'sports', label: 'Sports' },
  { id: 'creative', label: 'Creative' },
  { id: 'music', label: 'Music' },
  { id: 'learning', label: 'Learning' },
  { id: 'lifestyle', label: 'Lifestyle' },
];

const MODE_LABELS: Record<TrackingMode, string> = {
  gps: 'GPS Route & Metrics',
  timer: 'Session Timer',
  structured_metrics: 'Sets & Reps',
  project_progress: 'Milestones & Progress',
  match_result: 'Match Score',
};

export const HobbyTrackingHubModal = React.memo(function HobbyTrackingHubModal({
  visible,
  onClose,
  onStartLiveSession,
  onQuickLogSession,
  onOpenHistory,
}: HobbyTrackingHubModalProps) {
  const insets = useSafeAreaInsets();
  const glass = useGlassTokens();

  // Activity-first: no preselected activity on initial open
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  // Location Permission State & Early Modal
  const [isPermissionModalVisible, setIsPermissionModalVisible] = useState(false);
  const [permissionStatus, setPermissionStatus] = useState<'granted' | 'denied' | 'undetermined'>('undetermined');
  const [canAskAgain, setCanAskAgain] = useState(true);
  const [hasDismissedPermissionEarly, setHasDismissedPermissionEarly] = useState(false);
  const [isRequestingPermission, setIsRequestingPermission] = useState(false);

  // Check permission early when the modal becomes visible
  const checkPermissionEarly = useCallback(async () => {
    try {
      const perm = await locationManager.getForegroundPermissionStatus();
      setPermissionStatus(perm.status);
      setCanAskAgain(perm.canAskAgain);

      if (perm.status !== 'granted' && !hasDismissedPermissionEarly) {
        setIsPermissionModalVisible(true);
      }
    } catch {
      // Graceful fail-open for browsing
    }
  }, [hasDismissedPermissionEarly]);

  useEffect(() => {
    if (visible) {
      setSelectedTemplateId(null);
      setSearchQuery('');
      setCategoryFilter('all');
      void checkPermissionEarly();
    }
  }, [visible, checkPermissionEarly]);

  const handleAllowLocationAccess = async () => {
    setIsRequestingPermission(true);
    try {
      const perm = await locationManager.requestForegroundPermission();
      setPermissionStatus(perm.status);
      setCanAskAgain(perm.canAskAgain);

      if (perm.status === 'granted') {
        setIsPermissionModalVisible(false);
      } else if (!perm.canAskAgain) {
        // Permanently denied - user can open settings
      } else {
        setIsPermissionModalVisible(false);
        setHasDismissedPermissionEarly(true);
      }
    } catch {
      setIsPermissionModalVisible(false);
    } finally {
      setIsRequestingPermission(false);
    }
  };

  const handleDismissPermissionModal = () => {
    setIsPermissionModalVisible(false);
    setHasDismissedPermissionEarly(true);
  };

  const selectedTemplate = useMemo(
    () => (selectedTemplateId ? getTemplateById(selectedTemplateId) : null),
    [selectedTemplateId]
  );

  const filteredTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return BUILT_IN_TEMPLATES.filter((t) => {
      const catMatch =
        categoryFilter === 'all' ||
        (categoryFilter === 'creative' && (t.category === 'creative' || t.category === 'gaming')) ||
        t.category === categoryFilter;
      const queryMatch =
        !q ||
        t.hobbyName.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q);
      return catMatch && queryMatch;
    });
  }, [searchQuery, categoryFilter]);

  // Handle tapping an activity card
  const handleSelectActivity = (tmpl: HobbyTemplate) => {
    if (selectedTemplateId === tmpl.id) {
      // Tapping already selected activity collapses the action row
      setSelectedTemplateId(null);
    } else {
      setSelectedTemplateId(tmpl.id);
    }
  };

  // Handle Track Live
  const handleTrackLive = async (tmpl: HobbyTemplate) => {
    const usesGps = tmpl.recommendedMode === 'gps';

    if (usesGps) {
      const perm = await locationManager.getForegroundPermissionStatus();
      setPermissionStatus(perm.status);
      setCanAskAgain(perm.canAskAgain);

      if (perm.status !== 'granted') {
        // Must show location permission explanation
        setIsPermissionModalVisible(true);
        return;
      }
    }

    onClose();
    onStartLiveSession(tmpl, tmpl.recommendedMode);
  };

  // Handle Log Activity (Manual logging never requires location permission)
  const handleLogActivity = (tmpl: HobbyTemplate) => {
    onClose();
    onQuickLogSession(tmpl);
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        {/* Top Navigation Bar: Close (<), Title ("Track Activity"), History action */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={onClose}
            style={styles.closeBtn}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityRole="button"
            accessibilityLabel="Close"
          >
            <Ionicons name="close" size={24} color="#FFFFFF" />
          </TouchableOpacity>

          <Text style={styles.headerTitle}>Track Activity</Text>

          <TouchableOpacity
            onPress={() => {
              onClose();
              onOpenHistory();
            }}
            style={styles.historyBtn}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityRole="button"
            accessibilityLabel="Activity History"
          >
            <Ionicons name="time-outline" size={15} color="#FFFFFF" style={{ marginRight: 4 }} />
            <Text style={styles.historyBtnText}>History</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Section Heading: "What are you doing today?" */}
          <View style={styles.headingWrap}>
            <Text style={styles.headingTitle}>What are you doing today?</Text>
            <Text style={styles.headingSubtitle}>Choose an activity to get started.</Text>
          </View>

          {/* Search Activities */}
          <View style={styles.searchWrap}>
            <GlassSurface level="control" borderRadius={14} contentStyle={styles.searchInner}>
              <Ionicons name="search-outline" size={18} color="#94A3B8" />
              <TextInput
                style={styles.searchInput}
                placeholder="Search activities..."
                placeholderTextColor="#94A3B8"
                value={searchQuery}
                onChangeText={setSearchQuery}
                returnKeyType="search"
                autoCorrect={false}
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Ionicons name="close-circle" size={18} color="#94A3B8" />
                </TouchableOpacity>
              )}
            </GlassSurface>
          </View>

          {/* Category Filter Pills (Horizontal Scroll) */}
          <View style={styles.filterTabsWrap}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.categoryScroll}
            >
              {CATEGORY_FILTERS.map((cat) => {
                const isActive = categoryFilter === cat.id;
                return isActive ? (
                  <TouchableOpacity
                    key={cat.id}
                    onPress={() => setCategoryFilter(cat.id)}
                    style={styles.categoryPillActive}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: true }}
                  >
                    <Text style={styles.categoryTextActive}>{cat.label}</Text>
                  </TouchableOpacity>
                ) : (
                  <GlassSurface
                    key={cat.id}
                    level="control"
                    borderRadius={999}
                    onPress={() => setCategoryFilter(cat.id)}
                    contentStyle={styles.categoryPillGlass}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: false }}
                  >
                    <Text style={styles.categoryText}>{cat.label}</Text>
                  </GlassSurface>
                );
              })}
            </ScrollView>
          </View>

          {/* Activity Catalogue (Activity-First) */}
          <View style={styles.activitiesContainer}>
            {filteredTemplates.length === 0 ? (
              <View style={styles.emptyWrap}>
                <Ionicons name="search-outline" size={28} color="#94A3B8" />
                <Text style={styles.emptyTitle}>No activities found</Text>
                <Text style={styles.emptySub}>Try searching with another keyword or category.</Text>
              </View>
            ) : (
              filteredTemplates.map((tmpl) => {
                const isSelected = tmpl.id === selectedTemplateId;
                const capabilityLabel = MODE_LABELS[tmpl.recommendedMode];

                return (
                  <View key={tmpl.id} style={styles.activityBlock}>
                    {/* Activity Item Card */}
                    <TouchableOpacity
                      style={[
                        styles.activityCard,
                        isSelected && styles.activityCardSelected,
                      ]}
                      onPress={() => handleSelectActivity(tmpl)}
                      activeOpacity={0.85}
                      accessibilityRole="button"
                      accessibilityLabel={`${tmpl.hobbyName}, ${capabilityLabel}`}
                      accessibilityState={{ selected: isSelected }}
                    >
                      <View style={[styles.activityIconBox, isSelected && styles.activityIconBoxSelected]}>
                        <Ionicons
                          name={tmpl.icon as any}
                          size={22}
                          color={isSelected ? '#050505' : '#FFFFFF'}
                        />
                      </View>

                      <View style={styles.activityInfo}>
                        <Text style={[styles.activityName, isSelected && styles.activityNameSelected]}>
                          {tmpl.hobbyName}
                        </Text>
                        <Text style={styles.capabilityLabel}>
                          {capabilityLabel}
                        </Text>
                      </View>

                      {/* Selection Indicator */}
                      <View style={[styles.selectionDot, isSelected && styles.selectionDotSelected]}>
                        {isSelected ? (
                          <Ionicons name="checkmark" size={14} color="#050505" />
                        ) : (
                          <Ionicons name="chevron-forward" size={16} color="#64748B" />
                        )}
                      </View>
                    </TouchableOpacity>

                    {/* Inline Compact Action Area: [ Track Live ]  [ Log Activity ] */}
                    {isSelected && (
                      <View style={styles.inlineActionArea}>
                        {/* Track Live Button */}
                        <TouchableOpacity
                          style={styles.trackLiveBtn}
                          onPress={() => void handleTrackLive(tmpl)}
                          activeOpacity={0.85}
                          accessibilityRole="button"
                          accessibilityLabel={`Track live ${tmpl.hobbyName}`}
                        >
                          <Ionicons name="play" size={15} color="#050505" />
                          <Text style={styles.trackLiveBtnText}>Track Live</Text>
                        </TouchableOpacity>

                        {/* Log Activity Button */}
                        <TouchableOpacity
                          style={styles.logActivityBtn}
                          onPress={() => handleLogActivity(tmpl)}
                          activeOpacity={0.85}
                          accessibilityRole="button"
                          accessibilityLabel={`Log ${tmpl.hobbyName} manually`}
                        >
                          <Ionicons name="create-outline" size={15} color="#FFFFFF" />
                          <Text style={styles.logActivityBtnText}>Log Activity</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                );
              })
            )}
          </View>
        </ScrollView>

        {/* Location Permission Explanation Modal */}
        <Modal
          visible={isPermissionModalVisible}
          transparent
          animationType="fade"
          onRequestClose={handleDismissPermissionModal}
        >
          <View style={styles.permissionBackdrop}>
            <View style={styles.permissionCard}>
              <View style={styles.permissionIconCircle}>
                <Ionicons name="location-outline" size={28} color="#FFFFFF" />
              </View>

              <Text style={styles.permissionTitle}>Enable Location Access</Text>
              <Text style={styles.permissionDesc}>
                Allow location access to record your route, distance and activity metrics while you exercise.
              </Text>

              <View style={styles.permissionActions}>
                {permissionStatus === 'denied' && !canAskAgain ? (
                  <>
                    <TouchableOpacity
                      style={styles.permAllowBtn}
                      onPress={() => locationManager.openSettings()}
                      activeOpacity={0.85}
                    >
                      <Text style={styles.permAllowText}>Open Settings</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.permNotNowBtn}
                      onPress={handleDismissPermissionModal}
                      activeOpacity={0.85}
                    >
                      <Text style={styles.permNotNowText}>Not Now</Text>
                    </TouchableOpacity>
                  </>
                ) : (
                  <>
                    <TouchableOpacity
                      style={styles.permAllowBtn}
                      onPress={() => void handleAllowLocationAccess()}
                      disabled={isRequestingPermission}
                      activeOpacity={0.85}
                    >
                      {isRequestingPermission ? (
                        <ActivityIndicator size="small" color="#050505" />
                      ) : (
                        <Text style={styles.permAllowText}>Allow Location Access</Text>
                      )}
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.permNotNowBtn}
                      onPress={handleDismissPermissionModal}
                      activeOpacity={0.85}
                    >
                      <Text style={styles.permNotNowText}>Not Now</Text>
                    </TouchableOpacity>
                  </>
                )}
              </View>
            </View>
          </View>
        </Modal>
      </View>
    </Modal>
  );
});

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
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255, 255, 255, 0.12)',
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  historyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.18)',
  },
  historyBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12.5,
    color: '#FFFFFF',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 40,
  },
  headingWrap: {
    marginBottom: 16,
  },
  headingTitle: {
    fontFamily: FontFamily.extraBold,
    fontSize: 24,
    color: '#FFFFFF',
    letterSpacing: -0.5,
    marginBottom: 4,
  },
  headingSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 14,
    color: '#94A3B8',
  },
  searchWrap: {
    marginBottom: 12,
  },
  searchInner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    height: 44,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 14,
    color: '#FFFFFF',
    paddingVertical: 0,
  },
  filterTabsWrap: {
    height: 38,
    marginBottom: 16,
  },
  categoryScroll: {
    gap: 8,
    alignItems: 'center',
  },
  categoryPillActive: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    height: 34,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryTextActive: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    color: '#050505',
  },
  categoryPillGlass: {
    paddingHorizontal: 16,
    height: 34,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#94A3B8',
  },
  activitiesContainer: {
    gap: 10,
  },
  activityBlock: {
    marginBottom: 2,
  },
  activityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F141D',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
  },
  activityCardSelected: {
    borderColor: '#FFFFFF',
    backgroundColor: '#161D2A',
  },
  activityIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  activityIconBoxSelected: {
    backgroundColor: '#FFFFFF',
  },
  activityInfo: {
    flex: 1,
  },
  activityName: {
    fontFamily: FontFamily.bold,
    fontSize: 15.5,
    color: '#FFFFFF',
    marginBottom: 2,
  },
  activityNameSelected: {
    color: '#FFFFFF',
  },
  capabilityLabel: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#94A3B8',
  },
  selectionDot: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  selectionDotSelected: {
    backgroundColor: '#FFFFFF',
  },
  inlineActionArea: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 8,
    paddingHorizontal: 2,
  },
  trackLiveBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    height: 40,
  },
  trackLiveBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    color: '#050505',
  },
  logActivityBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    borderRadius: 12,
    height: 40,
  },
  logActivityBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    color: '#FFFFFF',
  },
  emptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    gap: 8,
  },
  emptyTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: '#FFFFFF',
  },
  emptySub: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#94A3B8',
    textAlign: 'center',
  },
  permissionBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  permissionCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#111622',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    padding: 24,
    alignItems: 'center',
  },
  permissionIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  permissionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 8,
  },
  permissionDesc: {
    fontFamily: FontFamily.regular,
    fontSize: 13.5,
    lineHeight: 20,
    color: '#94A3B8',
    textAlign: 'center',
    marginBottom: 20,
  },
  permissionActions: {
    width: '100%',
    gap: 10,
  },
  permAllowBtn: {
    width: '100%',
    height: 44,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  permAllowText: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
    color: '#050505',
  },
  permNotNowBtn: {
    width: '100%',
    height: 42,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  permNotNowText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13.5,
    color: '#FFFFFF',
  },
});

export default HobbyTrackingHubModal;

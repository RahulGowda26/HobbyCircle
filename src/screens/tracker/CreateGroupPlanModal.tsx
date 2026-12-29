// src/screens/tracker/CreateGroupPlanModal.tsx
// FORAY — Create Group Plan Complete Guided Experience
// Allows creators to coordinate plans with connections, any FORAY member, or via share links.
// Full freedom in categories, scheduling, 6 location modes, invitees, and participation rules.

import React, { useState, useMemo, useRef, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Switch,
  StatusBar,
  Share,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { FontFamily } from '../../theme';
import { friendPlanService, FriendPlan } from '../../services/friend-plan.service';
import { ConnectionService } from '../../services/connection.service';
import { supabase } from '../../lib/supabase';
import { REGISTERED_FORAY_VENUES, ForayVenue } from '../../constants/forayVenues';
import { NativeMapLibreView } from '../../components/maps/NativeMapLibreView';
import { AppAlert } from '../../components/ui';

export interface CreateGroupPlanModalProps {
  visible: boolean;
  currentUserId: string;
  onClose: () => void;
  onPlanCreated: (plan: FriendPlan) => void;
}

const PLAN_CATEGORIES = [
  { id: 'outing', label: 'Weekend Outing', icon: 'trail-sign-outline' },
  { id: 'movie', label: 'Movie Plan', icon: 'film-outline' },
  { id: 'cafe', label: 'Cafe Visit', icon: 'cafe-outline' },
  { id: 'photo', label: 'Photography Walk', icon: 'camera-outline' },
  { id: 'gaming', label: 'Gaming Session', icon: 'game-controller-outline' },
  { id: 'study', label: 'Study Meetup', icon: 'book-outline' },
  { id: 'cycling', label: 'Cycling Trip', icon: 'bicycle-outline' },
  { id: 'explore', label: 'Exploring New Place', icon: 'compass-outline' },
  { id: 'sports', label: 'Friendly Match', icon: 'football-outline' },
  { id: 'custom', label: 'Custom Plan', icon: 'sparkles-outline' },
];

const DURATION_PRESETS = [
  { label: '1 hr', hours: 1 },
  { label: '2 hrs', hours: 2 },
  { label: '3 hrs', hours: 3 },
  { label: 'Half Day (4 hrs)', hours: 4 },
  { label: 'Full Day (8 hrs)', hours: 8 },
];

export function CreateGroupPlanModal({
  visible,
  currentUserId,
  onClose,
  onPlanCreated,
}: CreateGroupPlanModalProps) {
  const [currentStep, setCurrentStep] = useState(1);
  const totalSteps = 6;

  // Step 1: Basic Details
  const [title, setTitle] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(PLAN_CATEGORIES[0]);
  const [customCategoryText, setCustomCategoryText] = useState('');
  const [description, setDescription] = useState('');
  const [coverPhoto, setCoverPhoto] = useState<string | null>(
    'https://images.unsplash.com/photo-1517457373958-b7bdd4587205?w=800&auto=format&fit=crop&q=80'
  );
  const [tagsInput, setTagsInput] = useState('Weekend, Group');

  // Step 2: Date & Time
  const [planDate, setPlanDate] = useState<Date>(() => {
    const d = new Date(Date.now() + 24 * 3600 * 1000);
    d.setHours(17, 0, 0, 0);
    return d;
  });
  const [isMultiDay, setIsMultiDay] = useState(false);
  const [endDate, setEndDate] = useState<Date>(() => {
    const d = new Date(Date.now() + 2 * 24 * 3600 * 1000);
    d.setHours(20, 0, 0, 0);
    return d;
  });
  const [isFlexibleTiming, setIsFlexibleTiming] = useState(false);
  const [timingNotes, setTimingNotes] = useState('Final start time will be confirmed with the group');
  const [startHour, setStartHour] = useState(17); // 5 PM
  const [startMinute, setStartMinute] = useState(0);
  const [durationHours, setDurationHours] = useState(2);
  const [arrivalNote, setArrivalNote] = useState('');

  // Step 3: Location Freedom (6 Modes)
  const [locationMode, setLocationMode] = useState<'venue' | 'search' | 'map' | 'custom' | 'online' | 'tbd'>('venue');
  const [selectedVenue, setSelectedVenue] = useState<ForayVenue | null>(REGISTERED_FORAY_VENUES[0]);
  const [searchLocationQuery, setSearchLocationQuery] = useState('');
  const [isSearchingGeocode, setIsSearchingGeocode] = useState(false);
  const [searchResults, setSearchResults] = useState<{ address: string; lat: number; lng: number }[]>([]);
  const [selectedSearchResult, setSelectedSearchResult] = useState<{ address: string; lat: number; lng: number } | null>(null);
  const [mapPinCoords, setMapPinCoords] = useState<[number, number]>([77.5946, 12.9716]);
  const [mapResolvedAddress, setMapResolvedAddress] = useState('Cubbon Park, Bengaluru');
  const [customPlaceName, setCustomPlaceName] = useState('Cubbon Park Main Gate');
  const [customLandmark, setCustomLandmark] = useState('Near High Court');
  const [onlineMeetingUrl, setOnlineMeetingUrl] = useState('');

  // Step 4: Invite Participants (Connections + ANY FORAY Member + Share Link)
  const [inviteTab, setInviteTab] = useState<'connections' | 'all_members'>('connections');
  const [connections, setConnections] = useState<any[]>([]);
  const [memberSearchQuery, setMemberSearchQuery] = useState('');
  const [searchedMembers, setSearchedMembers] = useState<any[]>([]);
  const [isSearchingMembers, setIsSearchingMembers] = useState(false);
  const [selectedInvitees, setSelectedInvitees] = useState<{ id: string; name: string; avatarUrl?: string }[]>([]);

  // Step 5: Participation Settings
  const [joiningMode, setJoiningMode] = useState<'invite_only' | 'link' | 'open' | 'approval'>('open');
  const [maxGroupSize, setMaxGroupSize] = useState<number | null>(8);
  const [minGroupSize, setMinGroupSize] = useState<number | null>(null);
  const [hasCost, setHasCost] = useState(false);
  const [costDescription, setCostDescription] = useState('Approx ₹350 per person, split equally');
  const [additionalNotes, setAdditionalNotes] = useState('');

  // State feedback
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Load connections
  useEffect(() => {
    if (!currentUserId) return;
    ConnectionService.getAcceptedConnections(currentUserId)
      .then((conns) => setConnections(conns || []))
      .catch(() => {});
  }, [currentUserId]);

  // Search ANY FORAY Member
  const handleSearchMembers = async (q: string) => {
    setMemberSearchQuery(q);
    if (!q.trim()) {
      setSearchedMembers([]);
      return;
    }
    setIsSearchingMembers(true);
    try {
      const safeQuery = q.trim().replace(/[^a-z0-9_.\s-]/gi, '');
      if (!safeQuery) {
        setSearchedMembers([]);
        return;
      }
      const { data, error } = await supabase
        .from('discoverable_profiles')
        .select('id, first_name, username, avatar_url, bio')
        .or(`first_name.ilike.%${safeQuery}%,username.ilike.%${safeQuery}%`)
        .neq('id', currentUserId)
        .limit(10);
      if (!error && data) {
        setSearchedMembers(data);
      }
    } catch {
      // ignore
    } finally {
      setIsSearchingMembers(false);
    }
  };

  const toggleSelectInvitee = (userItem: { id: string; name: string; avatarUrl?: string }) => {
    setSelectedInvitees((prev) => {
      const exists = prev.some((p) => p.id === userItem.id);
      if (exists) {
        return prev.filter((p) => p.id !== userItem.id);
      }
      return [...prev, userItem];
    });
  };

  const handleShareLink = async () => {
    try {
      await Share.share({
        message: `Join our group plan: "${title || 'Group Plan'}" on FORAY! View details & RSVP: https://foray.app/plan/${Date.now()}`,
      });
    } catch {}
  };

  const handlePickCoverImage = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [16, 9],
        quality: 0.85,
      });
      if (!res.canceled && res.assets?.[0]?.uri) {
        setCoverPhoto(res.assets[0].uri);
      }
    } catch {}
  };

  const handleSearchLocation = async () => {
    if (!searchLocationQuery.trim()) return;
    setIsSearchingGeocode(true);
    try {
      const results = await Location.geocodeAsync(searchLocationQuery.trim());
      if (results && results.length > 0) {
        const mapped = await Promise.all(
          results.slice(0, 4).map(async (r) => {
            let addr = searchLocationQuery.trim();
            try {
              const rev = await Location.reverseGeocodeAsync({ latitude: r.latitude, longitude: r.longitude });
              if (rev && rev[0]) {
                const it = rev[0];
                addr = [it.name, it.street, it.subregion || it.city, it.region].filter(Boolean).join(', ');
              }
            } catch {}
            return { address: addr, lat: r.latitude, lng: r.longitude };
          })
        );
        setSearchResults(mapped);
        setSelectedSearchResult(mapped[0]);
      }
    } catch {
      AppAlert.alert('Search Error', 'Could not locate address.');
    } finally {
      setIsSearchingGeocode(false);
    }
  };

  const getResolvedLocation = useCallback(() => {
    switch (locationMode) {
      case 'venue':
        return selectedVenue ? `${selectedVenue.name} (${selectedVenue.address})` : 'FORAY Venue';
      case 'search':
        return selectedSearchResult ? selectedSearchResult.address : searchLocationQuery || 'Searched Location';
      case 'map':
        return mapResolvedAddress;
      case 'custom':
        return customPlaceName ? `${customPlaceName}${customLandmark ? ` (Near ${customLandmark})` : ''}` : 'Custom Meeting Point';
      case 'online':
        return `Online Meeting${onlineMeetingUrl ? ` · ${onlineMeetingUrl}` : ''}`;
      case 'tbd':
        return 'To be decided with the group';
    }
  }, [locationMode, selectedVenue, selectedSearchResult, searchLocationQuery, mapResolvedAddress, customPlaceName, customLandmark, onlineMeetingUrl]);

  const handleNextStep = () => {
    setErrorMsg(null);
    if (currentStep === 1 && !title.trim()) {
      setErrorMsg('Please enter a plan title.');
      return;
    }
    if (currentStep < totalSteps) {
      setCurrentStep((prev) => prev + 1);
    }
  };

  const handlePrevStep = () => {
    setErrorMsg(null);
    if (currentStep > 1) {
      setCurrentStep((prev) => prev - 1);
    } else {
      onClose();
    }
  };

  const handlePublish = async () => {
    if (isSubmitting) return;
    try {
      setIsSubmitting(true);
      setErrorMsg(null);

      const effectiveDateStr = planDate.toLocaleDateString('en-GB', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });

      const timeDisplay = isFlexibleTiming
        ? `Flexible (${timingNotes})`
        : `${startHour > 12 ? startHour - 12 : startHour}:${startMinute.toString().padStart(2, '0')} ${startHour >= 12 ? 'PM' : 'AM'} (${durationHours} hrs)`;

      const resolvedLoc = getResolvedLocation();
      const tagsList = tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      const created = await friendPlanService.createPlan({
        creatorId: currentUserId,
        activityName: title.trim(),
        activityCategory: selectedCategory.label,
        description: description.trim() || undefined,
        dateStr: effectiveDateStr,
        timeStr: timeDisplay,
        venueName: resolvedLoc,
        venueAddress: resolvedLoc,
        heroImageUrl: coverPhoto || undefined,
        maxCapacity: maxGroupSize || undefined,
        message: hasCost ? `Cost: ${costDescription}` : additionalNotes || undefined,
        privacy: joiningMode === 'invite_only' ? 'friends' : 'public',
        participationType: 'group',
        tags: tagsList.length > 0 ? tagsList : ['Group Plan', selectedCategory.label],
        inviteeIds: selectedInvitees.map((inv) => inv.id),
        attendees: [
          { id: currentUserId, name: 'You (Organizer)', status: 'going' },
          ...selectedInvitees.map((inv) => ({
            id: inv.id,
            name: inv.name,
            avatarUrl: inv.avatarUrl,
            status: 'maybe' as const,
          })),
        ],
      });

      // Seed invitations for invitees
      for (const inv of selectedInvitees) {
        if (inv.id !== currentUserId) {
          try {
            await friendPlanService.createPlan({
              creatorId: inv.id,
              activityName: title.trim(),
              activityCategory: selectedCategory.label,
              description: description.trim() || undefined,
              dateStr: effectiveDateStr,
              timeStr: timeDisplay,
              venueName: resolvedLoc,
              venueAddress: resolvedLoc,
              heroImageUrl: coverPhoto || undefined,
              privacy: 'friends',
              participationType: 'group',
              tags: tagsList,
              attendees: created.attendees,
            });
          } catch {}
        }
      }

      onPlanCreated(created);
      onClose();
    } catch (err: any) {
      console.warn('[CreateGroupPlan] publish error:', err);
      setErrorMsg('Could not publish group plan. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const stepTitles = [
    'Basic Details',
    'Date & Time',
    'Location',
    'Invite Participants',
    'Settings',
    'Review & Publish',
  ];

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={handlePrevStep}>
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <StatusBar barStyle="light-content" />

        <KeyboardAvoidingView style={styles.keyboardContainer} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          {/* Progress row */}
          <View style={styles.progressRow}>
            {Array.from({ length: totalSteps }).map((_, i) => (
              <View
                key={i}
                style={[
                  styles.progressBar,
                  i + 1 <= currentStep ? styles.progressBarActive : null,
                ]}
              />
            ))}
          </View>

          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity style={styles.navBtn} onPress={handlePrevStep} activeOpacity={0.7}>
              <Ionicons name={currentStep === 1 ? 'close' : 'chevron-back'} size={22} color="#FFFFFF" />
            </TouchableOpacity>

            <View style={styles.headerTitleWrap}>
              <Text style={styles.stepTag}>
                STEP {currentStep} OF {totalSteps}
              </Text>
              <Text style={styles.headerTitle}>{stepTitles[currentStep - 1]}</Text>
            </View>

            <TouchableOpacity style={styles.navBtn} onPress={onClose} activeOpacity={0.7}>
              <Ionicons name="close" size={20} color="#9CA3AF" />
            </TouchableOpacity>
          </View>

          {errorMsg && (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle" size={18} color="#EF4444" style={{ marginRight: 8 }} />
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          )}

          <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
            {/* ── STEP 1: BASIC DETAILS ── */}
            {currentStep === 1 && (
              <View style={styles.stepBlock}>
                <Text style={styles.stepHeading}>What are you planning?</Text>
                <Text style={styles.stepSubtitle}>
                  Organize an outing, movie, gaming session, study sprint, road trip, or any plan with people.
                </Text>

                {/* Cover Photo */}
                <TouchableOpacity style={styles.coverBox} onPress={handlePickCoverImage} activeOpacity={0.8}>
                  {coverPhoto ? (
                    <Image source={{ uri: coverPhoto }} style={styles.coverImage} resizeMode="cover" />
                  ) : null}
                  <View style={styles.coverOverlay}>
                    <Ionicons name="camera" size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
                    <Text style={styles.coverOverlayText}>Change Cover</Text>
                  </View>
                </TouchableOpacity>

                {/* Title */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>
                    Plan Title <Text style={{ color: '#A78BFA' }}>*</Text>
                  </Text>
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. Weekend Nandi Hills Sunrise Drive, Board Games"
                    placeholderTextColor="#6B7280"
                    value={title}
                    onChangeText={setTitle}
                  />
                </View>

                {/* Categories */}
                <Text style={styles.subHeading}>Category</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.catRow}>
                  {PLAN_CATEGORIES.map((cat) => {
                    const isSelected = selectedCategory.id === cat.id;
                    return (
                      <TouchableOpacity
                        key={cat.id}
                        style={[styles.catCard, isSelected && styles.catCardActive]}
                        onPress={() => setSelectedCategory(cat)}
                        activeOpacity={0.75}
                      >
                        <Ionicons
                          name={cat.icon as any}
                          size={20}
                          color={isSelected ? '#A78BFA' : '#9CA3AF'}
                          style={{ marginBottom: 4 }}
                        />
                        <Text style={[styles.catLabel, isSelected && styles.catLabelActive]}>
                          {cat.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>

                {/* Description */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Description & Agenda (Optional)</Text>
                  <TextInput
                    style={[styles.textInput, styles.textArea]}
                    placeholder="Tell invitees about the schedule, things to bring, or meeting points..."
                    placeholderTextColor="#6B7280"
                    value={description}
                    onChangeText={setDescription}
                    multiline
                    numberOfLines={3}
                  />
                </View>

                {/* Tags */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Tags (comma separated)</Text>
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. Weekend, Outing, Photography"
                    placeholderTextColor="#6B7280"
                    value={tagsInput}
                    onChangeText={setTagsInput}
                  />
                </View>
              </View>
            )}

            {/* ── STEP 2: DATE & TIME ── */}
            {currentStep === 2 && (
              <View style={styles.stepBlock}>
                <Text style={styles.stepHeading}>When is this happening?</Text>
                <Text style={styles.stepSubtitle}>
                  Select any date, support multi-day plans, or mark timing as tentative.
                </Text>

                {/* Multi-Day Switch */}
                <View style={styles.toggleRowCard}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.toggleRowTitle}>Multi-Day Plan</Text>
                    <Text style={styles.toggleRowDesc}>For weekend trips, treks, hackathons or retreats</Text>
                  </View>
                  <Switch
                    value={isMultiDay}
                    onValueChange={setIsMultiDay}
                    trackColor={{ false: '#292D32', true: '#A78BFA' }}
                    thumbColor="#FFFFFF"
                  />
                </View>

                {/* Date Chips */}
                <Text style={styles.subHeading}>{isMultiDay ? 'Start Date' : 'Date'}</Text>
                <View style={styles.dateSelectorRow}>
                  {[0, 1, 2, 5, 7, 14].map((offset) => {
                    const d = new Date(Date.now() + offset * 86400000);
                    const isSelected =
                      planDate.getDate() === d.getDate() && planDate.getMonth() === d.getMonth();
                    const dayLabel =
                      offset === 0 ? 'Today' : offset === 1 ? 'Tomorrow' : d.toLocaleDateString('en-US', { weekday: 'short' });
                    return (
                      <TouchableOpacity
                        key={offset}
                        style={[styles.dateChip, isSelected && styles.dateChipActive]}
                        onPress={() => {
                          const updated = new Date(d);
                          updated.setHours(startHour, startMinute, 0, 0);
                          setPlanDate(updated);
                        }}
                        activeOpacity={0.75}
                      >
                        <Text style={[styles.dateChipDay, isSelected && styles.dateChipDayActive]}>
                          {dayLabel}
                        </Text>
                        <Text style={[styles.dateChipNum, isSelected && styles.dateChipNumActive]}>
                          {d.getDate()} {d.toLocaleDateString('en-US', { month: 'short' })}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Flexible Timing Switch */}
                <View style={styles.toggleRowCard}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.toggleRowTitle}>Tentative / Flexible Timing</Text>
                    <Text style={styles.toggleRowDesc}>Decide the exact meeting time later with participants</Text>
                  </View>
                  <Switch
                    value={isFlexibleTiming}
                    onValueChange={setIsFlexibleTiming}
                    trackColor={{ false: '#292D32', true: '#A78BFA' }}
                    thumbColor="#FFFFFF"
                  />
                </View>

                {isFlexibleTiming ? (
                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>Flexible Timing Notes</Text>
                    <TextInput
                      style={styles.textInput}
                      placeholder="e.g. Morning meetup, will finalize once everyone RSVPs"
                      placeholderTextColor="#6B7280"
                      value={timingNotes}
                      onChangeText={setTimingNotes}
                    />
                  </View>
                ) : (
                  <>
                    <Text style={styles.subHeading}>Start Time</Text>
                    <View style={styles.hourChipsRow}>
                      {[7, 9, 11, 14, 16, 17, 18, 19, 20].map((h) => {
                        const isSelected = startHour === h;
                        const period = h >= 12 ? 'PM' : 'AM';
                        const displayH = h > 12 ? h - 12 : h;
                        return (
                          <TouchableOpacity
                            key={h}
                            style={[styles.hourChip, isSelected && styles.hourChipActive]}
                            onPress={() => setStartHour(h)}
                            activeOpacity={0.75}
                          >
                            <Text style={[styles.hourChipText, isSelected && styles.hourChipTextActive]}>
                              {displayH}:00 {period}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>

                    <Text style={styles.subHeading}>Duration</Text>
                    <View style={styles.durationRow}>
                      {DURATION_PRESETS.map((d) => {
                        const isSelected = durationHours === d.hours;
                        return (
                          <TouchableOpacity
                            key={d.label}
                            style={[styles.durationChip, isSelected && styles.durationChipActive]}
                            onPress={() => setDurationHours(d.hours)}
                            activeOpacity={0.75}
                          >
                            <Text style={[styles.durationChipText, isSelected && styles.durationChipTextActive]}>
                              {d.label}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </>
                )}
              </View>
            )}

            {/* ── STEP 3: LOCATION (6 MODES) ── */}
            {currentStep === 3 && (
              <View style={styles.stepBlock}>
                <Text style={styles.stepHeading}>Where will the group meet?</Text>
                <Text style={styles.stepSubtitle}>
                  Select a venue, search any place, pick on interactive map, enter custom point, host online, or decide later.
                </Text>

                {/* 6 Modes Tab */}
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.modeTabsRow}>
                  {[
                    { id: 'venue', label: 'FORAY Venue', icon: 'shield-checkmark' },
                    { id: 'search', label: 'Search Location', icon: 'search' },
                    { id: 'map', label: 'Pick on Map', icon: 'map' },
                    { id: 'custom', label: 'Custom Point', icon: 'pin' },
                    { id: 'online', label: 'Online Plan', icon: 'globe' },
                    { id: 'tbd', label: 'Decide Later', icon: 'help-circle' },
                  ].map((tab) => {
                    const isSelected = locationMode === tab.id;
                    return (
                      <TouchableOpacity
                        key={tab.id}
                        style={[styles.modeTab, isSelected && styles.modeTabActive]}
                        onPress={() => setLocationMode(tab.id as any)}
                        activeOpacity={0.8}
                      >
                        <Ionicons
                          name={tab.icon as any}
                          size={13}
                          color={isSelected ? '#0B0E14' : '#9CA3AF'}
                          style={{ marginRight: 6 }}
                        />
                        <Text style={[styles.modeTabText, isSelected && styles.modeTabTextActive]}>
                          {tab.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>

                {/* Mode: FORAY Venue */}
                {locationMode === 'venue' && (
                  <View style={styles.venuesList}>
                    {REGISTERED_FORAY_VENUES.map((v) => {
                      const isSelected = selectedVenue?.id === v.id;
                      return (
                        <TouchableOpacity
                          key={v.id}
                          style={[styles.venueCard, isSelected && styles.venueCardActive]}
                          onPress={() => setSelectedVenue(v)}
                          activeOpacity={0.8}
                        >
                          <Image source={{ uri: v.imageUrl }} style={styles.venueThumb} />
                          <View style={{ flex: 1 }}>
                            <Text style={styles.venueName}>{v.name}</Text>
                            <Text style={styles.venueAddress}>{v.address}</Text>
                          </View>
                          {isSelected && <Ionicons name="checkmark-circle" size={20} color="#A78BFA" />}
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}

                {/* Mode: Search Location */}
                {locationMode === 'search' && (
                  <View style={styles.searchBlock}>
                    <View style={styles.searchBar}>
                      <Ionicons name="search" size={18} color="#9CA3AF" style={{ marginRight: 8 }} />
                      <TextInput
                        style={styles.searchInput}
                        placeholder="Search landmark, cafe, mall or address…"
                        placeholderTextColor="#6B7280"
                        value={searchLocationQuery}
                        onChangeText={setSearchLocationQuery}
                        onSubmitEditing={handleSearchLocation}
                      />
                      <TouchableOpacity style={styles.searchBtn} onPress={handleSearchLocation}>
                        {isSearchingGeocode ? (
                          <ActivityIndicator size="small" color="#0B0E14" />
                        ) : (
                          <Text style={styles.searchBtnText}>Find</Text>
                        )}
                      </TouchableOpacity>
                    </View>

                    {searchResults.map((res, i) => {
                      const isSelected = selectedSearchResult?.address === res.address;
                      return (
                        <TouchableOpacity
                          key={i}
                          style={[styles.searchResItem, isSelected && styles.searchResItemActive]}
                          onPress={() => setSelectedSearchResult(res)}
                          activeOpacity={0.8}
                        >
                          <Ionicons name="location-outline" size={17} color="#A78BFA" style={{ marginRight: 8 }} />
                          <Text style={styles.searchResText}>{res.address}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}

                {/* Mode: Map */}
                {locationMode === 'map' && (
                  <View style={styles.mapContainer}>
                    <View style={styles.mapFrame}>
                      <NativeMapLibreView
                        style={StyleSheet.absoluteFill}
                        centerCoordinates={mapPinCoords}
                        zoomLevel={14}
                        onMapPress={async (coords) => {
                          setMapPinCoords(coords);
                          try {
                            const rev = await Location.reverseGeocodeAsync({ latitude: coords[1], longitude: coords[0] });
                            if (rev && rev[0]) {
                              const it = rev[0];
                              setMapResolvedAddress([it.name, it.street, it.city].filter(Boolean).join(', '));
                            }
                          } catch {}
                        }}
                        showControls={false}
                        showLayerToggle={false}
                      />
                      <View style={styles.mapPinIcon} pointerEvents="none">
                        <Ionicons name="location" size={30} color="#A78BFA" />
                      </View>
                    </View>
                    <Text style={styles.mapAddrSummary}>Pin: {mapResolvedAddress}</Text>
                  </View>
                )}

                {/* Mode: Custom */}
                {locationMode === 'custom' && (
                  <View style={styles.customBox}>
                    <View style={styles.inputGroup}>
                      <Text style={styles.inputLabel}>Place Name</Text>
                      <TextInput
                        style={styles.textInput}
                        placeholder="e.g. Cubbon Park Main Gate"
                        placeholderTextColor="#6B7280"
                        value={customPlaceName}
                        onChangeText={setCustomPlaceName}
                      />
                    </View>
                    <View style={styles.inputGroup}>
                      <Text style={styles.inputLabel}>Nearby Landmark</Text>
                      <TextInput
                        style={styles.textInput}
                        placeholder="e.g. Near High Court / Police Booth"
                        placeholderTextColor="#6B7280"
                        value={customLandmark}
                        onChangeText={setCustomLandmark}
                      />
                    </View>
                  </View>
                )}

                {/* Mode: Online */}
                {locationMode === 'online' && (
                  <View style={styles.customBox}>
                    <View style={styles.inputGroup}>
                      <Text style={styles.inputLabel}>Meeting Link / Platform URL</Text>
                      <TextInput
                        style={styles.textInput}
                        placeholder="https://meet.google.com/xxx or Discord invite"
                        placeholderTextColor="#6B7280"
                        value={onlineMeetingUrl}
                        onChangeText={setOnlineMeetingUrl}
                      />
                    </View>
                  </View>
                )}

                {/* Mode: TBD */}
                {locationMode === 'tbd' && (
                  <View style={styles.tbdCard}>
                    <Ionicons name="help-circle-outline" size={26} color="#A78BFA" />
                    <Text style={styles.tbdTitle}>Location to be decided</Text>
                    <Text style={styles.tbdDesc}>
                      You can finalize the exact meeting spot in group chat once members join.
                    </Text>
                  </View>
                )}
              </View>
            )}

            {/* ── STEP 4: INVITE PARTICIPANTS ── */}
            {currentStep === 4 && (
              <View style={styles.stepBlock}>
                <Text style={styles.stepHeading}>Invite participants</Text>
                <Text style={styles.stepSubtitle}>
                  Invite connections, search ANY FORAY member, or generate a shareable link.
                </Text>

                {/* Share Link Card */}
                <TouchableOpacity style={styles.shareLinkCard} onPress={handleShareLink} activeOpacity={0.8}>
                  <View style={styles.shareIconBox}>
                    <Ionicons name="share-social" size={20} color="#A78BFA" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.shareTitle}>Share Invitation Link</Text>
                    <Text style={styles.shareSubtitle}>Invite anyone via WhatsApp, Instagram or SMS</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
                </TouchableOpacity>

                {/* Selected Invitees Bar */}
                {selectedInvitees.length > 0 && (
                  <View style={styles.selectedInviteesWrap}>
                    <Text style={styles.selectedCountText}>
                      Selected ({selectedInvitees.length})
                    </Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.selectedPillsRow}>
                      {selectedInvitees.map((inv) => (
                        <TouchableOpacity
                          key={inv.id}
                          style={styles.inviteePill}
                          onPress={() => toggleSelectInvitee(inv)}
                        >
                          <Text style={styles.inviteePillText}>{inv.name}</Text>
                          <Ionicons name="close-circle" size={14} color="#A78BFA" />
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </View>
                )}

                {/* Tabs: Connections vs All Members */}
                <View style={styles.inviteTabSwitch}>
                  <TouchableOpacity
                    style={[styles.inviteTabBtn, inviteTab === 'connections' && styles.inviteTabBtnActive]}
                    onPress={() => setInviteTab('connections')}
                  >
                    <Text style={[styles.inviteTabText, inviteTab === 'connections' && styles.inviteTabTextActive]}>
                      Connections ({connections.length})
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.inviteTabBtn, inviteTab === 'all_members' && styles.inviteTabBtnActive]}
                    onPress={() => setInviteTab('all_members')}
                  >
                    <Text style={[styles.inviteTabText, inviteTab === 'all_members' && styles.inviteTabTextActive]}>
                      Find FORAY Members
                    </Text>
                  </TouchableOpacity>
                </View>

                {inviteTab === 'connections' ? (
                  <View style={styles.membersList}>
                    {connections.length === 0 ? (
                      <Text style={styles.emptyNotice}>No connections yet. Tap "Find FORAY Members" to invite anyone!</Text>
                    ) : (
                      connections.map((conn) => {
                        const partner = conn.partner || conn.user || conn;
                        const name = partner.full_name || partner.username || 'Friend';
                        const isInvited = selectedInvitees.some((p) => p.id === partner.id);
                        return (
                          <TouchableOpacity
                            key={partner.id}
                            style={[styles.memberRow, isInvited && styles.memberRowActive]}
                            onPress={() => toggleSelectInvitee({ id: partner.id, name, avatarUrl: partner.avatar_url })}
                            activeOpacity={0.8}
                          >
                            <Image
                              source={{ uri: partner.avatar_url || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100' }}
                              style={styles.memberAvatar}
                            />
                            <View style={{ flex: 1 }}>
                              <Text style={styles.memberName}>{name}</Text>
                              <Text style={styles.memberBio}>{partner.username ? `@${partner.username}` : 'Connection'}</Text>
                            </View>
                            <Ionicons
                              name={isInvited ? 'checkmark-circle' : 'add-circle-outline'}
                              size={22}
                              color={isInvited ? '#A78BFA' : '#6B7280'}
                            />
                          </TouchableOpacity>
                        );
                      })
                    )}
                  </View>
                ) : (
                  <View style={styles.allMembersBlock}>
                    <View style={styles.searchBar}>
                      <Ionicons name="search" size={18} color="#9CA3AF" style={{ marginRight: 8 }} />
                      <TextInput
                        style={styles.searchInput}
                        placeholder="Search any FORAY member by name or @handle…"
                        placeholderTextColor="#6B7280"
                        value={memberSearchQuery}
                        onChangeText={handleSearchMembers}
                      />
                    </View>

                    {isSearchingMembers && <ActivityIndicator size="small" color="#A78BFA" style={{ marginVertical: 10 }} />}

                    <View style={styles.membersList}>
                      {searchedMembers.map((m) => {
                        const name = m.first_name || m.username || 'Member';
                        const isInvited = selectedInvitees.some((p) => p.id === m.id);
                        return (
                          <TouchableOpacity
                            key={m.id}
                            style={[styles.memberRow, isInvited && styles.memberRowActive]}
                            onPress={() => toggleSelectInvitee({ id: m.id, name, avatarUrl: m.avatar_url })}
                            activeOpacity={0.8}
                          >
                            <Image
                              source={{ uri: m.avatar_url || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100' }}
                              style={styles.memberAvatar}
                            />
                            <View style={{ flex: 1 }}>
                              <Text style={styles.memberName}>{name}</Text>
                              <Text style={styles.memberBio}>@{m.username || 'user'} · {m.city || 'Bengaluru'}</Text>
                            </View>
                            <Ionicons
                              name={isInvited ? 'checkmark-circle' : 'add-circle-outline'}
                              size={22}
                              color={isInvited ? '#A78BFA' : '#6B7280'}
                            />
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                )}
              </View>
            )}

            {/* ── STEP 5: SETTINGS ── */}
            {currentStep === 5 && (
              <View style={styles.stepBlock}>
                <Text style={styles.stepHeading}>Participation & Settings</Text>
                <Text style={styles.stepSubtitle}>
                  Configure joining permissions, capacity, and contribution notes.
                </Text>

                <Text style={styles.subHeading}>Joining Permissions</Text>
                <View style={styles.joiningTabsRow}>
                  {[
                    { id: 'open', label: 'Open', desc: 'Direct join' },
                    { id: 'approval', label: 'Approval Required', desc: 'Host confirms' },
                    { id: 'invite_only', label: 'Invite Only', desc: 'Private list' },
                  ].map((item) => {
                    const isSelected = joiningMode === item.id;
                    return (
                      <TouchableOpacity
                        key={item.id}
                        style={[styles.joiningCard, isSelected && styles.joiningCardActive]}
                        onPress={() => setJoiningMode(item.id as any)}
                        activeOpacity={0.8}
                      >
                        <Text style={[styles.joiningCardTitle, isSelected && styles.joiningCardTitleActive]}>
                          {item.label}
                        </Text>
                        <Text style={styles.joiningCardDesc}>{item.desc}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Capacity */}
                <Text style={styles.subHeading}>Max Group Size</Text>
                <View style={styles.capacityRow}>
                  {[4, 6, 8, 12, 16].map((num) => {
                    const isSelected = maxGroupSize === num;
                    return (
                      <TouchableOpacity
                        key={num}
                        style={[styles.capacityChip, isSelected && styles.capacityChipActive]}
                        onPress={() => setMaxGroupSize(num)}
                        activeOpacity={0.75}
                      >
                        <Text style={[styles.capacityChipText, isSelected && styles.capacityChipTextActive]}>
                          {num}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                  <TouchableOpacity
                    style={[styles.capacityChip, maxGroupSize === null && styles.capacityChipActive]}
                    onPress={() => setMaxGroupSize(null)}
                    activeOpacity={0.75}
                  >
                    <Text style={[styles.capacityChipText, maxGroupSize === null && styles.capacityChipTextActive]}>
                      No limit
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Cost Share Note */}
                <View style={styles.toggleRowCard}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.toggleRowTitle}>Estimated Contribution / Cost Share</Text>
                    <Text style={styles.toggleRowDesc}>Tell invitees if expenses will be split</Text>
                  </View>
                  <Switch
                    value={hasCost}
                    onValueChange={setHasCost}
                    trackColor={{ false: '#292D32', true: '#A78BFA' }}
                    thumbColor="#FFFFFF"
                  />
                </View>

                {hasCost && (
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. Approx ₹350 per person, split equally"
                    placeholderTextColor="#6B7280"
                    value={costDescription}
                    onChangeText={setCostDescription}
                  />
                )}
              </View>
            )}

            {/* ── STEP 6: REVIEW & PUBLISH ── */}
            {currentStep === 6 && (
              <View style={styles.stepBlock}>
                <Text style={styles.stepHeading}>Review group plan</Text>
                <Text style={styles.stepSubtitle}>
                  Double-check all details before sending out invitations.
                </Text>

                <View style={styles.reviewCard}>
                  {coverPhoto && <Image source={{ uri: coverPhoto }} style={styles.reviewThumb} />}
                  <View style={styles.reviewBody}>
                    <Text style={styles.reviewCategory}>{selectedCategory.label} · Group Plan</Text>
                    <Text style={styles.reviewTitle}>{title || 'Untitled Plan'}</Text>
                    {description ? <Text style={styles.reviewDesc}>{description}</Text> : null}

                    <View style={styles.reviewDivider} />

                    <View style={styles.reviewRow}>
                      <Ionicons name="calendar-outline" size={16} color="#A78BFA" />
                      <Text style={styles.reviewRowText}>
                        {planDate.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })} ·{' '}
                        {isFlexibleTiming ? `Flexible (${timingNotes})` : `${startHour > 12 ? startHour - 12 : startHour}:${startMinute.toString().padStart(2, '0')} ${startHour >= 12 ? 'PM' : 'AM'}`}
                      </Text>
                    </View>

                    <View style={styles.reviewRow}>
                      <Ionicons name="location-outline" size={16} color="#A78BFA" />
                      <Text style={styles.reviewRowText}>{getResolvedLocation()}</Text>
                    </View>

                    <View style={styles.reviewRow}>
                      <Ionicons name="people-outline" size={16} color="#A78BFA" />
                      <Text style={styles.reviewRowText}>
                        {selectedInvitees.length} invited · {maxGroupSize ? `${maxGroupSize} spots max` : 'Open capacity'}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>
            )}
          </ScrollView>

          {/* Sticky Bottom Bar */}
          <View style={styles.bottomBar}>
            {currentStep > 1 && (
              <TouchableOpacity style={styles.backStepBtn} onPress={handlePrevStep} disabled={isSubmitting}>
                <Ionicons name="chevron-back" size={18} color="#D1D5DB" />
                <Text style={styles.backStepBtnText}>Back</Text>
              </TouchableOpacity>
            )}

            {currentStep < totalSteps ? (
              <TouchableOpacity style={styles.continueBtn} onPress={handleNextStep} activeOpacity={0.85}>
                <Text style={styles.continueBtnText}>Continue</Text>
                <Ionicons name="arrow-forward" size={18} color="#0B0E14" />
              </TouchableOpacity>
            ) : (
              <TouchableOpacity style={styles.publishBtn} onPress={handlePublish} disabled={isSubmitting} activeOpacity={0.85}>
                {isSubmitting ? (
                  <ActivityIndicator size="small" color="#0B0E14" />
                ) : (
                  <>
                    <Ionicons name="checkmark-circle" size={19} color="#0B0E14" />
                    <Text style={styles.publishBtnText}>Publish Group Plan</Text>
                  </>
                )}
              </TouchableOpacity>
            )}
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B0E14',
  },
  keyboardContainer: {
    flex: 1,
  },
  progressRow: {
    flexDirection: 'row',
    gap: 4,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  progressBar: {
    flex: 1,
    height: 3,
    borderRadius: 2,
    backgroundColor: '#1E232B',
  },
  progressBarActive: {
    backgroundColor: '#A78BFA',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.06)',
  },
  navBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#16191D',
    borderWidth: 1,
    borderColor: '#292D32',
  },
  headerTitleWrap: {
    alignItems: 'center',
  },
  stepTag: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    color: '#A78BFA',
    letterSpacing: 0.8,
  },
  headerTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    color: '#FFFFFF',
    marginTop: 1,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
    marginHorizontal: 16,
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
  },
  errorText: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    color: '#EF4444',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  stepBlock: {
    marginBottom: 10,
  },
  stepHeading: {
    fontFamily: FontFamily.bold,
    fontSize: 20,
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  stepSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#9CA3AF',
    marginTop: 4,
    marginBottom: 16,
    lineHeight: 18,
  },
  subHeading: {
    fontFamily: FontFamily.bold,
    fontSize: 13.5,
    color: '#FFFFFF',
    marginTop: 14,
    marginBottom: 8,
  },
  coverBox: {
    height: 140,
    backgroundColor: '#16191D',
    borderRadius: 14,
    overflow: 'hidden',
    position: 'relative',
    marginBottom: 16,
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  coverOverlay: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.75)',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  coverOverlayText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#FFFFFF',
  },
  inputGroup: {
    marginBottom: 14,
  },
  inputLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#E5E7EB',
    marginBottom: 6,
  },
  textInput: {
    backgroundColor: '#16191D',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#292D32',
    paddingHorizontal: 14,
    height: 46,
    color: '#FFFFFF',
    fontFamily: FontFamily.regular,
    fontSize: 14,
  },
  textArea: {
    height: 80,
    paddingTop: 12,
  },
  catRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  catCard: {
    backgroundColor: '#16191D',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#292D32',
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 84,
  },
  catCardActive: {
    borderColor: '#A78BFA',
    backgroundColor: 'rgba(167, 139, 250, 0.1)',
  },
  catLabel: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#9CA3AF',
  },
  catLabelActive: {
    color: '#A78BFA',
    fontFamily: FontFamily.bold,
  },
  dateSelectorRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  dateChip: {
    backgroundColor: '#16191D',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#292D32',
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: 'center',
    minWidth: 72,
  },
  dateChipActive: {
    borderColor: '#A78BFA',
    backgroundColor: 'rgba(167, 139, 250, 0.12)',
  },
  dateChipDay: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    color: '#9CA3AF',
  },
  dateChipDayActive: {
    color: '#A78BFA',
  },
  dateChipNum: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#D1D5DB',
    marginTop: 2,
  },
  dateChipNumActive: {
    color: '#FFFFFF',
    fontFamily: FontFamily.bold,
  },
  toggleRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#16191D',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#292D32',
    padding: 14,
    marginBottom: 12,
  },
  toggleRowTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
    color: '#FFFFFF',
  },
  toggleRowDesc: {
    fontFamily: FontFamily.regular,
    fontSize: 11.5,
    color: '#9CA3AF',
    marginTop: 2,
  },
  hourChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  hourChip: {
    backgroundColor: '#16191D',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#292D32',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  hourChipActive: {
    borderColor: '#A78BFA',
    backgroundColor: 'rgba(167, 139, 250, 0.12)',
  },
  hourChipText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#9CA3AF',
  },
  hourChipTextActive: {
    fontFamily: FontFamily.bold,
    color: '#A78BFA',
  },
  durationRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  durationChip: {
    backgroundColor: '#16191D',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#292D32',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  durationChipActive: {
    borderColor: '#A78BFA',
    backgroundColor: 'rgba(167, 139, 250, 0.12)',
  },
  durationChipText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#9CA3AF',
  },
  durationChipTextActive: {
    fontFamily: FontFamily.bold,
    color: '#A78BFA',
  },
  modeTabsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  modeTab: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#16191D',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#292D32',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  modeTabActive: {
    backgroundColor: '#A78BFA',
    borderColor: '#A78BFA',
  },
  modeTabText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#D1D5DB',
  },
  modeTabTextActive: {
    fontFamily: FontFamily.bold,
    color: '#0B0E14',
  },
  venuesList: {
    gap: 10,
  },
  venueCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#16191D',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#292D32',
    padding: 12,
  },
  venueCardActive: {
    borderColor: '#A78BFA',
    backgroundColor: 'rgba(167, 139, 250, 0.08)',
  },
  venueThumb: {
    width: 56,
    height: 56,
    borderRadius: 10,
    marginRight: 12,
  },
  venueName: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
    color: '#FFFFFF',
  },
  venueAddress: {
    fontFamily: FontFamily.regular,
    fontSize: 11.5,
    color: '#9CA3AF',
    marginTop: 2,
  },
  searchBlock: {
    gap: 8,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#16191D',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#292D32',
    paddingHorizontal: 12,
    height: 44,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 13.5,
    color: '#FFFFFF',
  },
  searchBtn: {
    backgroundColor: '#A78BFA',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  searchBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    color: '#0B0E14',
  },
  searchResItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#16191D',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#292D32',
    padding: 12,
  },
  searchResItemActive: {
    borderColor: '#A78BFA',
    backgroundColor: 'rgba(167, 139, 250, 0.08)',
  },
  searchResText: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    color: '#D1D5DB',
  },
  mapContainer: {
    marginBottom: 14,
  },
  mapFrame: {
    height: 180,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#292D32',
    overflow: 'hidden',
    position: 'relative',
    marginBottom: 8,
  },
  mapPinIcon: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    marginLeft: -15,
    marginTop: -30,
  },
  mapAddrSummary: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#9CA3AF',
  },
  customBox: {
    gap: 8,
  },
  tbdCard: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#16191D',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#292D32',
    padding: 24,
    gap: 8,
  },
  tbdTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: '#FFFFFF',
  },
  tbdDesc: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#9CA3AF',
    textAlign: 'center',
    lineHeight: 17,
  },
  shareLinkCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#16191D',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(167, 139, 250, 0.3)',
    padding: 14,
    marginBottom: 14,
  },
  shareIconBox: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(167, 139, 250, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  shareTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
    color: '#FFFFFF',
  },
  shareSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 11.5,
    color: '#9CA3AF',
    marginTop: 2,
  },
  selectedInviteesWrap: {
    marginBottom: 12,
  },
  selectedCountText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    color: '#A78BFA',
    marginBottom: 6,
  },
  selectedPillsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  inviteePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#16191D',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#A78BFA',
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  inviteePillText: {
    fontFamily: FontFamily.medium,
    fontSize: 11.5,
    color: '#FFFFFF',
  },
  inviteTabSwitch: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  inviteTabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#16191D',
    borderWidth: 1,
    borderColor: '#292D32',
    alignItems: 'center',
  },
  inviteTabBtnActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  inviteTabText: {
    fontFamily: FontFamily.medium,
    fontSize: 11.5,
    color: '#9CA3AF',
  },
  inviteTabTextActive: {
    fontFamily: FontFamily.bold,
    color: '#0B0E14',
  },
  membersList: {
    gap: 8,
  },
  allMembersBlock: {
    gap: 8,
  },
  emptyNotice: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#6B7280',
    textAlign: 'center',
    paddingVertical: 14,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#16191D',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#292D32',
    padding: 10,
  },
  memberRowActive: {
    borderColor: '#A78BFA',
    backgroundColor: 'rgba(167, 139, 250, 0.08)',
  },
  memberAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 10,
  },
  memberName: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    color: '#FFFFFF',
  },
  memberBio: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#9CA3AF',
    marginTop: 1,
  },
  joiningTabsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  joiningCard: {
    flex: 1,
    backgroundColor: '#16191D',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#292D32',
    padding: 10,
    alignItems: 'center',
  },
  joiningCardActive: {
    borderColor: '#A78BFA',
    backgroundColor: 'rgba(167, 139, 250, 0.1)',
  },
  joiningCardTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 11.5,
    color: '#D1D5DB',
  },
  joiningCardTitleActive: {
    color: '#A78BFA',
  },
  joiningCardDesc: {
    fontFamily: FontFamily.regular,
    fontSize: 10,
    color: '#6B7280',
    marginTop: 2,
  },
  capacityRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  capacityChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#16191D',
    borderWidth: 1,
    borderColor: '#292D32',
  },
  capacityChipActive: {
    borderColor: '#A78BFA',
    backgroundColor: 'rgba(167, 139, 250, 0.12)',
  },
  capacityChipText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#9CA3AF',
  },
  capacityChipTextActive: {
    fontFamily: FontFamily.bold,
    color: '#A78BFA',
  },
  reviewCard: {
    backgroundColor: '#16191D',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#292D32',
    overflow: 'hidden',
    marginTop: 14,
  },
  reviewThumb: {
    width: '100%',
    height: 120,
  },
  reviewBody: {
    padding: 14,
  },
  reviewCategory: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
    color: '#A78BFA',
    marginBottom: 4,
  },
  reviewTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 17,
    color: '#FFFFFF',
  },
  reviewDesc: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#9CA3AF',
    marginTop: 4,
    lineHeight: 16,
  },
  reviewDivider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    marginVertical: 10,
  },
  reviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  reviewRowText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#D1D5DB',
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
    backgroundColor: '#0B0E14',
  },
  backStepBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: '#16191D',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#292D32',
    height: 48,
    paddingHorizontal: 16,
  },
  backStepBtnText: {
    fontFamily: FontFamily.medium,
    fontSize: 14,
    color: '#D1D5DB',
  },
  continueBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#A78BFA',
    borderRadius: 14,
    height: 48,
  },
  continueBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 14.5,
    color: '#0B0E14',
  },
  publishBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#A78BFA',
    borderRadius: 14,
    height: 48,
  },
  publishBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: '#0B0E14',
  },
});


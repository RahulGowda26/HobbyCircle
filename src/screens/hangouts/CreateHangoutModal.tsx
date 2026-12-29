// src/screens/hangouts/CreateHangoutModal.tsx
// FORAY — Create Hangout Guided Experience
// Dedicated experience for casual social meetups, cafe visits, park outings, dinners & movie plans.
// Full freedom in scheduling, locations, and inviting any FORAY user.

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
import { POPULAR_HANGOUT_SPOTS, ForayVenue } from '../../constants/forayVenues';
import { NativeMapLibreView } from '../../components/maps/NativeMapLibreView';
import { AppAlert } from '../../components/ui';

interface CreateHangoutModalProps {
  visible: boolean;
  currentUserId: string;
  onClose: () => void;
  onCreated: (plan: FriendPlan) => void;
}

const HANGOUT_CATEGORIES = [
  { id: 'cafe', label: 'Cafe & Coffee', icon: 'cafe-outline', desc: 'Coffee, work, or casual chatter' },
  { id: 'food', label: 'Dinner / Food', icon: 'restaurant-outline', desc: 'Dining out, street food, brunch' },
  { id: 'movie', label: 'Movie & Shows', icon: 'film-outline', desc: 'Cinema, screenings, theater' },
  { id: 'park', label: 'Park & Outdoors', icon: 'leaf-outline', desc: 'Relaxing walk, picnic, nature' },
  { id: 'board_games', label: 'Board Games', icon: 'game-controller-outline', desc: 'Board game cafes & trivia' },
  { id: 'city_explore', label: 'City Exploration', icon: 'compass-outline', desc: 'Hidden spots, photo walks' },
  { id: 'shopping', label: 'Shopping & Flea', icon: 'bag-handle-outline', desc: 'Markets, bookstores, malls' },
  { id: 'drinks', label: 'Evening & Social', icon: 'wine-outline', desc: 'Casual evening meetups' },
  { id: 'custom', label: 'Custom Meetup', icon: 'sparkles-outline', desc: 'Any informal plan' },
];

const TIME_WINDOWS = [
  { id: 'morning', label: 'Morning', time: '8:30 AM – 11:30 AM' },
  { id: 'noon', label: 'Afternoon / Lunch', time: '12:30 PM – 3:30 PM' },
  { id: 'evening', label: 'Evening', time: '5:00 PM – 8:30 PM' },
  { id: 'night', label: 'Dinner & Night', time: '8:30 PM – 11:30 PM' },
  { id: 'tbd', label: 'Decide in chat', time: 'Time undecided' },
];

export function CreateHangoutModal({
  visible,
  currentUserId,
  onClose,
  onCreated,
}: CreateHangoutModalProps) {
  const [currentStep, setCurrentStep] = useState(1);
  const totalSteps = 5;

  // Step 1: Details
  const [title, setTitle] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(HANGOUT_CATEGORIES[0]);
  const [customCategoryText, setCustomCategoryText] = useState('');
  const [description, setDescription] = useState('');
  const [coverPhoto, setCoverPhoto] = useState<string | null>(
    'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&w=800&q=80'
  );

  // Step 2: Date & Time
  const [hangoutDate, setHangoutDate] = useState<Date>(() => {
    const d = new Date(Date.now() + 24 * 3600 * 1000);
    d.setHours(18, 0, 0, 0);
    return d;
  });
  const [isFlexibleTime, setIsFlexibleTime] = useState(false);
  const [selectedWindow, setSelectedWindow] = useState('evening');
  const [timingNotes, setTimingNotes] = useState('Decide exact time once group gathers');
  const [startHour, setStartHour] = useState(18);
  const [startMinute, setStartMinute] = useState(0);

  // Step 3: Location Freedom
  const [locationTab, setLocationTab] = useState<'spots' | 'search' | 'map' | 'custom' | 'tbd'>('spots');
  const [selectedSpot, setSelectedSpot] = useState<ForayVenue | null>(POPULAR_HANGOUT_SPOTS[0]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<{ address: string; lat: number; lng: number }[]>([]);
  const [selectedSearchResult, setSelectedSearchResult] = useState<{ address: string; lat: number; lng: number } | null>(null);
  const [isSearchingGeocode, setIsSearchingGeocode] = useState(false);
  const [mapCoords, setMapCoords] = useState<[number, number]>([77.6418, 12.9716]); // [lng, lat]
  const [mapAddress, setMapAddress] = useState('12th Main Indiranagar, Bengaluru');
  const [customSpotName, setCustomSpotName] = useState('Third Wave Coffee, Indiranagar');
  const [customLandmark, setCustomLandmark] = useState('');

  // Step 4: Invite People (Connections + Search ANY FORAY member)
  const [inviteTab, setInviteTab] = useState<'connections' | 'all_members'>('connections');
  const [connections, setConnections] = useState<any[]>([]);
  const [memberSearchQuery, setMemberSearchQuery] = useState('');
  const [searchedMembers, setSearchedMembers] = useState<any[]>([]);
  const [isSearchingMembers, setIsSearchingMembers] = useState(false);
  const [selectedInvitees, setSelectedInvitees] = useState<{ id: string; name: string; avatarUrl?: string }[]>([]);

  // Step 5: Participation & Review
  const [joiningMode, setJoiningMode] = useState<'open' | 'approval' | 'invite_only'>('open');
  const [maxCapacity, setMaxCapacity] = useState<number | null>(null);
  const [capacityInput, setCapacityInput] = useState('8');
  const [hasCost, setHasCost] = useState(false);
  const [costDescription, setCostDescription] = useState('Split food & drinks bill equally');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Load connections
  useEffect(() => {
    if (!currentUserId) return;
    ConnectionService.getAcceptedConnections(currentUserId)
      .then((conns) => setConnections(conns || []))
      .catch(() => {});
  }, [currentUserId]);

  // Search ANY FORAY member from profiles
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

  // Search geocode
  const handleSearchLocation = async () => {
    if (!searchQuery.trim()) return;
    setIsSearchingGeocode(true);
    try {
      const res = await Location.geocodeAsync(searchQuery.trim());
      if (res && res.length > 0) {
        const mapped = await Promise.all(
          res.slice(0, 4).map(async (r) => {
            let addr = searchQuery.trim();
            try {
              const rev = await Location.reverseGeocodeAsync({ latitude: r.latitude, longitude: r.longitude });
              if (rev && rev[0]) {
                const item = rev[0];
                addr = [item.name, item.street, item.subregion || item.city, item.region].filter(Boolean).join(', ');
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

  // Pick cover
  const handlePickCover = async () => {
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

  // Share invitation link
  const handleShareLink = async () => {
    try {
      await Share.share({
        message: `Join our hangout: "${title || 'Casual Meetup'}" on FORAY! Tap the link to RSVP: https://foray.app/hangout/${Date.now()}`,
      });
    } catch {}
  };

  const getResolvedLocation = useCallback(() => {
    switch (locationTab) {
      case 'spots':
        return selectedSpot ? `${selectedSpot.name} (${selectedSpot.address})` : 'Popular Hangout Spot';
      case 'search':
        return selectedSearchResult ? selectedSearchResult.address : searchQuery || 'Searched Location';
      case 'map':
        return mapAddress;
      case 'custom':
        return customSpotName ? `${customSpotName}${customLandmark ? ` (Near ${customLandmark})` : ''}` : 'Custom Meeting Point';
      case 'tbd':
        return 'To be decided with group in chat';
    }
  }, [locationTab, selectedSpot, selectedSearchResult, searchQuery, mapAddress, customSpotName, customLandmark]);

  const handleNextStep = () => {
    setErrorMsg(null);
    if (currentStep === 1 && !title.trim()) {
      setErrorMsg('Please enter a hangout title.');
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

      const effectiveDateStr = hangoutDate.toLocaleDateString('en-GB', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });

      const timeDisplay = isFlexibleTime
        ? `Flexible (${TIME_WINDOWS.find((w) => w.id === selectedWindow)?.label || 'Window'})`
        : `${startHour > 12 ? startHour - 12 : startHour}:${startMinute.toString().padStart(2, '0')} ${startHour >= 12 ? 'PM' : 'AM'}`;

      const resolvedLoc = getResolvedLocation();

      const created = await friendPlanService.createPlan({
        creatorId: currentUserId,
        activityName: title.trim(),
        activityCategory: 'Hangout',
        description: description.trim() || undefined,
        dateStr: effectiveDateStr,
        timeStr: timeDisplay,
        venueName: resolvedLoc,
        venueAddress: resolvedLoc,
        heroImageUrl: coverPhoto || undefined,
        maxCapacity: maxCapacity || undefined,
        message: hasCost ? `Cost note: ${costDescription}` : undefined,
        privacy: joiningMode === 'invite_only' ? 'friends' : 'public',
        participationType: 'group',
        tags: ['Hangout', selectedCategory.label],
        inviteeIds: selectedInvitees.map((inv) => inv.id),
        attendees: [
          { id: currentUserId, name: 'You (Host)', status: 'going' },
          ...selectedInvitees.map((inv) => ({
            id: inv.id,
            name: inv.name,
            avatarUrl: inv.avatarUrl,
            status: 'maybe' as const,
          })),
        ],
      });

      // Seed invitations for all invitees so it appears in their app
      for (const inv of selectedInvitees) {
        if (inv.id !== currentUserId) {
          try {
            await friendPlanService.createPlan({
              creatorId: inv.id,
              activityName: title.trim(),
              activityCategory: 'Hangout',
              description: description.trim() || undefined,
              dateStr: effectiveDateStr,
              timeStr: timeDisplay,
              venueName: resolvedLoc,
              venueAddress: resolvedLoc,
              heroImageUrl: coverPhoto || undefined,
              privacy: 'friends',
              participationType: 'group',
              tags: ['Hangout', selectedCategory.label],
              attendees: created.attendees,
            });
          } catch {}
        }
      }

      onCreated(created);
      onClose();
    } catch (err: any) {
      console.warn('[CreateHangout] publish error:', err);
      setErrorMsg('Could not publish hangout. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const stepTitles = [
    'Hangout Details',
    'Date & Time',
    'Location & Spot',
    'Invite People',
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
            {/* ── STEP 1: HANGOUT DETAILS ── */}
            {currentStep === 1 && (
              <View style={styles.stepBlock}>
                <Text style={styles.stepHeading}>Plan a casual hangout</Text>
                <Text style={styles.stepSubtitle}>
                  Organize an informal meetup with friends or other FORAY members at a cafe, park, restaurant or outing.
                </Text>

                {/* Cover Photo */}
                <TouchableOpacity style={styles.coverBox} onPress={handlePickCover} activeOpacity={0.8}>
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
                    Hangout Title <Text style={{ color: '#FB7185' }}>*</Text>
                  </Text>
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. Sunday Coffee & Catchup, Movie Night"
                    placeholderTextColor="#6B7280"
                    value={title}
                    onChangeText={setTitle}
                  />
                </View>

                {/* Category Picker */}
                <Text style={styles.subHeading}>Category & Vibe</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.catRow}>
                  {HANGOUT_CATEGORIES.map((cat) => {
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
                          size={22}
                          color={isSelected ? '#FB7185' : '#9CA3AF'}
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
                  <Text style={styles.inputLabel}>Description & Vibe (Optional)</Text>
                  <TextInput
                    style={[styles.textInput, styles.textArea]}
                    placeholder="e.g. Relaxed coffee chat and discussing weekend projects. Everyone welcome!"
                    placeholderTextColor="#6B7280"
                    value={description}
                    onChangeText={setDescription}
                    multiline
                    numberOfLines={3}
                  />
                </View>
              </View>
            )}

            {/* ── STEP 2: DATE & TIME ── */}
            {currentStep === 2 && (
              <View style={styles.stepBlock}>
                <Text style={styles.stepHeading}>When are you hanging out?</Text>
                <Text style={styles.stepSubtitle}>
                  Choose any date and set an exact start time or a flexible time window.
                </Text>

                {/* Quick Date Chips */}
                <Text style={styles.subHeading}>Date</Text>
                <View style={styles.dateSelectorRow}>
                  {[0, 1, 2, 5, 7].map((offset) => {
                    const d = new Date(Date.now() + offset * 86400000);
                    const isSelected =
                      hangoutDate.getDate() === d.getDate() && hangoutDate.getMonth() === d.getMonth();
                    const dayLabel =
                      offset === 0 ? 'Today' : offset === 1 ? 'Tomorrow' : d.toLocaleDateString('en-US', { weekday: 'short' });
                    return (
                      <TouchableOpacity
                        key={offset}
                        style={[styles.dateChip, isSelected && styles.dateChipActive]}
                        onPress={() => {
                          const updated = new Date(d);
                          updated.setHours(startHour, startMinute, 0, 0);
                          setHangoutDate(updated);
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
                    <Text style={styles.toggleRowTitle}>Flexible / Decided in Chat</Text>
                    <Text style={styles.toggleRowDesc}>Set an expected window if exact timing is flexible</Text>
                  </View>
                  <Switch
                    value={isFlexibleTime}
                    onValueChange={setIsFlexibleTime}
                    trackColor={{ false: '#292D32', true: '#FB7185' }}
                    thumbColor="#FFFFFF"
                  />
                </View>

                {isFlexibleTime ? (
                  <View style={styles.windowContainer}>
                    <Text style={styles.subHeading}>Expected Window</Text>
                    <View style={styles.windowChipsRow}>
                      {TIME_WINDOWS.map((win) => {
                        const isSelected = selectedWindow === win.id;
                        return (
                          <TouchableOpacity
                            key={win.id}
                            style={[styles.windowChip, isSelected && styles.windowChipActive]}
                            onPress={() => setSelectedWindow(win.id)}
                            activeOpacity={0.75}
                          >
                            <Text style={[styles.windowChipTitle, isSelected && styles.windowChipTitleActive]}>
                              {win.label}
                            </Text>
                            <Text style={styles.windowChipSub}>{win.time}</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                ) : (
                  <>
                    <Text style={styles.subHeading}>Start Time</Text>
                    <View style={styles.hourChipsRow}>
                      {[10, 12, 14, 16, 17, 18, 19, 20, 21].map((h) => {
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
                  </>
                )}
              </View>
            )}

            {/* ── STEP 3: LOCATION & SPOT ── */}
            {currentStep === 3 && (
              <View style={styles.stepBlock}>
                <Text style={styles.stepHeading}>Where are you meeting?</Text>
                <Text style={styles.stepSubtitle}>
                  Search any cafe, restaurant, park, pick on an interactive map, or enter custom arrival notes.
                </Text>

                {/* Location Tabs */}
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.modeTabsRow}>
                  {[
                    { id: 'spots', label: 'Popular Spots', icon: 'star' },
                    { id: 'search', label: 'Search Location', icon: 'search' },
                    { id: 'map', label: 'Pick on Map', icon: 'map' },
                    { id: 'custom', label: 'Custom Spot', icon: 'pin' },
                    { id: 'tbd', label: 'Decide Later (TBD)', icon: 'chatbubbles' },
                  ].map((tab) => {
                    const isSelected = locationTab === tab.id;
                    return (
                      <TouchableOpacity
                        key={tab.id}
                        style={[styles.modeTab, isSelected && styles.modeTabActive]}
                        onPress={() => setLocationTab(tab.id as any)}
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

                {/* Popular spots */}
                {locationTab === 'spots' && (
                  <View style={styles.spotsList}>
                    {POPULAR_HANGOUT_SPOTS.map((spot) => {
                      const isSelected = selectedSpot?.id === spot.id;
                      return (
                        <TouchableOpacity
                          key={spot.id}
                          style={[styles.spotCard, isSelected && styles.spotCardActive]}
                          onPress={() => setSelectedSpot(spot)}
                          activeOpacity={0.8}
                        >
                          <Image source={{ uri: spot.imageUrl }} style={styles.spotThumb} />
                          <View style={{ flex: 1 }}>
                            <Text style={styles.spotName}>{spot.name}</Text>
                            <Text style={styles.spotAddress}>{spot.address}</Text>
                            <Text style={styles.spotCategory}>{spot.category}</Text>
                          </View>
                          {isSelected && <Ionicons name="checkmark-circle" size={20} color="#FB7185" />}
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}

                {/* Search Any Location */}
                {locationTab === 'search' && (
                  <View style={styles.searchBlock}>
                    <View style={styles.searchBar}>
                      <Ionicons name="search" size={18} color="#9CA3AF" style={{ marginRight: 8 }} />
                      <TextInput
                        style={styles.searchInput}
                        placeholder="Search cafe, landmark or address…"
                        placeholderTextColor="#6B7280"
                        value={searchQuery}
                        onChangeText={setSearchQuery}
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
                          <Ionicons name="location-outline" size={17} color="#FB7185" style={{ marginRight: 8 }} />
                          <Text style={styles.searchResText}>{res.address}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}

                {/* Interactive Map */}
                {locationTab === 'map' && (
                  <View style={styles.mapContainer}>
                    <View style={styles.mapFrame}>
                      <NativeMapLibreView
                        style={StyleSheet.absoluteFill}
                        centerCoordinates={mapCoords}
                        zoomLevel={14}
                        onMapPress={async (coords) => {
                          setMapCoords(coords);
                          try {
                            const rev = await Location.reverseGeocodeAsync({ latitude: coords[1], longitude: coords[0] });
                            if (rev && rev[0]) {
                              const it = rev[0];
                              setMapAddress([it.name, it.street, it.city].filter(Boolean).join(', '));
                            }
                          } catch {}
                        }}
                        showControls={false}
                        showLayerToggle={false}
                      />
                      <View style={styles.mapPinIcon} pointerEvents="none">
                        <Ionicons name="location" size={30} color="#FB7185" />
                      </View>
                    </View>
                    <Text style={styles.mapAddrSummary}>Pin: {mapAddress}</Text>
                  </View>
                )}

                {/* Custom */}
                {locationTab === 'custom' && (
                  <View style={styles.customBox}>
                    <View style={styles.inputGroup}>
                      <Text style={styles.inputLabel}>Spot / Meeting Place Name</Text>
                      <TextInput
                        style={styles.textInput}
                        placeholder="e.g. Third Wave Coffee Outdoor Patio"
                        placeholderTextColor="#6B7280"
                        value={customSpotName}
                        onChangeText={setCustomSpotName}
                      />
                    </View>
                    <View style={styles.inputGroup}>
                      <Text style={styles.inputLabel}>Landmark / Arrival Instructions</Text>
                      <TextInput
                        style={styles.textInput}
                        placeholder="e.g. Corner table near the bookshelf"
                        placeholderTextColor="#6B7280"
                        value={customLandmark}
                        onChangeText={setCustomLandmark}
                      />
                    </View>
                  </View>
                )}

                {/* TBD */}
                {locationTab === 'tbd' && (
                  <View style={styles.tbdCard}>
                    <Ionicons name="chatbubbles" size={24} color="#FB7185" />
                    <Text style={styles.tbdTitle}>Decide with Group</Text>
                    <Text style={styles.tbdDesc}>
                      The hangout will be marked as "Location TBD". You can discuss and finalize the place in the group chat.
                    </Text>
                  </View>
                )}
              </View>
            )}

            {/* ── STEP 4: INVITE PEOPLE ── */}
            {currentStep === 4 && (
              <View style={styles.stepBlock}>
                <Text style={styles.stepHeading}>Invite anyone to join</Text>
                <Text style={styles.stepSubtitle}>
                  Invite your friends, search ANY FORAY member, or generate a shareable link.
                </Text>

                {/* Native Share Link Trigger */}
                <TouchableOpacity style={styles.shareLinkCard} onPress={handleShareLink} activeOpacity={0.8}>
                  <View style={styles.shareIconBox}>
                    <Ionicons name="share-social" size={20} color="#FB7185" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.shareTitle}>Share Invitation Link</Text>
                    <Text style={styles.shareSubtitle}>Send link via WhatsApp, Instagram or SMS</Text>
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
                          <Ionicons name="close-circle" size={14} color="#FB7185" />
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </View>
                )}

                {/* Tab switch: Connections vs Find Members */}
                <View style={styles.inviteTabSwitch}>
                  <TouchableOpacity
                    style={[styles.inviteTabBtn, inviteTab === 'connections' && styles.inviteTabBtnActive]}
                    onPress={() => setInviteTab('connections')}
                  >
                    <Text style={[styles.inviteTabText, inviteTab === 'connections' && styles.inviteTabTextActive]}>
                      Your Connections ({connections.length})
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

                {/* Connections List */}
                {inviteTab === 'connections' && (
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
                              <Text style={styles.memberBio}>{partner.username ? `@${partner.username}` : 'FORAY Member'}</Text>
                            </View>
                            <Ionicons
                              name={isInvited ? 'checkmark-circle' : 'add-circle-outline'}
                              size={22}
                              color={isInvited ? '#FB7185' : '#6B7280'}
                            />
                          </TouchableOpacity>
                        );
                      })
                    )}
                  </View>
                )}

                {/* Search ALL FORAY Members */}
                {inviteTab === 'all_members' && (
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

                    {isSearchingMembers && <ActivityIndicator size="small" color="#FB7185" style={{ marginVertical: 10 }} />}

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
                              color={isInvited ? '#FB7185' : '#6B7280'}
                            />
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                )}
              </View>
            )}

            {/* ── STEP 5: PARTICIPATION & REVIEW ── */}
            {currentStep === 5 && (
              <View style={styles.stepBlock}>
                <Text style={styles.stepHeading}>Review your hangout</Text>
                <Text style={styles.stepSubtitle}>
                  Check joining settings and double check all details before publishing.
                </Text>

                {/* Participation settings */}
                <Text style={styles.subHeading}>Joining Permission</Text>
                <View style={styles.joiningTabsRow}>
                  {[
                    { id: 'open', label: 'Open Join', desc: 'Direct joining' },
                    { id: 'approval', label: 'Approval Required', desc: 'Host confirms' },
                    { id: 'invite_only', label: 'Invite Only', desc: 'Private invite' },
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

                {/* Split Cost Note */}
                <View style={styles.toggleRowCard}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.toggleRowTitle}>Estimated Bill / Cost Share</Text>
                    <Text style={styles.toggleRowDesc}>Tell invitees if expenses or food bills will be split</Text>
                  </View>
                  <Switch
                    value={hasCost}
                    onValueChange={setHasCost}
                    trackColor={{ false: '#292D32', true: '#FB7185' }}
                    thumbColor="#FFFFFF"
                  />
                </View>

                {hasCost && (
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. Approx ₹400 each, bill will be split equally"
                    placeholderTextColor="#6B7280"
                    value={costDescription}
                    onChangeText={setCostDescription}
                  />
                )}

                {/* Review Card */}
                <View style={styles.reviewCard}>
                  {coverPhoto && <Image source={{ uri: coverPhoto }} style={styles.reviewThumb} />}
                  <View style={styles.reviewBody}>
                    <Text style={styles.reviewCategory}>{selectedCategory.label} · Hangout</Text>
                    <Text style={styles.reviewTitle}>{title || 'Untitled Hangout'}</Text>
                    {description ? <Text style={styles.reviewDesc}>{description}</Text> : null}

                    <View style={styles.reviewDivider} />

                    <View style={styles.reviewRow}>
                      <Ionicons name="calendar-outline" size={16} color="#FB7185" />
                      <Text style={styles.reviewRowText}>
                        {hangoutDate.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })} ·{' '}
                        {isFlexibleTime ? `Flexible (${TIME_WINDOWS.find((w) => w.id === selectedWindow)?.label})` : `${startHour > 12 ? startHour - 12 : startHour}:${startMinute.toString().padStart(2, '0')} ${startHour >= 12 ? 'PM' : 'AM'}`}
                      </Text>
                    </View>

                    <View style={styles.reviewRow}>
                      <Ionicons name="location-outline" size={16} color="#FB7185" />
                      <Text style={styles.reviewRowText}>{getResolvedLocation()}</Text>
                    </View>

                    <View style={styles.reviewRow}>
                      <Ionicons name="people-outline" size={16} color="#FB7185" />
                      <Text style={styles.reviewRowText}>
                        {selectedInvitees.length} invited · {joiningMode.replace('_', ' ')}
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
                    <Text style={styles.publishBtnText}>Publish Hangout</Text>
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
    backgroundColor: '#FB7185',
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
    color: '#FB7185',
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
    borderColor: '#FB7185',
    backgroundColor: 'rgba(251, 113, 133, 0.1)',
  },
  catLabel: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#9CA3AF',
  },
  catLabelActive: {
    color: '#FB7185',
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
    borderColor: '#FB7185',
    backgroundColor: 'rgba(251, 113, 133, 0.12)',
  },
  dateChipDay: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    color: '#9CA3AF',
  },
  dateChipDayActive: {
    color: '#FB7185',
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
  windowContainer: {
    marginBottom: 12,
  },
  windowChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  windowChip: {
    backgroundColor: '#16191D',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#292D32',
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  windowChipActive: {
    borderColor: '#FB7185',
    backgroundColor: 'rgba(251, 113, 133, 0.12)',
  },
  windowChipTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    color: '#D1D5DB',
  },
  windowChipTitleActive: {
    color: '#FB7185',
  },
  windowChipSub: {
    fontFamily: FontFamily.regular,
    fontSize: 10.5,
    color: '#6B7280',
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
    borderColor: '#FB7185',
    backgroundColor: 'rgba(251, 113, 133, 0.12)',
  },
  hourChipText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#9CA3AF',
  },
  hourChipTextActive: {
    fontFamily: FontFamily.bold,
    color: '#FB7185',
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
    backgroundColor: '#FB7185',
    borderColor: '#FB7185',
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
  spotsList: {
    gap: 10,
  },
  spotCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#16191D',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#292D32',
    padding: 12,
  },
  spotCardActive: {
    borderColor: '#FB7185',
    backgroundColor: 'rgba(251, 113, 133, 0.08)',
  },
  spotThumb: {
    width: 56,
    height: 56,
    borderRadius: 10,
    marginRight: 12,
  },
  spotName: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
    color: '#FFFFFF',
  },
  spotAddress: {
    fontFamily: FontFamily.regular,
    fontSize: 11.5,
    color: '#9CA3AF',
    marginTop: 2,
  },
  spotCategory: {
    fontFamily: FontFamily.medium,
    fontSize: 10.5,
    color: '#FB7185',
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
    backgroundColor: '#FB7185',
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
    borderColor: '#FB7185',
    backgroundColor: 'rgba(251, 113, 133, 0.08)',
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
    borderColor: 'rgba(251, 113, 133, 0.3)',
    padding: 14,
    marginBottom: 14,
  },
  shareIconBox: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(251, 113, 133, 0.12)',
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
    color: '#FB7185',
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
    borderColor: '#FB7185',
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
    borderColor: '#FB7185',
    backgroundColor: 'rgba(251, 113, 133, 0.08)',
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
    borderColor: '#FB7185',
    backgroundColor: 'rgba(251, 113, 133, 0.1)',
  },
  joiningCardTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 11.5,
    color: '#D1D5DB',
  },
  joiningCardTitleActive: {
    color: '#FB7185',
  },
  joiningCardDesc: {
    fontFamily: FontFamily.regular,
    fontSize: 10,
    color: '#6B7280',
    marginTop: 2,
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
    color: '#FB7185',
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
    backgroundColor: '#FB7185',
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
    backgroundColor: '#FB7185',
    borderRadius: 14,
    height: 48,
  },
  publishBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: '#0B0E14',
  },
});


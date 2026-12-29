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
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { FontFamily, Spacing } from '../../theme';
import { GlassSurface, useGlassTokens } from '../../components/ui';
import {
  CreationBottomBar,
  CreationChoicePill,
  CreationExpandableSection,
  CreationFieldLabel,
  CreationReviewRow,
  CreationScreenHeader,
  CreationSectionCard,
} from '../../components/create/CreationSharedComponents';
import type { HobbyRow, ActivitySkillLevel } from '../../types/database';
import { ActivityService } from '../../services/activity.service';
import { ProfessionalService } from '../../services/professional.service';
import { supabase } from '../../lib/supabase';
import { HobbyMappingService } from '../../services/hobby-mapping.service';
import { getDefaultHobbyPoster } from '../../constants/hobbyPosters';
import { REGISTERED_FORAY_VENUES, ForayVenue } from '../../constants/forayVenues';
import { NativeMapLibreView } from '../../components/maps/NativeMapLibreView';
import { AppleClockTimePickerModal } from '../../components/ui/AppleClockTimePickerModal';
import { AppleMonthlyCalendarView } from '../../components/ui/AppleMonthlyCalendarView';
import { ProfileService } from '../../services/profile.service';
import { serializeActivityInstructions } from '../../utils/activityInstructions';
import { serializeDraftToDbQuestions } from '../../constants/registrationTemplates';
import type { FormQuestionDraft, FormSectionMeta } from '../../utils/formEngine';
import { DynamicFormBuilder } from '../../components/forms/DynamicFormBuilder';

interface CreateActivityModalProps {
  visible: boolean;
  hobbies: HobbyRow[];
  currentUserId: string;
  onClose: () => void;
  onCreated: () => void;
}

type LocationMode = 'custom' | 'venue' | 'search' | 'map' | 'online' | 'tbd';
type JoinMode = 'instant' | 'approval';
type LimitMode = 'preset' | 'custom' | 'no_limit';

const PLAYERS_OPTIONS = [4, 6, 8, 10, 12, 16];
const DURATION_PRESETS = [
  { label: '1 hr', hours: 1 },
  { label: '1.5 hrs', hours: 1.5 },
  { label: '2 hrs', hours: 2 },
  { label: '3 hrs', hours: 3 },
  { label: '4 hrs', hours: 4 },
];
const ONLINE_PLATFORMS = ['Google Meet', 'Zoom', 'Discord', 'Custom Link'];

const SKILL_OPTIONS: { key: ActivitySkillLevel; label: string }[] = [
  { key: 'all_levels', label: 'All Levels' },
  { key: 'beginner', label: 'Beginner' },
  { key: 'intermediate', label: 'Intermediate+' },
];

export function CreateActivityModal({
  visible,
  hobbies,
  currentUserId,
  onClose,
  onCreated,
}: CreateActivityModalProps) {
  const glass = useGlassTokens();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollView>(null);

  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1);

  // Catalog hobbies
  const [allCatalogHobbies, setAllCatalogHobbies] = useState<HobbyRow[]>([]);
  const [hobbySearchQuery, setHobbySearchQuery] = useState('');
  const [isHobbyPickerOpen, setIsHobbyPickerOpen] = useState(false);

  const defaultHobbyId = useMemo(
    () =>
      hobbies[0]?.id ||
      HobbyMappingService.toDatabaseUuid('Football') ||
      'cc193401-998f-45ce-b52e-0731736ee17a',
    [hobbies]
  );

  // Step 1: Details & Schedule
  const [selectedHobbyId, setSelectedHobbyId] = useState<string>(defaultHobbyId);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [rules, setRules] = useState('');
  const [posterUrl, setPosterUrl] = useState<string | null>(() =>
    getDefaultHobbyPoster(hobbies[0]?.name || '')
  );
  const [isCustomPoster, setIsCustomPoster] = useState(false);

  const defaultDate = useMemo(() => {
    const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
    d.setHours(18, 0, 0, 0);
    return d;
  }, []);

  const [scheduledDate, setScheduledDate] = useState<Date>(defaultDate);
  const [startHour, setStartHour] = useState<number>(18);
  const [startMinute, setStartMinute] = useState<number>(0);
  const [durationHours, setDurationHours] = useState<number>(2);
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [clockPickerVisible, setClockPickerVisible] = useState(false);

  // Step 2: Location & Participants
  const [locationMode, setLocationMode] = useState<LocationMode>('custom');
  const [selectedVenue, setSelectedVenue] = useState<ForayVenue | null>(
    REGISTERED_FORAY_VENUES[0] || null
  );
  const [venueSearchQuery, setVenueSearchQuery] = useState('');
  const [customPlaceName, setCustomPlaceName] = useState('');
  const [customAddress, setCustomAddress] = useState('');
  const [customDirections, setCustomDirections] = useState('');
  const [searchLocationQuery, setSearchLocationQuery] = useState('');
  const [searchResults, setSearchResults] = useState<{ address: string; lat: number; lng: number }[]>([]);
  const [selectedSearchResult, setSelectedSearchResult] = useState<{
    address: string;
    lat: number;
    lng: number;
  } | null>(null);
  const [isSearchingGeocode, setIsSearchingGeocode] = useState(false);
  const [mapPinCoords, setMapPinCoords] = useState<[number, number]>([77.5946, 12.9716]);
  const [mapResolvedAddress, setMapResolvedAddress] = useState('Cubbon Park, Bengaluru');
  const [isResolvingAddress, setIsResolvingAddress] = useState(false);
  const [onlinePlatform, setOnlinePlatform] = useState('Google Meet');
  const [onlineMeetingUrl, setOnlineMeetingUrl] = useState('');

  const [joinMode, setJoinMode] = useState<JoinMode>('instant');
  const [limitMode, setLimitMode] = useState<LimitMode>('preset');
  const [maxParticipants, setMaxParticipants] = useState<number | null>(6);
  const [customLimitText, setCustomLimitText] = useState('10');
  const [skillLevel, setSkillLevel] = useState<ActivitySkillLevel>('all_levels');
  const [showScreeningQuestions, setShowScreeningQuestions] = useState(false);
  const [registrationFormMode, setRegistrationFormMode] = useState<'basic' | 'custom'>('basic');
  const [teamRegistrationMode, setTeamRegistrationMode] = useState<'individual' | 'team' | 'group' | 'both'>('individual');
  const [minTeamSize, setMinTeamSize] = useState('2');
  const [maxTeamSize, setMaxTeamSize] = useState('4');
  const [formSections, setFormSections] = useState<FormSectionMeta[]>([
    { id: 'sec_main', title: 'Registration Details' },
  ]);
  const [questions, setQuestions] = useState<FormQuestionDraft[]>([
    {
      id: 'q-default-1',
      sectionId: 'sec_main',
      label: 'What is your prior experience with this activity?',
      field_type: 'short_text',
      rich_type: 'short_text',
      is_required: true,
      options: [],
    },
  ]);

  // Validation & Submit
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const creationRequestIdRef = useRef<string | null>(null);

  // Fetch active hobby catalog when modal opens
  useEffect(() => {
    if (!visible) return;
    setErrorMsg(null);
    ProfileService.getActiveHobbies()
      .then((list) => {
        if (list?.length) setAllCatalogHobbies(list);
      })
      .catch(() => {});
  }, [visible]);

  const combinedHobbies = useMemo(() => {
    const map = new Map<string, HobbyRow>();
    for (const h of hobbies) map.set(h.id, h);
    for (const h of allCatalogHobbies) map.set(h.id, h);
    return Array.from(map.values());
  }, [hobbies, allCatalogHobbies]);

  const selectedHobby = useMemo(
    () => combinedHobbies.find((h) => h.id === selectedHobbyId) || combinedHobbies[0] || null,
    [combinedHobbies, selectedHobbyId]
  );

  useEffect(() => {
    if (!isCustomPoster && selectedHobby?.name) {
      setPosterUrl(getDefaultHobbyPoster(selectedHobby.name));
    }
  }, [isCustomPoster, selectedHobby?.name]);

  const filteredHobbies = useMemo(() => {
    const q = hobbySearchQuery.trim().toLowerCase();
    if (!q) return combinedHobbies;
    return combinedHobbies.filter(
      (h) =>
        h.name.toLowerCase().includes(q) ||
        (h.category && h.category.toLowerCase().includes(q))
    );
  }, [combinedHobbies, hobbySearchQuery]);

  const filteredVenues = useMemo(() => {
    const q = venueSearchQuery.trim().toLowerCase();
    if (!q) return REGISTERED_FORAY_VENUES;
    return REGISTERED_FORAY_VENUES.filter(
      (v) =>
        v.name.toLowerCase().includes(q) ||
        v.address.toLowerCase().includes(q)
    );
  }, [venueSearchQuery]);

  const effectiveStartDate = useMemo(() => {
    const d = new Date(scheduledDate);
    d.setHours(startHour, startMinute, 0, 0);
    return d;
  }, [scheduledDate, startHour, startMinute]);

  const effectiveEndDate = useMemo(
    () => new Date(effectiveStartDate.getTime() + Math.max(0.5, durationHours) * 3600000),
    [durationHours, effectiveStartDate]
  );

  const formattedTime = useMemo(() => {
    const period = startHour >= 12 ? 'PM' : 'AM';
    const hour12 = startHour % 12 === 0 ? 12 : startHour % 12;
    return `${hour12}:${String(startMinute).padStart(2, '0')} ${period}`;
  }, [startHour, startMinute]);

  const formattedEndTime = useMemo(() => {
    const h = effectiveEndDate.getHours();
    const m = effectiveEndDate.getMinutes();
    const period = h >= 12 ? 'PM' : 'AM';
    const hour12 = h % 12 === 0 ? 12 : h % 12;
    return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
  }, [effectiveEndDate]);

  const resolvedLocationSummary = useMemo(() => {
    if (locationMode === 'venue') {
      return selectedVenue ? `${selectedVenue.name} (${selectedVenue.address})` : 'Select a venue';
    }
    if (locationMode === 'custom') {
      if (!customPlaceName.trim()) return 'Enter location or address';
      return customAddress.trim()
        ? `${customPlaceName.trim()} — ${customAddress.trim()}`
        : customPlaceName.trim();
    }
    if (locationMode === 'search') {
      return selectedSearchResult?.address || 'Search an address';
    }
    if (locationMode === 'map') {
      return mapResolvedAddress || 'Pinned map location';
    }
    if (locationMode === 'online') {
      return onlineMeetingUrl.trim()
        ? `${onlinePlatform} (${onlineMeetingUrl.trim()})`
        : `${onlinePlatform} (Online)`;
    }
    return 'To be decided in group chat';
  }, [
    customAddress,
    customPlaceName,
    locationMode,
    mapResolvedAddress,
    onlineMeetingUrl,
    onlinePlatform,
    selectedSearchResult?.address,
    selectedVenue,
  ]);

  const resolvedCapacity = useMemo(() => {
    if (limitMode === 'no_limit') return null;
    if (limitMode === 'custom') return Math.max(2, parseInt(customLimitText, 10) || 4);
    return maxParticipants || 6;
  }, [customLimitText, limitMode, maxParticipants]);

  const handlePickCoverImage = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setErrorMsg('Allow photo library access to upload a cover image.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [16, 9],
        quality: 0.85,
      });
      if (!result.canceled && result.assets?.[0]?.uri) {
        setPosterUrl(result.assets[0].uri);
        setIsCustomPoster(true);
        setErrorMsg(null);
      }
    } catch (err) {
      console.warn('[CreateActivityModal] cover pick error:', err);
    }
  };

  const handleRemoveCoverImage = () => {
    setIsCustomPoster(false);
    setPosterUrl(getDefaultHobbyPoster(selectedHobby?.name || ''));
  };

  const handleSearchAddress = async () => {
    const query = searchLocationQuery.trim();
    if (!query || isSearchingGeocode) return;
    setIsSearchingGeocode(true);
    setErrorMsg(null);
    try {
      const results = await Location.geocodeAsync(query);
      if (results && results.length > 0) {
        const mapped = await Promise.all(
          results.slice(0, 4).map(async (r) => {
            try {
              const rev = await Location.reverseGeocodeAsync({
                latitude: r.latitude,
                longitude: r.longitude,
              });
              const first = rev[0];
              const addr = first
                ? [first.name, first.street, first.city, first.region].filter(Boolean).join(', ')
                : query;
              return { address: addr || query, lat: r.latitude, lng: r.longitude };
            } catch {
              return { address: query, lat: r.latitude, lng: r.longitude };
            }
          })
        );
        setSearchResults(mapped);
      } else {
        setSearchResults([]);
        setErrorMsg('No matching address found. Try adding your city name.');
      }
    } catch {
      setErrorMsg('Could not search that address. You can enter it manually instead.');
    } finally {
      setIsSearchingGeocode(false);
    }
  };

  const handleUseCurrentLocationForMap = async () => {
    setIsResolvingAddress(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) {
        setErrorMsg('Location permission is required to use your current position.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({});
      const { latitude, longitude } = pos.coords;
      setMapPinCoords([longitude, latitude]);
      const rev = await Location.reverseGeocodeAsync({ latitude, longitude });
      const first = rev[0];
      if (first) {
        setMapResolvedAddress(
          [first.name, first.street, first.city].filter(Boolean).join(', ') || 'Current Location'
        );
      }
    } catch {
      setErrorMsg('Unable to read your current location.');
    } finally {
      setIsResolvingAddress(false);
    }
  };

  const validateStep1 = (): boolean => {
    if (!selectedHobbyId) {
      setErrorMsg('Please select an activity category.');
      return false;
    }
    if (!title.trim()) {
      setErrorMsg('Please enter an activity title.');
      return false;
    }
    if (effectiveStartDate.getTime() < Date.now() - 5 * 60 * 1000) {
      setErrorMsg('Start time cannot be in the past.');
      return false;
    }
    setErrorMsg(null);
    return true;
  };

  const validateStep2 = (): boolean => {
    if (locationMode === 'venue' && !selectedVenue) {
      setErrorMsg('Please select a venue.');
      return false;
    }
    if (locationMode === 'custom' && !customPlaceName.trim() && !customAddress.trim()) {
      setErrorMsg('Please enter a location name or address.');
      return false;
    }
    if (locationMode === 'search' && !selectedSearchResult) {
      setErrorMsg('Please select an address from the search results.');
      return false;
    }
    if (
      locationMode === 'online' &&
      onlineMeetingUrl.trim().length > 0 &&
      !onlineMeetingUrl.trim().startsWith('http')
    ) {
      setErrorMsg('Meeting link must start with http:// or https://');
      return false;
    }
    setErrorMsg(null);
    return true;
  };

  const handleNext = () => {
    if (currentStep === 1 && validateStep1()) {
      setCurrentStep(2);
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    } else if (currentStep === 2 && validateStep2()) {
      setCurrentStep(3);
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    }
  };

  const handleBack = () => {
    setErrorMsg(null);
    if (currentStep > 1) {
      setCurrentStep((prev) => (prev - 1) as 1 | 2 | 3);
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    } else {
      onClose();
    }
  };

  const handleCreateActivity = useCallback(async () => {
    if (isSubmitting || !currentUserId) return;
    if (!validateStep1() || !validateStep2()) return;

    setIsSubmitting(true);
    setErrorMsg(null);

    try {
      if (!creationRequestIdRef.current) {
        creationRequestIdRef.current = `${currentUserId}_${Date.now()}_${Math.random()
          .toString(36)
          .slice(2, 8)}`;
      }

      let locationName = 'To be decided in group chat';
      let latitude: number | null = null;
      let longitude: number | null = null;

      if (locationMode === 'venue' && selectedVenue) {
        locationName = `${selectedVenue.name} (${selectedVenue.address})`;
        latitude = selectedVenue.latitude;
        longitude = selectedVenue.longitude;
      } else if (locationMode === 'custom') {
        const place = customPlaceName.trim();
        const addr = customAddress.trim();
        locationName = place && addr ? `${place} (${addr})` : place || addr;
      } else if (locationMode === 'search' && selectedSearchResult) {
        locationName = selectedSearchResult.address;
        latitude = selectedSearchResult.lat;
        longitude = selectedSearchResult.lng;
      } else if (locationMode === 'map') {
        locationName = mapResolvedAddress || 'Pinned Location';
        latitude = mapPinCoords[1];
        longitude = mapPinCoords[0];
      } else if (locationMode === 'online') {
        locationName = `${onlinePlatform} (Online)`;
      }

      const serializedInstructions = serializeActivityInstructions({
        rules: rules.trim() || undefined,
        meetingDirections: locationMode === 'custom' ? customDirections.trim() || undefined : undefined,
        onlineMeetingUrl: locationMode === 'online' ? onlineMeetingUrl.trim() || undefined : undefined,
        onlinePlatform: locationMode === 'online' ? onlinePlatform : undefined,
        isTbd: locationMode === 'tbd',
      });

      const created = await ActivityService.createActivity(currentUserId, {
        creation_request_id: creationRequestIdRef.current,
        hobby_id: selectedHobbyId,
        title: title.trim(),
        description: description.trim() || undefined,
        location_name: locationName,
        latitude,
        longitude,
        scheduled_at: effectiveStartDate.toISOString(),
        end_at: effectiveEndDate.toISOString(),
        max_participants: resolvedCapacity,
        who_can_join: 'everyone',
        skill_level: skillLevel,
        photo_url: !isCustomPoster ? posterUrl : undefined,
      } as any);

      if (isCustomPoster && posterUrl && created?.id) {
        try {
          await ActivityService.uploadActivityPhoto(created.id, posterUrl);
        } catch (uploadErr) {
          console.warn('[CreateActivityModal] uploadActivityPhoto error:', uploadErr);
        }
      }

      if (created?.id) {
        const isApplicationMode =
          registrationFormMode === 'custom' ||
          (joinMode === 'approval' && showScreeningQuestions && questions.length > 0);
        const updatePayload: Record<string, any> = {};
        if (serializedInstructions) updatePayload.instructions = serializedInstructions;
        if (isApplicationMode) updatePayload.registration_mode = 'application';

        if (Object.keys(updatePayload).length > 0) {
          await supabase.from('activities').update(updatePayload).eq('id', created.id);
        }

        if (isApplicationMode && questions.some((q) => q.label.trim().length > 0)) {
          try {
            const dbQuestions = serializeDraftToDbQuestions(
              questions,
              formSections,
              teamRegistrationMode !== 'individual'
                ? {
                    mode: teamRegistrationMode,
                    minTeamSize: Number(minTeamSize) || 2,
                    maxTeamSize: Number(maxTeamSize) || 4,
                  }
                : undefined
            );
            await ProfessionalService.saveApplicationForm(created.id, dbQuestions);
          } catch (formErr) {
            console.warn('[CreateActivityModal] saveApplicationForm error:', formErr);
          }
        }
      }

      creationRequestIdRef.current = null;
      setCurrentStep(1);
      setTitle('');
      setDescription('');
      setRules('');
      onCreated();
      onClose();
    } catch (err: any) {
      console.warn('[CreateActivityModal] publish error:', err);
      setErrorMsg(err?.message || 'Could not publish your activity. Please check your details and try again.');
    } finally {
      setIsSubmitting(false);
    }
  }, [
    currentUserId,
    customAddress,
    customDirections,
    customPlaceName,
    description,
    effectiveEndDate,
    effectiveStartDate,
    isCustomPoster,
    isSubmitting,
    joinMode,
    locationMode,
    mapPinCoords,
    mapResolvedAddress,
    onClose,
    onCreated,
    onlineMeetingUrl,
    onlinePlatform,
    posterUrl,
    questions,
    resolvedCapacity,
    rules,
    selectedHobbyId,
    selectedSearchResult,
    selectedVenue,
    showScreeningQuestions,
    skillLevel,
    title,
  ]);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      statusBarTranslucent
      onRequestClose={handleBack}
    >
      <View style={[styles.container, { backgroundColor: glass.canvasBg }]}>
        <CreationScreenHeader
          title="Create Activity"
          subtitle="Bring people together around something you enjoy."
          currentStep={currentStep}
          totalSteps={3}
          onBack={handleBack}
        />

        <KeyboardAvoidingView
          style={styles.flex}
          behavior="padding"
        >
          <ScrollView
            ref={scrollRef}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {errorMsg ? (
              <GlassSurface
                level="secondary"
                borderRadius={16}
                contentStyle={styles.errorBanner}
              >
                <Ionicons name="alert-circle-outline" size={18} color={glass.textPrimary} />
                <Text style={[styles.errorText, { color: glass.textPrimary }]}>{errorMsg}</Text>
              </GlassSurface>
            ) : null}

            {/* STEP 1: DETAILS & SCHEDULE */}
            {currentStep === 1 ? (
              <>
                <CreationSectionCard title="Activity Details" badge="Required">
                  {/* Cover Photo */}
                  <View>
                    <CreationFieldLabel label="Cover Photo" hint="Optional · 16:9" />
                    <View
                      style={[
                        styles.coverFrame,
                        {
                          backgroundColor: glass.surfaceBg.secondary,
                          borderColor: glass.borderColor.secondary,
                        },
                      ]}
                    >
                      {posterUrl ? (
                        <>
                          <Image
                            source={{ uri: posterUrl }}
                            style={styles.coverImage}
                            resizeMode="cover"
                          />
                          <View style={styles.coverActionsOverlay}>
                            <TouchableOpacity
                              style={[
                                styles.coverOverlayBtn,
                                {
                                  backgroundColor: glass.surfaceBg.primary,
                                  borderColor: glass.borderColor.primary,
                                },
                              ]}
                              onPress={handlePickCoverImage}
                              activeOpacity={0.8}
                            >
                              <Ionicons name="image-outline" size={14} color={glass.textPrimary} />
                              <Text style={[styles.coverOverlayText, { color: glass.textPrimary }]}>
                                {isCustomPoster ? 'Replace' : 'Upload Photo'}
                              </Text>
                            </TouchableOpacity>
                            {isCustomPoster ? (
                              <TouchableOpacity
                                style={[
                                  styles.coverOverlayBtn,
                                  {
                                    backgroundColor: glass.surfaceBg.primary,
                                    borderColor: glass.borderColor.primary,
                                  },
                                ]}
                                onPress={handleRemoveCoverImage}
                                activeOpacity={0.8}
                              >
                                <Ionicons name="trash-outline" size={14} color={glass.textPrimary} />
                              </TouchableOpacity>
                            ) : null}
                          </View>
                        </>
                      ) : (
                        <TouchableOpacity
                          style={styles.coverPlaceholder}
                          onPress={handlePickCoverImage}
                          activeOpacity={0.78}
                        >
                          <Ionicons name="camera-outline" size={24} color={glass.textSecondary} />
                          <Text style={[styles.coverPlaceholderText, { color: glass.textSecondary }]}>
                            Add Cover Photo
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>

                  {/* Title */}
                  <View>
                    <CreationFieldLabel label="Activity Title" required hint={`${title.length}/70`} />
                    <TextInput
                      style={[
                        styles.input,
                        {
                          backgroundColor: glass.surfaceBg.secondary,
                          borderColor: glass.borderColor.secondary,
                          color: glass.textPrimary,
                        },
                      ]}
                      placeholder="Sunday Morning Run, Coffee Sketching..."
                      placeholderTextColor={glass.textMuted}
                      value={title}
                      onChangeText={(t) => {
                        setTitle(t);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      maxLength={70}
                    />
                  </View>

                  {/* Category Selector */}
                  <View>
                    <CreationFieldLabel label="Category" required />
                    <TouchableOpacity
                      style={[
                        styles.selectorRow,
                        {
                          backgroundColor: glass.surfaceBg.secondary,
                          borderColor: glass.borderColor.secondary,
                        },
                      ]}
                      onPress={() => setIsHobbyPickerOpen(true)}
                      activeOpacity={0.78}
                    >
                      <View style={styles.selectorLeft}>
                        <Ionicons name="pricetag-outline" size={17} color={glass.textSecondary} />
                        <Text style={[styles.selectorValue, { color: glass.textPrimary }]}>
                          {selectedHobby?.name || 'Choose category'}
                        </Text>
                      </View>
                      <Ionicons name="chevron-down" size={18} color={glass.textMuted} />
                    </TouchableOpacity>
                  </View>

                  {/* Description */}
                  <View>
                    <CreationFieldLabel label="Description" hint="Optional" />
                    <TextInput
                      style={[
                        styles.textArea,
                        {
                          backgroundColor: glass.surfaceBg.secondary,
                          borderColor: glass.borderColor.secondary,
                          color: glass.textPrimary,
                        },
                      ]}
                      placeholder="Share what participants can expect, pace, or what to bring."
                      placeholderTextColor={glass.textMuted}
                      value={description}
                      onChangeText={setDescription}
                      multiline
                      maxLength={500}
                      textAlignVertical="top"
                    />
                  </View>
                </CreationSectionCard>

                {/* Date & Time */}
                <CreationSectionCard title="Date & Time" badge="Schedule">
                  <View style={styles.scheduleSummaryRow}>
                    <TouchableOpacity
                      style={[
                        styles.scheduleBtn,
                        {
                          backgroundColor: glass.surfaceBg.secondary,
                          borderColor: glass.borderColor.secondary,
                        },
                      ]}
                      onPress={() => setIsCalendarOpen((prev) => !prev)}
                      activeOpacity={0.78}
                    >
                      <Ionicons name="calendar-outline" size={17} color={glass.textSecondary} />
                      <View style={styles.scheduleBtnBody}>
                        <Text style={[styles.scheduleLabel, { color: glass.textMuted }]}>Date</Text>
                        <Text style={[styles.scheduleValue, { color: glass.textPrimary }]}>
                          {scheduledDate.toLocaleDateString([], {
                            weekday: 'short',
                            month: 'short',
                            day: 'numeric',
                          })}
                        </Text>
                      </View>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.scheduleBtn,
                        {
                          backgroundColor: glass.surfaceBg.secondary,
                          borderColor: glass.borderColor.secondary,
                        },
                      ]}
                      onPress={() => setClockPickerVisible(true)}
                      activeOpacity={0.78}
                    >
                      <Ionicons name="time-outline" size={17} color={glass.textSecondary} />
                      <View style={styles.scheduleBtnBody}>
                        <Text style={[styles.scheduleLabel, { color: glass.textMuted }]}>Start</Text>
                        <Text style={[styles.scheduleValue, { color: glass.textPrimary }]}>
                          {formattedTime}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  </View>

                  {isCalendarOpen ? (
                    <View
                      style={[
                        styles.calendarContainer,
                        {
                          backgroundColor: glass.surfaceBg.secondary,
                          borderColor: glass.borderColor.secondary,
                        },
                      ]}
                    >
                      <AppleMonthlyCalendarView
                        selectedDate={scheduledDate}
                        onSelectDate={(d) => {
                          setScheduledDate(d);
                          setIsCalendarOpen(false);
                        }}
                        accentColor={glass.controlActiveBg}
                        isDark={glass.isDark}
                      />
                    </View>
                  ) : null}

                  <View>
                    <CreationFieldLabel
                      label="Duration"
                      hint={`Ends at ${formattedEndTime}`}
                    />
                    <View style={styles.pillsWrap}>
                      {DURATION_PRESETS.map((preset) => (
                        <CreationChoicePill
                          key={preset.hours}
                          label={preset.label}
                          selected={durationHours === preset.hours}
                          onPress={() => setDurationHours(preset.hours)}
                        />
                      ))}
                    </View>
                  </View>
                </CreationSectionCard>

                {/* Optional Rules / Guidelines */}
                <CreationExpandableSection
                  title="Rules & Guidelines"
                  subtitle="Optional expectations or safety notes for participants"
                >
                  <TextInput
                    style={[
                      styles.textArea,
                      {
                        backgroundColor: glass.surfaceBg.secondary,
                        borderColor: glass.borderColor.secondary,
                        color: glass.textPrimary,
                      },
                    ]}
                    placeholder="e.g., Arrive 10 minutes early, bring water..."
                    placeholderTextColor={glass.textMuted}
                    value={rules}
                    onChangeText={setRules}
                    multiline
                    maxLength={500}
                    textAlignVertical="top"
                  />
                </CreationExpandableSection>
              </>
            ) : null}

            {/* STEP 2: LOCATION & PARTICIPANTS */}
            {currentStep === 2 ? (
              <>
                <CreationSectionCard title="Location" badge="Required">
                  <View style={styles.pillsWrap}>
                    <CreationChoicePill
                      label="Address"
                      selected={locationMode === 'custom'}
                      onPress={() => setLocationMode('custom')}
                      icon="location-outline"
                    />
                    <CreationChoicePill
                      label="Venue"
                      selected={locationMode === 'venue'}
                      onPress={() => setLocationMode('venue')}
                      icon="business-outline"
                    />
                    <CreationChoicePill
                      label="Search"
                      selected={locationMode === 'search'}
                      onPress={() => setLocationMode('search')}
                      icon="search-outline"
                    />
                    <CreationChoicePill
                      label="Map Pin"
                      selected={locationMode === 'map'}
                      onPress={() => setLocationMode('map')}
                      icon="map-outline"
                    />
                    <CreationChoicePill
                      label="Online"
                      selected={locationMode === 'online'}
                      onPress={() => setLocationMode('online')}
                      icon="videocam-outline"
                    />
                    <CreationChoicePill
                      label="Decide Later"
                      selected={locationMode === 'tbd'}
                      onPress={() => setLocationMode('tbd')}
                      icon="chatbubbles-outline"
                    />
                  </View>

                  {locationMode === 'custom' ? (
                    <View style={styles.fieldGroup}>
                      <View>
                        <CreationFieldLabel label="Location Name" hint="Optional" />
                        <TextInput
                          style={[
                            styles.input,
                            {
                              backgroundColor: glass.surfaceBg.secondary,
                              borderColor: glass.borderColor.secondary,
                              color: glass.textPrimary,
                            },
                          ]}
                          placeholder="e.g., Cubbon Park Bandstand"
                          placeholderTextColor={glass.textMuted}
                          value={customPlaceName}
                          onChangeText={setCustomPlaceName}
                        />
                      </View>
                      <View>
                        <CreationFieldLabel label="Street Address or Area" required />
                        <TextInput
                          style={[
                            styles.input,
                            {
                              backgroundColor: glass.surfaceBg.secondary,
                              borderColor: glass.borderColor.secondary,
                              color: glass.textPrimary,
                            },
                          ]}
                          placeholder="e.g., Kasturba Road, Bengaluru"
                          placeholderTextColor={glass.textMuted}
                          value={customAddress}
                          onChangeText={setCustomAddress}
                        />
                      </View>
                      <View>
                        <CreationFieldLabel label="Meeting Point Notes" hint="Optional" />
                        <TextInput
                          style={[
                            styles.input,
                            {
                              backgroundColor: glass.surfaceBg.secondary,
                              borderColor: glass.borderColor.secondary,
                              color: glass.textPrimary,
                            },
                          ]}
                          placeholder="e.g., Meet near the south entrance gate"
                          placeholderTextColor={glass.textMuted}
                          value={customDirections}
                          onChangeText={setCustomDirections}
                        />
                      </View>
                    </View>
                  ) : null}

                  {locationMode === 'venue' ? (
                    <View style={styles.fieldGroup}>
                      <TextInput
                        style={[
                          styles.input,
                          {
                            backgroundColor: glass.surfaceBg.secondary,
                            borderColor: glass.borderColor.secondary,
                            color: glass.textPrimary,
                          },
                        ]}
                        placeholder="Filter partner venues..."
                        placeholderTextColor={glass.textMuted}
                        value={venueSearchQuery}
                        onChangeText={setVenueSearchQuery}
                      />
                      <View style={styles.venueList}>
                        {filteredVenues.slice(0, 6).map((venue) => {
                          const isSelected = selectedVenue?.id === venue.id;
                          return (
                            <TouchableOpacity
                              key={venue.id}
                              style={[
                                styles.venueOption,
                                {
                                  backgroundColor: isSelected
                                    ? glass.surfaceBg.control
                                    : glass.surfaceBg.secondary,
                                  borderColor: isSelected
                                    ? glass.borderColor.primary
                                    : glass.borderColor.secondary,
                                },
                              ]}
                              onPress={() => setSelectedVenue(venue)}
                              activeOpacity={0.8}
                            >
                              <View style={styles.venueOptionBody}>
                                <Text style={[styles.venueName, { color: glass.textPrimary }]}>
                                  {venue.name}
                                </Text>
                                <Text
                                  style={[styles.venueAddress, { color: glass.textMuted }]}
                                  numberOfLines={1}
                                >
                                  {venue.address}
                                </Text>
                              </View>
                              {isSelected ? (
                                <Ionicons name="checkmark-circle" size={20} color={glass.textPrimary} />
                              ) : null}
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>
                  ) : null}

                  {locationMode === 'search' ? (
                    <View style={styles.fieldGroup}>
                      <View style={styles.inlineSearchRow}>
                        <TextInput
                          style={[
                            styles.input,
                            styles.flex,
                            {
                              backgroundColor: glass.surfaceBg.secondary,
                              borderColor: glass.borderColor.secondary,
                              color: glass.textPrimary,
                            },
                          ]}
                          placeholder="Search landmark or address..."
                          placeholderTextColor={glass.textMuted}
                          value={searchLocationQuery}
                          onChangeText={setSearchLocationQuery}
                          onSubmitEditing={handleSearchAddress}
                        />
                        <TouchableOpacity
                          style={[
                            styles.searchTriggerBtn,
                            { backgroundColor: glass.controlActiveBg },
                          ]}
                          onPress={handleSearchAddress}
                          disabled={isSearchingGeocode}
                        >
                          {isSearchingGeocode ? (
                            <ActivityIndicator size="small" color={glass.controlActiveText} />
                          ) : (
                            <Ionicons name="search" size={18} color={glass.controlActiveText} />
                          )}
                        </TouchableOpacity>
                      </View>
                      {searchResults.map((res, idx) => {
                        const isSelected = selectedSearchResult?.address === res.address;
                        return (
                          <TouchableOpacity
                            key={`${res.address}_${idx}`}
                            style={[
                              styles.venueOption,
                              {
                                backgroundColor: isSelected
                                  ? glass.surfaceBg.control
                                  : glass.surfaceBg.secondary,
                                borderColor: isSelected
                                  ? glass.borderColor.primary
                                  : glass.borderColor.secondary,
                              },
                            ]}
                            onPress={() => setSelectedSearchResult(res)}
                          >
                            <Text style={[styles.venueName, { color: glass.textPrimary }]}>
                              {res.address}
                            </Text>
                            {isSelected ? (
                              <Ionicons name="checkmark-circle" size={18} color={glass.textPrimary} />
                            ) : null}
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  ) : null}

                  {locationMode === 'map' ? (
                    <View style={styles.fieldGroup}>
                      <View
                        style={[
                          styles.mapPreviewWrap,
                          { borderColor: glass.borderColor.secondary },
                        ]}
                      >
                        <NativeMapLibreView
                          centerCoordinates={mapPinCoords}
                          zoomLevel={13}
                          style={styles.mapPreview}
                          onMapPress={(coords) => {
                            setMapPinCoords(coords);
                            Location.reverseGeocodeAsync({
                              latitude: coords[1],
                              longitude: coords[0],
                            })
                              .then((rev) => {
                                if (rev?.[0]) {
                                  setMapResolvedAddress(
                                    [rev[0].name, rev[0].street, rev[0].city]
                                      .filter(Boolean)
                                      .join(', ')
                                  );
                                }
                              })
                              .catch(() => {});
                          }}
                        />
                      </View>
                      <View style={styles.mapMetaRow}>
                        <Text
                          style={[styles.venueAddress, { color: glass.textSecondary, flex: 1 }]}
                          numberOfLines={1}
                        >
                          {mapResolvedAddress}
                        </Text>
                        <TouchableOpacity
                          style={[
                            styles.smallActionPill,
                            {
                              backgroundColor: glass.pillTint,
                              borderColor: glass.pillBorder,
                            },
                          ]}
                          onPress={handleUseCurrentLocationForMap}
                          disabled={isResolvingAddress}
                        >
                          <Text style={[styles.smallActionText, { color: glass.textPrimary }]}>
                            {isResolvingAddress ? 'Locating...' : 'Use Current'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ) : null}

                  {locationMode === 'online' ? (
                    <View style={styles.fieldGroup}>
                      <View style={styles.pillsWrap}>
                        {ONLINE_PLATFORMS.map((platform) => (
                          <CreationChoicePill
                            key={platform}
                            label={platform}
                            selected={onlinePlatform === platform}
                            onPress={() => setOnlinePlatform(platform)}
                          />
                        ))}
                      </View>
                      <TextInput
                        style={[
                          styles.input,
                          {
                            backgroundColor: glass.surfaceBg.secondary,
                            borderColor: glass.borderColor.secondary,
                            color: glass.textPrimary,
                          },
                        ]}
                        placeholder="https://meet.google.com/... (optional)"
                        placeholderTextColor={glass.textMuted}
                        value={onlineMeetingUrl}
                        onChangeText={setOnlineMeetingUrl}
                        autoCapitalize="none"
                        keyboardType="url"
                      />
                    </View>
                  ) : null}

                  {locationMode === 'tbd' ? (
                    <Text style={[styles.helperCopy, { color: glass.textSecondary }]}>
                      Participants will see "To be decided in group chat" until you confirm the spot.
                    </Text>
                  ) : null}
                </CreationSectionCard>

                {/* Participants & Registration */}
                <CreationSectionCard title="Participants & Joining">
                  <View>
                    <CreationFieldLabel label="Capacity" />
                    <View style={styles.pillsWrap}>
                      <CreationChoicePill
                        label="Set Limit"
                        selected={limitMode !== 'no_limit'}
                        onPress={() => setLimitMode('preset')}
                      />
                      <CreationChoicePill
                        label="Unlimited"
                        selected={limitMode === 'no_limit'}
                        onPress={() => setLimitMode('no_limit')}
                      />
                    </View>
                  </View>

                  {limitMode !== 'no_limit' ? (
                    <View style={styles.fieldGroup}>
                      <View style={styles.pillsWrap}>
                        {PLAYERS_OPTIONS.map((count) => (
                          <CreationChoicePill
                            key={count}
                            label={`${count} people`}
                            selected={limitMode === 'preset' && maxParticipants === count}
                            onPress={() => {
                              setLimitMode('preset');
                              setMaxParticipants(count);
                            }}
                          />
                        ))}
                        <CreationChoicePill
                          label="Custom"
                          selected={limitMode === 'custom'}
                          onPress={() => setLimitMode('custom')}
                        />
                      </View>
                      {limitMode === 'custom' ? (
                        <TextInput
                          style={[
                            styles.input,
                            {
                              backgroundColor: glass.surfaceBg.secondary,
                              borderColor: glass.borderColor.secondary,
                              color: glass.textPrimary,
                            },
                          ]}
                          placeholder="Enter max participants (min 2)"
                          placeholderTextColor={glass.textMuted}
                          value={customLimitText}
                          onChangeText={setCustomLimitText}
                          keyboardType="number-pad"
                        />
                      ) : null}
                    </View>
                  ) : null}

                  <View>
                    <CreationFieldLabel label="How People Join" />
                    <View style={styles.pillsWrap}>
                      <CreationChoicePill
                        label="Open Joining"
                        selected={joinMode === 'instant'}
                        onPress={() => setJoinMode('instant')}
                      />
                      <CreationChoicePill
                        label="Approval Required"
                        selected={joinMode === 'approval'}
                        onPress={() => setJoinMode('approval')}
                      />
                    </View>
                    <Text style={[styles.helperCopy, { color: glass.textMuted, marginTop: 8 }]}>
                      {joinMode === 'instant'
                        ? 'Anyone eligible can join immediately until spots fill up.'
                        : 'You can review participants before confirming their spot.'}
                    </Text>
                  </View>
                </CreationSectionCard>

                {/* Additional Optional Settings */}
                <CreationExpandableSection
                  title="Additional Options"
                  subtitle="Experience level and optional screening questions"
                >
                  <View>
                    <CreationFieldLabel label="Experience Level" />
                    <View style={styles.pillsWrap}>
                      {SKILL_OPTIONS.map((opt) => (
                        <CreationChoicePill
                          key={opt.key}
                          label={opt.label}
                          selected={skillLevel === opt.key}
                          onPress={() => setSkillLevel(opt.key)}
                        />
                      ))}
                    </View>
                  </View>

                  {/* Registration Form (Basic vs Custom + Templates + Multi-Person) */}
                  <View style={styles.fieldGroup}>
                    <CreationFieldLabel label="Registration Form" />
                    <Text style={[styles.helperCopy, { color: glass.textMuted, marginBottom: 8 }]}>
                      Choose what information participants need to provide when joining your activity.
                    </Text>
                    <View style={styles.pillsWrap}>
                      <CreationChoicePill
                        label="Basic Registration"
                        selected={registrationFormMode === 'basic'}
                        onPress={() => {
                          setRegistrationFormMode('basic');
                          setShowScreeningQuestions(false);
                        }}
                      />
                      <CreationChoicePill
                        label="Custom Registration Form"
                        selected={registrationFormMode === 'custom'}
                        onPress={() => {
                          setRegistrationFormMode('custom');
                          setShowScreeningQuestions(true);
                          setJoinMode('approval');
                        }}
                      />
                    </View>

                    {registrationFormMode === 'custom' ? (
                      <View style={[styles.fieldGroup, { marginTop: 12 }]}>
                        <CreationFieldLabel label="Participant Mode" />
                        <View style={styles.pillsWrap}>
                          {([
                            { key: 'individual', label: 'Individual Only' },
                            { key: 'team', label: 'Team Registration' },
                            { key: 'group', label: 'Group Registration' },
                            { key: 'both', label: 'Both' },
                          ] as const).map((m) => (
                            <CreationChoicePill
                              key={m.key}
                              label={m.label}
                              selected={teamRegistrationMode === m.key}
                              onPress={() => setTeamRegistrationMode(m.key)}
                            />
                          ))}
                        </View>

                        {teamRegistrationMode !== 'individual' ? (
                          <View style={[styles.inlineSearchRow, { marginTop: 8, gap: 10 }]}>
                            <View style={styles.flex}>
                              <CreationFieldLabel label="Min Team Size" />
                              <TextInput
                                style={[styles.input, { backgroundColor: glass.surfaceBg.secondary, borderColor: glass.borderColor.secondary, color: glass.textPrimary }]}
                                value={minTeamSize}
                                onChangeText={setMinTeamSize}
                                keyboardType="number-pad"
                                maxLength={2}
                              />
                            </View>
                            <View style={styles.flex}>
                              <CreationFieldLabel label="Max Team Size" />
                              <TextInput
                                style={[styles.input, { backgroundColor: glass.surfaceBg.secondary, borderColor: glass.borderColor.secondary, color: glass.textPrimary }]}
                                value={maxTeamSize}
                                onChangeText={setMaxTeamSize}
                                keyboardType="number-pad"
                                maxLength={2}
                              />
                            </View>
                          </View>
                        ) : null}

                        <DynamicFormBuilder
                          mode="activity"
                          sections={formSections}
                          questions={questions}
                          onChangeSections={setFormSections}
                          onChangeQuestions={setQuestions}
                        />
                      </View>
                    ) : null}
                  </View>
                </CreationExpandableSection>
              </>
            ) : null}

            {/* STEP 3: REVIEW & PUBLISH */}
            {currentStep === 3 ? (
              <CreationSectionCard title="Review Activity" badge="Final Check">
                {posterUrl ? (
                  <View
                    style={[
                      styles.reviewCoverFrame,
                      { borderColor: glass.borderColor.secondary },
                    ]}
                  >
                    <Image source={{ uri: posterUrl }} style={styles.coverImage} resizeMode="cover" />
                  </View>
                ) : null}

                <CreationReviewRow
                  label="Title & Category"
                  value={`${title.trim()} · ${selectedHobby?.name || 'Activity'}`}
                  onEdit={() => setCurrentStep(1)}
                />
                <CreationReviewRow
                  label="Description"
                  value={description.trim() || 'No description added'}
                  onEdit={() => setCurrentStep(1)}
                />
                <CreationReviewRow
                  label="Date & Time"
                  value={`${scheduledDate.toLocaleDateString([], {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                  })} · ${formattedTime} – ${formattedEndTime}`}
                  onEdit={() => setCurrentStep(1)}
                />
                <CreationReviewRow
                  label="Location"
                  value={resolvedLocationSummary}
                  onEdit={() => setCurrentStep(2)}
                />
                <CreationReviewRow
                  label="Participant Capacity"
                  value={resolvedCapacity ? `${resolvedCapacity} participants` : 'Unlimited capacity'}
                  onEdit={() => setCurrentStep(2)}
                />
                <CreationReviewRow
                  label="Registration Method"
                  value={
                    joinMode === 'instant'
                      ? 'Open joining'
                      : showScreeningQuestions
                      ? `Approval required (${questions.length} question${questions.length === 1 ? '' : 's'})`
                      : 'Approval required'
                  }
                  onEdit={() => setCurrentStep(2)}
                />
              </CreationSectionCard>
            ) : null}
          </ScrollView>

          <CreationBottomBar
            insetsBottom={insets.bottom}
            secondaryLabel={currentStep > 1 ? 'Back' : undefined}
            onSecondaryPress={currentStep > 1 ? handleBack : undefined}
            primaryLabel={
              currentStep === 1
                ? 'Continue'
                : currentStep === 2
                ? 'Review Activity'
                : 'Publish Activity'
            }
            onPrimaryPress={currentStep < 3 ? handleNext : handleCreateActivity}
            isSubmitting={isSubmitting}
          />
        </KeyboardAvoidingView>

        {/* Category Picker Sheet */}
        <Modal
          visible={isHobbyPickerOpen}
          animationType="slide"
          presentationStyle="pageSheet"
          statusBarTranslucent
          onRequestClose={() => setIsHobbyPickerOpen(false)}
        >
          <View
            style={[
              styles.container,
              {
                backgroundColor: glass.canvasBg,
                paddingTop: Platform.OS === 'ios' ? 8 : Math.max(insets.top, 8),
              },
            ]}
          >
            <View style={[styles.pickerHeader, { borderBottomColor: glass.divider }]}>
              <Text style={[styles.pickerTitle, { color: glass.textPrimary }]}>Select Category</Text>
              <TouchableOpacity
                style={[
                  styles.pickerCloseBtn,
                  { backgroundColor: glass.surfaceBg.control, borderColor: glass.borderColor.control },
                ]}
                onPress={() => setIsHobbyPickerOpen(false)}
              >
                <Ionicons name="close" size={20} color={glass.textPrimary} />
              </TouchableOpacity>
            </View>
            <View style={styles.pickerSearchWrap}>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: glass.surfaceBg.secondary,
                    borderColor: glass.borderColor.secondary,
                    color: glass.textPrimary,
                  },
                ]}
                placeholder="Search categories..."
                placeholderTextColor={glass.textMuted}
                value={hobbySearchQuery}
                onChangeText={setHobbySearchQuery}
              />
            </View>
            <ScrollView
              contentContainerStyle={styles.pickerList}
              keyboardShouldPersistTaps="handled"
            >
              {filteredHobbies.map((hobby) => {
                const isSelected = hobby.id === selectedHobbyId;
                return (
                  <TouchableOpacity
                    key={hobby.id}
                    style={[
                      styles.pickerRow,
                      {
                        borderBottomColor: glass.divider,
                        backgroundColor: isSelected ? glass.surfaceBg.secondary : 'transparent',
                      },
                    ]}
                    onPress={() => {
                      setSelectedHobbyId(hobby.id);
                      setIsHobbyPickerOpen(false);
                    }}
                  >
                    <Text style={[styles.pickerRowText, { color: glass.textPrimary }]}>
                      {hobby.name}
                    </Text>
                    {isSelected ? (
                      <Ionicons name="checkmark" size={18} color={glass.textPrimary} />
                    ) : null}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </Modal>

        {/* Clock Picker Modal */}
        <AppleClockTimePickerModal
          visible={clockPickerVisible}
          title="Start Time"
          initialHours={startHour}
          initialMinutes={startMinute}
          accentColor={glass.controlActiveBg}
          isDark={glass.isDark}
          onConfirm={(h, m) => {
            setStartHour(h);
            setStartMinute(m);
            setClockPickerVisible(false);
          }}
          onClose={() => setClockPickerVisible(false)}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing[5],
    paddingTop: 16,
    paddingBottom: 32,
    gap: 16,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 10,
  },
  errorText: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 13.5,
  },
  coverFrame: {
    height: 170,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    position: 'relative',
  },
  reviewCoverFrame: {
    height: 150,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    marginBottom: 4,
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  coverActionsOverlay: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    flexDirection: 'row',
    gap: 8,
  },
  coverOverlayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 6,
  },
  coverOverlayText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
  },
  coverPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  coverPlaceholderText: {
    fontFamily: FontFamily.medium,
    fontSize: 13.5,
  },
  input: {
    height: 46,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    fontFamily: FontFamily.regular,
    fontSize: 15,
  },
  textArea: {
    minHeight: 94,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: FontFamily.regular,
    fontSize: 15,
  },
  selectorRow: {
    height: 46,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectorLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  selectorValue: {
    fontFamily: FontFamily.medium,
    fontSize: 15,
  },
  scheduleSummaryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  scheduleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  scheduleBtnBody: {
    gap: 2,
  },
  scheduleLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
  },
  scheduleValue: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
  },
  calendarContainer: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 8,
  },
  pillsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  fieldGroup: {
    gap: 12,
  },
  venueList: {
    gap: 8,
  },
  venueOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 13,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  venueOptionBody: {
    flex: 1,
    gap: 2,
  },
  venueName: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
  },
  venueAddress: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
  },
  inlineSearchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchTriggerBtn: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapPreviewWrap: {
    height: 190,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  mapPreview: {
    flex: 1,
  },
  mapMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  smallActionPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  smallActionText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12.5,
  },
  helperCopy: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    lineHeight: 18,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  switchTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14.5,
  },
  switchDesc: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    marginTop: 2,
  },
  iconTrashBtn: {
    padding: 4,
  },
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing[5],
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  pickerTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
  },
  pickerCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerSearchWrap: {
    paddingHorizontal: Spacing[5],
    paddingVertical: 12,
  },
  pickerList: {
    paddingBottom: 40,
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing[5],
    paddingVertical: 15,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  pickerRowText: {
    fontFamily: FontFamily.medium,
    fontSize: 15.5,
  },
});

// src/screens/events/CreateEventModal.tsx
// FORAY — Create Event 3-Step Guided Experience
// Step 1: Event Basics (Title, Category, Short Description, Organizer, Date & Time, Cover)
// Step 2: Location (FORAY Venue, Search Places, Interactive Map, Online, Decide Later)
// Step 3: Registration & Participation (Instant RSVP vs Application/Approval, Capacity, Deadline, Questions, Review & Create)

import React, { useState, useMemo, useRef, useCallback } from 'react';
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
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { FontFamily, useAppTheme } from '../../theme';
import {
  EventService,
  EventCategory,
  EventVisibility,
  EventLocationType,
  EventRegistrationQuestion,
  ForayEvent,
} from '../../services/event.service';
import { REGISTERED_FORAY_VENUES, ForayVenue } from '../../constants/forayVenues';
import { NativeMapLibreView } from '../../components/maps/NativeMapLibreView';
import { AppleClockTimePickerModal } from '../../components/ui/AppleClockTimePickerModal';
import { AppleMonthlyCalendarView } from '../../components/ui/AppleMonthlyCalendarView';
import { AppAlert } from '../../components/ui';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface CreateEventModalProps {
  visible: boolean;
  currentUserId: string;
  onClose: () => void;
  onEventCreated: (event: ForayEvent) => void;
}

const EVENT_CATEGORIES: { id: EventCategory; label: string; icon: keyof typeof Ionicons.glyphMap; desc: string }[] = [
  { id: 'hackathon', label: 'Hackathon', icon: 'code-slash-outline', desc: 'Coding sprints, demos & prizes' },
  { id: 'college_fest', label: 'College Fest', icon: 'school-outline', desc: 'Campus fests & student gatherings' },
  { id: 'conference', label: 'Conference / Summit', icon: 'mic-outline', desc: 'Keynotes, panels & networking' },
  { id: 'workshop', label: 'Workshop / Masterclass', icon: 'construct-outline', desc: 'Hands-on training & learning' },
  { id: 'competition', label: 'Tourney / Competition', icon: 'trophy-outline', desc: 'Contests, esports & matches' },
  { id: 'exhibition', label: 'Exhibition / Expo', icon: 'easel-outline', desc: 'Showcases, art & product demos' },
  { id: 'seminar', label: 'Seminar / Talk', icon: 'bulb-outline', desc: 'Lectures & knowledge sharing' },
  { id: 'party', label: 'Social / Mixer', icon: 'musical-notes-outline', desc: 'Celebrations, mixers & parties' },
  { id: 'gathering', label: 'Community Meetup', icon: 'people-outline', desc: 'Casual or formal community meetups' },
  { id: 'other', label: 'Other Event', icon: 'sparkles-outline', desc: 'Multi-track or custom event' },
];

const CAPACITY_PRESETS = [25, 50, 100, 250, 500];

function formatTime12h(hour: number, minute: number): string {
  const period = hour >= 12 ? 'PM' : 'AM';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  const minStr = minute < 10 ? `0${minute}` : `${minute}`;
  return `${h12}:${minStr} ${period}`;
}

export function CreateEventModal({
  visible,
  currentUserId,
  onClose,
  onEventCreated,
}: CreateEventModalProps) {
  const { colors, isDark } = useAppTheme();
  // Wizard state: 1, 2, 3
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1);
  const totalSteps = 3;

  // -------------------------------------------------------------
  // Step 1: Event Basics
  // -------------------------------------------------------------
  const [title, setTitle] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<EventCategory>('hackathon');
  const [description, setDescription] = useState('');
  const [rules, setRules] = useState('');
  const [organizerName, setOrganizerName] = useState('FORAY Community');
  const [coverUri, setCoverUri] = useState<string | null>(null);

  // Date & Time
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    d.setHours(10, 0, 0, 0);
    return d;
  });
  const [startHour24, setStartHour24] = useState(10);
  const [startMinute, setStartMinute] = useState(0);
  const [endHour24, setEndHour24] = useState(17);
  const [endMinute, setEndMinute] = useState(0);
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [activeTimePicker, setActiveTimePicker] = useState<'start' | 'end' | null>(null);

  // -------------------------------------------------------------
  // Step 2: Location
  // -------------------------------------------------------------
  const [locationType, setLocationType] = useState<EventLocationType>('venue');
  // Mode: Venue
  const [selectedVenue, setSelectedVenue] = useState<ForayVenue | null>(REGISTERED_FORAY_VENUES[0] || null);
  const [venueSearchQuery, setVenueSearchQuery] = useState('');

  // Mode: Custom Location
  const [customPlaceName, setCustomPlaceName] = useState('');
  const [customAddress, setCustomAddress] = useState('');
  const [customDirections, setCustomDirections] = useState('');

  // Places Search
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchingGeocode, setIsSearchingGeocode] = useState(false);
  const [searchResults, setSearchResults] = useState<{ name: string; address: string; lat: number; lng: number }[]>([]);
  const [selectedSearchResult, setSelectedSearchResult] = useState<{ name: string; address: string; lat: number; lng: number } | null>(null);

  // Map Pin
  const [mapPinCoords, setMapPinCoords] = useState<[number, number]>([77.5946, 12.9716]); // Bengaluru
  const [mapResolvedAddress, setMapResolvedAddress] = useState('Bengaluru City Center');
  const [isResolvingAddress, setIsResolvingAddress] = useState(false);

  // Online
  const [onlineMeetingUrl, setOnlineMeetingUrl] = useState('');
  const [onlinePlatform, setOnlinePlatform] = useState('Google Meet');

  // -------------------------------------------------------------
  // Step 3: Registration & Participation
  // -------------------------------------------------------------
  // Explicit choice: 'instant' vs 'approval'
  const [registrationMode, setRegistrationMode] = useState<'instant' | 'approval'>('instant');
  const [capacityMode, setCapacityMode] = useState<'unlimited' | 'preset' | 'custom'>('preset');
  const [selectedCapacity, setSelectedCapacity] = useState<number>(100);
  const [customCapacityText, setCustomCapacityText] = useState('150');
  const [hasDeadline, setHasDeadline] = useState(false);
  const [deadlineDaysBefore, setDeadlineDaysBefore] = useState(1);

  // Screening questions
  const [showQuestions, setShowQuestions] = useState(false);
  const [questions, setQuestions] = useState<EventRegistrationQuestion[]>([
    {
      id: 'q_default_1',
      label: 'What is your organization or university affiliation?',
      fieldType: 'short_text',
      isRequired: true,
      sortOrder: 0,
    },
  ]);

  // Submission state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const creationRequestIdRef = useRef<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Filtered Venues
  const filteredVenues = useMemo(() => {
    if (!venueSearchQuery.trim()) return REGISTERED_FORAY_VENUES;
    const q = venueSearchQuery.toLowerCase();
    return REGISTERED_FORAY_VENUES.filter(
      (v) =>
        v.name.toLowerCase().includes(q) ||
        v.address.toLowerCase().includes(q) ||
        v.category.toLowerCase().includes(q)
    );
  }, [venueSearchQuery]);

  // Pick Cover Banner
  const handlePickCover = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        AppAlert.alert('Permission Required', 'Please allow photo library access to upload a cover poster.');
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [16, 9],
        quality: 0.85,
      });
      if (!res.canceled && res.assets?.[0]?.uri) {
        setCoverUri(res.assets[0].uri);
      }
    } catch {
      AppAlert.alert('Error', 'Could not open photo library.');
    }
  };

  // Search Places handler
  const handleSearchLocations = async () => {
    if (!searchQuery.trim()) return;
    try {
      setIsSearchingGeocode(true);
      const results = await Location.geocodeAsync(searchQuery.trim());
      if (results && results.length > 0) {
        const mapped = await Promise.all(
          results.slice(0, 4).map(async (r) => {
            let addr = searchQuery.trim();
            try {
              const rev = await Location.reverseGeocodeAsync({ latitude: r.latitude, longitude: r.longitude });
              if (rev.length > 0) {
                const item = rev[0];
                addr = [item.name, item.street, item.city, item.region].filter(Boolean).join(', ');
              }
            } catch {}
            return {
              name: searchQuery.trim(),
              address: addr,
              lat: r.latitude,
              lng: r.longitude,
            };
          })
        );
        setSearchResults(mapped);
        setSelectedSearchResult(mapped[0]);
      } else {
        AppAlert.alert('No Results', 'Could not locate that venue. Try searching with city name.');
      }
    } catch {
      AppAlert.alert('Search Error', 'Could not search location.');
    } finally {
      setIsSearchingGeocode(false);
    }
  };

  // Current Location handler
  const handleUseCurrentLocation = async () => {
    setIsSearchingGeocode(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        AppAlert.alert('Permission Denied', 'Location permission is required.');
        return;
      }
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      if (loc?.coords) {
        let addr = 'Current Location';
        try {
          const rev = await Location.reverseGeocodeAsync({
            latitude: loc.coords.latitude,
            longitude: loc.coords.longitude,
          });
          if (rev && rev[0]) {
            const item = rev[0];
            addr = [item.name, item.street, item.subregion || item.city, item.region]
              .filter(Boolean)
              .join(', ');
          }
        } catch {}
        const curResult = { name: 'Current Location', address: addr, lat: loc.coords.latitude, lng: loc.coords.longitude };
        setSearchResults([curResult]);
        setSelectedSearchResult(curResult);
        setSearchQuery(addr);
      }
    } catch (err) {
      console.warn('[CreateEvent] current location error:', err);
    } finally {
      setIsSearchingGeocode(false);
    }
  };

  // Map pin move handler
  const handleMapPinMove = async (coords: [number, number]) => {
    setMapPinCoords(coords);
    setIsResolvingAddress(true);
    try {
      const [lng, lat] = coords;
      const rev = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
      if (rev && rev[0]) {
        const item = rev[0];
        const addr = [item.name, item.street, item.subregion || item.city, item.region]
          .filter(Boolean)
          .join(', ');
        setMapResolvedAddress(addr || `${lat.toFixed(4)}, ${lng.toFixed(4)}`);
      }
    } catch {
      setMapResolvedAddress(`${coords[1].toFixed(4)}, ${coords[0].toFixed(4)}`);
    } finally {
      setIsResolvingAddress(false);
    }
  };

  // Resolved Location
  const getResolvedLocation = useCallback(() => {
    if (locationType === 'venue' && selectedVenue) {
      return { name: selectedVenue.name, address: selectedVenue.address, lat: selectedVenue.latitude, lng: selectedVenue.longitude };
    }
    if (locationType === 'custom') {
      const fullAddr = customAddress ? `${customPlaceName}, ${customAddress}` : customPlaceName;
      return { name: fullAddr || 'Custom Location', address: customAddress || customPlaceName, lat: undefined, lng: undefined };
    }
    if (locationType === 'search' && selectedSearchResult) {
      return { name: selectedSearchResult.name, address: selectedSearchResult.address, lat: selectedSearchResult.lat, lng: selectedSearchResult.lng };
    }
    if (locationType === 'map') {
      return { name: mapResolvedAddress, address: mapResolvedAddress, lat: mapPinCoords[1], lng: mapPinCoords[0] };
    }
    if (locationType === 'online') {
      return { name: `Online · ${onlinePlatform}`, address: onlineMeetingUrl };
    }
    return { name: 'To Be Decided in Chat' };
  }, [locationType, selectedVenue, selectedSearchResult, customPlaceName, customAddress, mapResolvedAddress, mapPinCoords, onlinePlatform, onlineMeetingUrl]);

  // Validation
  const handleNextStep = () => {
    setErrorMsg(null);
    if (currentStep === 1) {
      if (!title.trim() || title.trim().length < 3) {
        setErrorMsg('Please enter an event title (at least 3 characters).');
        return;
      }
      if (!organizerName.trim()) {
        setErrorMsg('Please enter the organizer name or team.');
        return;
      }
      setCurrentStep(2);
    } else if (currentStep === 2) {
      if (locationType === 'custom' && !customPlaceName.trim()) {
        setErrorMsg('Please enter a place or meeting point name for your custom location.');
        return;
      }
      if (locationType === 'online' && onlineMeetingUrl.trim() && !onlineMeetingUrl.startsWith('http')) {
        setErrorMsg('Meeting link must start with https:// or http://');
        return;
      }
      setCurrentStep(3);
    }
  };

  const handlePrevStep = () => {
    setErrorMsg(null);
    if (currentStep > 1) {
      setCurrentStep((prev) => (prev - 1) as 1 | 2 | 3);
    } else {
      onClose();
    }
  };

  // Final Publish Handler
  const handlePublishEvent = async () => {
    if (isSubmitting) return;

    try {
      setIsSubmitting(true);
      setErrorMsg(null);

      if (!creationRequestIdRef.current) {
        creationRequestIdRef.current = `evt_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
      }

      const loc = getResolvedLocation();

      const s = new Date(startDate);
      s.setHours(startHour24, startMinute, 0, 0);
      const startIso = s.toISOString();

      const e = new Date(startDate);
      e.setHours(endHour24, endMinute, 0, 0);
      // Guarantee end is strictly after start
      if (e.getTime() <= s.getTime()) {
        e.setTime(s.getTime() + 4 * 60 * 60 * 1000); // Default to +4 hours
      }
      const endIso = e.toISOString();

      const capacity =
        capacityMode === 'unlimited'
          ? null
          : capacityMode === 'custom'
          ? parseInt(customCapacityText, 10) || 100
          : selectedCapacity;

      const requiresApproval = registrationMode === 'approval';

      const created = await EventService.createEvent(
        currentUserId,
        {
          title: title.trim(),
          description: description.trim(),
          rules: rules.trim() || undefined,
          category: selectedCategory,
          coverUrl: coverUri,
          organizerName: organizerName.trim(),
          tags: [selectedCategory, 'Event'],
          startDate: startIso,
          endDate: endIso,
          isUndecidedSchedule: false,
          timezone: 'Asia/Kolkata',
          locationType,
          locationName: loc.name,
          locationAddress: loc.address,
          latitude: loc.lat || null,
          longitude: loc.lng || null,
          onlineMeetingUrl: onlineMeetingUrl.trim() || undefined,
          onlineInstructions: customDirections.trim() || undefined,
          isLocationHidden: false,
          visibility: 'public',
          requiresApproval,
          capacityLimit: capacity,
          isPaid: false,
          ticketPriceInr: 0,
          status: 'published',
          creationRequestId: creationRequestIdRef.current,
        },
        requiresApproval && showQuestions ? questions : undefined
      );

      creationRequestIdRef.current = null;
      onEventCreated(created);
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not create event. Please verify details and retry.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const formattedDateString = useMemo(() => {
    const isToday = new Date().toDateString() === startDate.toDateString();
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const isTomorrow = tomorrow.toDateString() === startDate.toDateString();

    const datePrefix = isToday
      ? 'Today'
      : isTomorrow
      ? 'Tomorrow'
      : startDate.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });

    const startTimeStr = formatTime12h(startHour24, startMinute);
    const endTimeStr = formatTime12h(endHour24, endMinute);

    return `${datePrefix} · ${startTimeStr} – ${endTimeStr}`;
  }, [startDate, startHour24, startMinute, endHour24, endMinute]);

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]} edges={['top', 'bottom']}>
        <StatusBar barStyle={isDark ? "light-content" : "dark-content"} backgroundColor={colors.bg} />
        <KeyboardAvoidingView
          style={styles.keyboardContainer}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {/* 3-Step Progress Indicator */}
          <View style={styles.progressRow}>
            <View style={[styles.progressBar, { backgroundColor: colors.borderSubtle }, currentStep >= 1 && [styles.progressBarActive, { backgroundColor: colors.accent }]]} />
            <View style={[styles.progressBar, { backgroundColor: colors.borderSubtle }, currentStep >= 2 && [styles.progressBarActive, { backgroundColor: colors.accent }]]} />
            <View style={[styles.progressBar, { backgroundColor: colors.borderSubtle }, currentStep >= 3 && [styles.progressBarActive, { backgroundColor: colors.accent }]]} />
          </View>

          {/* Header */}
          <View style={[styles.header, { borderBottomColor: colors.borderSubtle }]}>
            <TouchableOpacity onPress={handlePrevStep} style={[styles.navBtn, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]} activeOpacity={0.7}>
              <Ionicons
                name={currentStep === 1 ? 'close' : 'arrow-back'}
                size={20}
                color={colors.textPrimary}
              />
            </TouchableOpacity>

            <View style={styles.headerTitleWrap}>
              <Text style={[styles.stepTag, { color: colors.accent }]}>
                STEP {currentStep} OF {totalSteps}
              </Text>
              <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>
                {currentStep === 1
                  ? 'Event Basics'
                  : currentStep === 2
                  ? 'Location'
                  : 'Registration & Capacity'}
              </Text>
            </View>

            <View style={{ width: 36 }} />
          </View>

          {/* Error Banner */}
          {!!errorMsg && (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle" size={18} color="#FB7185" style={{ marginRight: 8 }} />
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          )}

          {/* Body Content */}
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* ========================================================= */}
            {/* STEP 1: EVENT BASICS                                      */}
            {/* ========================================================= */}
            {currentStep === 1 && (
              <View style={styles.stepBlock}>
                <Text style={styles.stepHeading}>What is your event?</Text>
                <Text style={styles.stepSubtitle}>
                  Set title, category, organizer, date & time, and cover image.
                </Text>

                {/* Banner Upload */}
                <TouchableOpacity style={styles.bannerPicker} onPress={handlePickCover} activeOpacity={0.8}>
                  {coverUri ? (
                    <Image source={{ uri: coverUri }} style={styles.bannerImg} />
                  ) : (
                    <View style={styles.bannerPlaceholder}>
                      <Ionicons name="image-outline" size={30} color="#F43F5E" />
                      <Text style={styles.bannerUploadText}>Upload Event Poster (16:9)</Text>
                    </View>
                  )}
                </TouchableOpacity>

                {/* Event Title */}
                <Text style={styles.fieldLabel}>EVENT TITLE</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="e.g. Bengaluru AI Hackathon 2026, Summer Fest"
                  placeholderTextColor="#64748B"
                  value={title}
                  onChangeText={setTitle}
                  maxLength={80}
                />

                {/* Event Category Selector */}
                <Text style={[styles.fieldLabel, { marginTop: 18 }]}>EVENT TYPE / CATEGORY</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryScroll}>
                  {EVENT_CATEGORIES.map((cat) => {
                    const isSel = selectedCategory === cat.id;
                    return (
                      <TouchableOpacity
                        key={cat.id}
                        style={[styles.categoryChip, isSel && styles.categoryChipSelected]}
                        onPress={() => setSelectedCategory(cat.id)}
                        activeOpacity={0.8}
                      >
                        <Ionicons
                          name={cat.icon}
                          size={15}
                          color={isSel ? '#0B0E14' : '#9CA3AF'}
                          style={{ marginRight: 6 }}
                        />
                        <Text style={[styles.categoryChipText, isSel && styles.categoryChipTextSelected]}>
                          {cat.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>

                {/* Organizer Name */}
                <Text style={[styles.fieldLabel, { marginTop: 18 }]}>ORGANIZER NAME / TEAM</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="e.g. FORAY Tech Club, Design Guild"
                  placeholderTextColor="#64748B"
                  value={organizerName}
                  onChangeText={setOrganizerName}
                />

                {/* Short Description */}
                <Text style={[styles.fieldLabel, { marginTop: 18 }]}>SHORT DESCRIPTION</Text>
                <TextInput
                  style={[styles.textInput, styles.multilineInput]}
                  placeholder="What can attendees expect? Agenda, keynotes, prizes or eligibility..."
                  placeholderTextColor="#64748B"
                  value={description}
                  onChangeText={setDescription}
                  multiline
                  numberOfLines={3}
                  maxLength={600}
                />

                {/* Rules & Guidelines */}
                <Text style={[styles.fieldLabel, { marginTop: 18 }]}>RULES & GUIDELINES (OPTIONAL)</Text>
                <TextInput
                  style={[styles.textInput, styles.multilineInput]}
                  placeholder="Participant expectations, code of conduct, eligibility criteria, or dress code..."
                  placeholderTextColor="#64748B"
                  value={rules}
                  onChangeText={setRules}
                  multiline
                  numberOfLines={3}
                  maxLength={600}
                />

                {/* Date & Time */}
                <Text style={[styles.fieldLabel, { marginTop: 18 }]}>DATE & TIME</Text>
                <View style={styles.dateTimeCard}>
                  <View style={styles.dateRow}>
                    <TouchableOpacity
                      style={styles.datePickerBtn}
                      onPress={() => setIsCalendarOpen(!isCalendarOpen)}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="calendar-outline" size={17} color="#F43F5E" style={{ marginRight: 8 }} />
                      <Text style={styles.datePickerBtnText}>
                        {startDate.toLocaleDateString([], {
                          weekday: 'short',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </Text>
                      <Ionicons
                        name={isCalendarOpen ? 'chevron-up' : 'chevron-down'}
                        size={15}
                        color="#64748B"
                        style={{ marginLeft: 6 }}
                      />
                    </TouchableOpacity>

                    {/* Start Time */}
                    <TouchableOpacity
                      style={styles.timePickerBtn}
                      onPress={() => setActiveTimePicker('start')}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="time-outline" size={17} color="#38BDF8" style={{ marginRight: 6 }} />
                      <Text style={styles.timePickerBtnText}>
                        {formatTime12h(startHour24, startMinute)}
                      </Text>
                    </TouchableOpacity>

                    {/* End Time */}
                    <TouchableOpacity
                      style={styles.timePickerBtn}
                      onPress={() => setActiveTimePicker('end')}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="flag-outline" size={17} color="#10B981" style={{ marginRight: 6 }} />
                      <Text style={styles.timePickerBtnText}>
                        {formatTime12h(endHour24, endMinute)}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {/* Calendar view if open */}
                  {isCalendarOpen && (
                    <View style={styles.calendarContainer}>
                      <AppleMonthlyCalendarView
                        mode="single"
                        selectedDate={startDate}
                        onSelectDate={(d) => {
                          const updated = new Date(d);
                          updated.setHours(startHour24, startMinute, 0, 0);
                          setStartDate(updated);
                          setIsCalendarOpen(false);
                        }}
                      />
                    </View>
                  )}
                </View>
              </View>
            )}

            {/* ========================================================= */}
            {/* STEP 2: LOCATION                                          */}
            {/* ========================================================= */}
            {currentStep === 2 && (
              <View style={styles.stepBlock}>
                <Text style={styles.stepHeading}>Where is the event happening?</Text>
                <Text style={styles.stepSubtitle}>
                  Choose a FORAY venue, search a venue/city, pin on map, host online, or decide later.
                </Text>

                {/* Location Mode Tabs */}
                <View style={styles.modeTabsRow}>
                  <TouchableOpacity
                    style={[styles.modeTab, locationType === 'venue' && styles.modeTabActive]}
                    onPress={() => setLocationType('venue')}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name="shield-checkmark"
                      size={15}
                      color={locationType === 'venue' ? '#F43F5E' : '#9CA3AF'}
                    />
                    <Text style={[styles.modeTabText, locationType === 'venue' && styles.modeTabTextActive]}>
                      FORAY Venue
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.modeTab, locationType === 'custom' && styles.modeTabActive]}
                    onPress={() => setLocationType('custom')}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name="business-outline"
                      size={15}
                      color={locationType === 'custom' ? '#F43F5E' : '#9CA3AF'}
                    />
                    <Text style={[styles.modeTabText, locationType === 'custom' && styles.modeTabTextActive]}>
                      Custom Location
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.modeTab, locationType === 'search' && styles.modeTabActive]}
                    onPress={() => setLocationType('search')}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name="search-outline"
                      size={15}
                      color={locationType === 'search' ? '#38BDF8' : '#9CA3AF'}
                    />
                    <Text style={[styles.modeTabText, locationType === 'search' && styles.modeTabTextActive]}>
                      Search
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.modeTab, locationType === 'map' && styles.modeTabActive]}
                    onPress={() => setLocationType('map')}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name="map-outline"
                      size={15}
                      color={locationType === 'map' ? '#F59E0B' : '#9CA3AF'}
                    />
                    <Text style={[styles.modeTabText, locationType === 'map' && styles.modeTabTextActive]}>
                      Map Pin
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.modeTab, locationType === 'online' && styles.modeTabActive]}
                    onPress={() => setLocationType('online')}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name="globe-outline"
                      size={15}
                      color={locationType === 'online' ? '#A78BFA' : '#9CA3AF'}
                    />
                    <Text style={[styles.modeTabText, locationType === 'online' && styles.modeTabTextActive]}>
                      Online
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.modeTab, locationType === 'tbd' && styles.modeTabActive]}
                    onPress={() => setLocationType('tbd')}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name="help-circle-outline"
                      size={15}
                      color={locationType === 'tbd' ? '#EC4899' : '#9CA3AF'}
                    />
                    <Text style={[styles.modeTabText, locationType === 'tbd' && styles.modeTabTextActive]}>
                      Decide Later
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Mode A: FORAY Venue */}
                {locationType === 'venue' && (
                  <View style={styles.modeContentBox}>
                    <View style={styles.searchBar}>
                      <Ionicons name="search" size={17} color="#64748B" style={{ marginRight: 8 }} />
                      <TextInput
                        style={styles.searchInput}
                        placeholder="Filter verified turfs & auditoriums..."
                        placeholderTextColor="#64748B"
                        value={venueSearchQuery}
                        onChangeText={setVenueSearchQuery}
                      />
                    </View>

                    <ScrollView
                      style={{ maxHeight: 260 }}
                      nestedScrollEnabled
                      showsVerticalScrollIndicator={false}
                    >
                      {filteredVenues.map((v) => {
                        const isSel = selectedVenue?.id === v.id;
                        return (
                          <TouchableOpacity
                            key={v.id}
                            style={[styles.venueRow, isSel && styles.venueRowSelected]}
                            onPress={() => setSelectedVenue(v)}
                            activeOpacity={0.8}
                          >
                            <View style={{ flex: 1 }}>
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                <Text style={styles.venueName}>{v.name}</Text>
                                <View style={styles.verifiedBadge}>
                                  <Ionicons name="checkmark-circle" size={12} color="#10B981" />
                                  <Text style={styles.verifiedBadgeText}>Verified</Text>
                                </View>
                              </View>
                              <Text style={styles.venueAddress} numberOfLines={1}>
                                {v.address}
                              </Text>
                            </View>
                            <Ionicons
                              name={isSel ? 'radio-button-on' : 'radio-button-off'}
                              size={20}
                              color={isSel ? '#F43F5E' : '#4B5563'}
                            />
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </View>
                )}

                {/* Mode B: Custom Location */}
                {locationType === 'custom' && (
                  <View style={styles.modeContentBox}>
                    <Text style={styles.fieldLabel}>PLACE / MEETING POINT NAME *</Text>
                    <TextInput
                      style={styles.textInput}
                      placeholder="e.g. Bangalore Palace Grounds, Convention Hall 3"
                      placeholderTextColor="#64748B"
                      value={customPlaceName}
                      onChangeText={setCustomPlaceName}
                    />

                    <Text style={[styles.fieldLabel, { marginTop: 14 }]}>ADDRESS OR AREA</Text>
                    <TextInput
                      style={styles.textInput}
                      placeholder="e.g. Vasanth Nagar, Bengaluru, Karnataka"
                      placeholderTextColor="#64748B"
                      value={customAddress}
                      onChangeText={setCustomAddress}
                    />

                    <Text style={[styles.fieldLabel, { marginTop: 14 }]}>
                      ADDITIONAL DIRECTIONS / MEETING INSTRUCTIONS (OPTIONAL)
                    </Text>
                    <TextInput
                      style={[styles.textInput, styles.multilineInput]}
                      placeholder="e.g. Enter through Gate 4, registration desk in main foyer..."
                      placeholderTextColor="#64748B"
                      value={customDirections}
                      onChangeText={setCustomDirections}
                      multiline
                      numberOfLines={2}
                    />
                  </View>
                )}

                {/* Mode C: Search Places */}
                {locationType === 'search' && (
                  <View style={styles.modeContentBox}>
                    <View style={styles.searchBar}>
                      <TextInput
                        style={styles.searchInput}
                        placeholder="Search landmark, campus, convention center..."
                        placeholderTextColor="#64748B"
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                        onSubmitEditing={handleSearchLocations}
                        returnKeyType="search"
                      />
                      <TouchableOpacity
                        style={styles.searchActionBtn}
                        onPress={handleSearchLocations}
                        activeOpacity={0.7}
                      >
                        {isSearchingGeocode ? (
                          <ActivityIndicator size="small" color="#0B0E14" />
                        ) : (
                          <Text style={styles.searchActionText}>Search</Text>
                        )}
                      </TouchableOpacity>
                    </View>

                    <TouchableOpacity
                      style={styles.currentLocationBtn}
                      onPress={handleUseCurrentLocation}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="navigate-outline" size={16} color="#38BDF8" style={{ marginRight: 8 }} />
                      <Text style={styles.currentLocationBtnText}>Use My Current Location</Text>
                    </TouchableOpacity>

                    {searchResults.length > 0 && (
                      <View style={{ marginTop: 12 }}>
                        {searchResults.map((r, idx) => {
                          const isSel = selectedSearchResult?.address === r.address;
                          return (
                            <TouchableOpacity
                              key={idx}
                              style={[styles.resultItem, isSel && styles.resultItemSelected]}
                              onPress={() => setSelectedSearchResult(r)}
                              activeOpacity={0.8}
                            >
                              <Ionicons
                                name="location"
                                size={18}
                                color={isSel ? '#38BDF8' : '#64748B'}
                                style={{ marginRight: 10 }}
                              />
                              <Text style={styles.resultItemText} numberOfLines={2}>
                                {r.address}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    )}
                  </View>
                )}

                {/* Mode C: Map Pin */}
                {locationType === 'map' && (
                  <View style={styles.modeContentBox}>
                    <Text style={styles.mapHintText}>Tap or drag camera to pinpoint location:</Text>
                    <View style={styles.mapContainer}>
                      <NativeMapLibreView
                        initialCenterCoordinates={mapPinCoords}
                        initialZoom={14}
                        onCameraChange={(center) => handleMapPinMove([center[0], center[1]])}
                        style={{ flex: 1, borderRadius: 14 }}
                      />
                      <View style={styles.mapPinOverlay} pointerEvents="none">
                        <Ionicons name="location" size={36} color="#F43F5E" />
                      </View>
                    </View>

                    <View style={styles.resolvedAddressBar}>
                      {isResolvingAddress ? (
                        <ActivityIndicator size="small" color="#F43F5E" style={{ marginRight: 8 }} />
                      ) : (
                        <Ionicons name="pin" size={16} color="#F43F5E" style={{ marginRight: 8 }} />
                      )}
                      <Text style={styles.resolvedAddressText} numberOfLines={2}>
                        {mapResolvedAddress}
                      </Text>
                    </View>
                  </View>
                )}

                {/* Mode D: Online */}
                {locationType === 'online' && (
                  <View style={styles.modeContentBox}>
                    <Text style={styles.fieldLabel}>PLATFORM</Text>
                    <View style={styles.platformRow}>
                      {['Google Meet', 'Zoom', 'Discord', 'Custom Link'].map((p) => {
                        const isSel = onlinePlatform === p;
                        return (
                          <TouchableOpacity
                            key={p}
                            style={[styles.platformPill, isSel && styles.platformPillSelected]}
                            onPress={() => setOnlinePlatform(p)}
                            activeOpacity={0.8}
                          >
                            <Text
                              style={[
                                styles.platformPillText,
                                isSel && styles.platformPillTextSelected,
                              ]}
                            >
                              {p}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>

                    <Text style={[styles.fieldLabel, { marginTop: 14 }]}>MEETING LINK (OPTIONAL)</Text>
                    <TextInput
                      style={styles.textInput}
                      placeholder="https://meet.google.com/..."
                      placeholderTextColor="#64748B"
                      value={onlineMeetingUrl}
                      onChangeText={setOnlineMeetingUrl}
                      autoCapitalize="none"
                    />
                  </View>
                )}

                {/* Mode E: Decide Later */}
                {locationType === 'tbd' && (
                  <View style={styles.tbdCard}>
                    <Ionicons name="chatbubbles-outline" size={32} color="#EC4899" />
                    <Text style={styles.tbdTitle}>Decide Later in Chat</Text>
                    <Text style={styles.tbdSubtitle}>
                      No fixed venue yet? Publish the event now and announce the exact venue in the event updates feed.
                    </Text>
                  </View>
                )}

                {/* Selected Location Summary */}
                <View style={styles.locationSummaryBadge}>
                  <Ionicons name="location-sharp" size={16} color="#F43F5E" style={{ marginRight: 8 }} />
                  <Text style={styles.locationSummaryText} numberOfLines={1}>
                    {getResolvedLocation().name}
                  </Text>
                </View>
              </View>
            )}

            {/* ========================================================= */}
            {/* STEP 3: REGISTRATION & PARTICIPATION                      */}
            {/* ========================================================= */}
            {currentStep === 3 && (
              <View style={styles.stepBlock}>
                <Text style={styles.stepHeading}>How do attendees join?</Text>
                <Text style={styles.stepSubtitle}>
                  Choose registration mode, capacity limit, and optional screening questions.
                </Text>

                {/* Two Explicit Choice Cards */}
                <View style={styles.joinChoiceContainer}>
                  {/* Instant RSVP Card */}
                  <TouchableOpacity
                    style={[
                      styles.choiceCard,
                      registrationMode === 'instant' && styles.choiceCardInstantActive,
                    ]}
                    onPress={() => setRegistrationMode('instant')}
                    activeOpacity={0.85}
                  >
                    <View style={styles.choiceCardHeader}>
                      <View style={[styles.choiceIconBox, { backgroundColor: 'rgba(16, 185, 129, 0.16)' }]}>
                        <Ionicons name="flash" size={20} color="#10B981" />
                      </View>
                      <View style={styles.choiceBadgeInstant}>
                        <Text style={styles.choiceBadgeInstantText}>INSTANT CONFIRMATION</Text>
                      </View>
                    </View>

                    <Text style={styles.choiceTitle}>Instant RSVP</Text>
                    <Text style={styles.choiceDesc}>
                      Anyone can register immediately until capacity is reached. Attendees receive an instant pass/ticket.
                    </Text>

                    <View style={styles.choiceRadioRow}>
                      <Ionicons
                        name={registrationMode === 'instant' ? 'checkmark-circle' : 'ellipse-outline'}
                        size={22}
                        color={registrationMode === 'instant' ? '#10B981' : '#4B5563'}
                      />
                      <Text
                        style={[
                          styles.choiceRadioLabel,
                          registrationMode === 'instant' && { color: '#10B981', fontFamily: FontFamily.bold },
                        ]}
                      >
                        {registrationMode === 'instant' ? 'Selected' : 'Select Instant RSVP'}
                      </Text>
                    </View>
                  </TouchableOpacity>

                  {/* Application / Approval Card */}
                  <TouchableOpacity
                    style={[
                      styles.choiceCard,
                      registrationMode === 'approval' && styles.choiceCardApprovalActive,
                    ]}
                    onPress={() => setRegistrationMode('approval')}
                    activeOpacity={0.85}
                  >
                    <View style={styles.choiceCardHeader}>
                      <View style={[styles.choiceIconBox, { backgroundColor: 'rgba(244, 63, 94, 0.16)' }]}>
                        <Ionicons name="shield-checkmark" size={20} color="#F43F5E" />
                      </View>
                      <View style={styles.choiceBadgeApproval}>
                        <Text style={styles.choiceBadgeApprovalText}>ORGANIZER APPROVAL</Text>
                      </View>
                    </View>

                    <Text style={styles.choiceTitle}>Application / Approval</Text>
                    <Text style={styles.choiceDesc}>
                      Attendees must submit an RSVP request or application. You review and approve each attendee.
                    </Text>

                    <View style={styles.choiceRadioRow}>
                      <Ionicons
                        name={registrationMode === 'approval' ? 'checkmark-circle' : 'ellipse-outline'}
                        size={22}
                        color={registrationMode === 'approval' ? '#F43F5E' : '#4B5563'}
                      />
                      <Text
                        style={[
                          styles.choiceRadioLabel,
                          registrationMode === 'approval' && { color: '#F43F5E', fontFamily: FontFamily.bold },
                        ]}
                      >
                        {registrationMode === 'approval' ? 'Selected' : 'Select Approval Required'}
                      </Text>
                    </View>
                  </TouchableOpacity>
                </View>

                {/* Capacity Limit */}
                <Text style={[styles.fieldLabel, { marginTop: 20 }]}>CAPACITY LIMIT</Text>
                <View style={styles.limitRow}>
                  <TouchableOpacity
                    style={[styles.limitPill, capacityMode === 'unlimited' && styles.limitPillSelected]}
                    onPress={() => setCapacityMode('unlimited')}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.limitPillText,
                        capacityMode === 'unlimited' && styles.limitPillTextSelected,
                      ]}
                    >
                      Unlimited
                    </Text>
                  </TouchableOpacity>

                  {CAPACITY_PRESETS.map((cap) => {
                    const isSel = capacityMode === 'preset' && selectedCapacity === cap;
                    return (
                      <TouchableOpacity
                        key={cap}
                        style={[styles.limitPill, isSel && styles.limitPillSelected]}
                        onPress={() => {
                          setCapacityMode('preset');
                          setSelectedCapacity(cap);
                        }}
                        activeOpacity={0.8}
                      >
                        <Text style={[styles.limitPillText, isSel && styles.limitPillTextSelected]}>
                          {cap}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}

                  <TouchableOpacity
                    style={[styles.limitPill, capacityMode === 'custom' && styles.limitPillSelected]}
                    onPress={() => setCapacityMode('custom')}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.limitPillText,
                        capacityMode === 'custom' && styles.limitPillTextSelected,
                      ]}
                    >
                      Custom
                    </Text>
                  </TouchableOpacity>
                </View>

                {capacityMode === 'custom' && (
                  <View style={{ marginTop: 10 }}>
                    <TextInput
                      style={styles.textInput}
                      placeholder="Enter attendee limit (e.g. 300)"
                      placeholderTextColor="#64748B"
                      keyboardType="number-pad"
                      value={customCapacityText}
                      onChangeText={setCustomCapacityText}
                    />
                  </View>
                )}

                {/* Optional Registration Questions (Only if Approval Required) */}
                {registrationMode === 'approval' && (
                  <View style={styles.screeningBox}>
                    <View style={styles.screeningToggleRow}>
                      <View style={{ flex: 1, paddingRight: 10 }}>
                        <Text style={styles.screeningTitle}>Application Questions (Optional)</Text>
                        <Text style={styles.screeningDesc}>
                          Ask applicants 1 or 2 questions when they apply to the event.
                        </Text>
                      </View>
                      <Switch
                        value={showQuestions}
                        onValueChange={setShowQuestions}
                        trackColor={{ false: '#292D32', true: '#F43F5E' }}
                        thumbColor="#FFFFFF"
                      />
                    </View>

                    {showQuestions && (
                      <View style={styles.questionsList}>
                        {questions.map((q, idx) => (
                          <View key={q.id} style={styles.questionInputBox}>
                            <Text style={styles.questionNumLabel}>Question {idx + 1}</Text>
                            <TextInput
                              style={styles.questionTextInput}
                              placeholder="e.g. What is your GitHub profile or portfolio?"
                              placeholderTextColor="#64748B"
                              value={q.label}
                              onChangeText={(val) => {
                                setQuestions((prev) =>
                                  prev.map((item) => (item.id === q.id ? { ...item, label: val } : item))
                                );
                              }}
                            />
                          </View>
                        ))}

                        {questions.length < 3 && (
                          <TouchableOpacity
                            style={styles.addQuestionBtn}
                            onPress={() => {
                              setQuestions((prev) => [
                                ...prev,
                                {
                                  id: `q_${Date.now()}`,
                                  label: '',
                                  fieldType: 'short_text',
                                  isRequired: true,
                                  sortOrder: prev.length,
                                },
                              ]);
                            }}
                            activeOpacity={0.8}
                          >
                            <Ionicons name="add" size={16} color="#F43F5E" style={{ marginRight: 6 }} />
                            <Text style={styles.addQuestionBtnText}>Add Another Question</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    )}
                  </View>
                )}

                {/* Compact Review Card */}
                <Text style={[styles.fieldLabel, { marginTop: 22 }]}>EVENT PREVIEW</Text>
                <View style={styles.reviewCard}>
                  <View style={styles.reviewHeader}>
                    <Text style={styles.reviewTitle} numberOfLines={1}>
                      {title || 'Untitled Event'}
                    </Text>
                    <View style={styles.reviewCategoryBadge}>
                      <Text style={styles.reviewCategoryText}>{selectedCategory.toUpperCase()}</Text>
                    </View>
                  </View>

                  <View style={styles.reviewItemRow}>
                    <Ionicons name="person-outline" size={15} color="#94A3B8" style={{ marginRight: 8 }} />
                    <Text style={styles.reviewItemText}>Hosted by {organizerName}</Text>
                  </View>

                  <View style={styles.reviewItemRow}>
                    <Ionicons name="calendar-outline" size={15} color="#F43F5E" style={{ marginRight: 8 }} />
                    <Text style={styles.reviewItemText}>{formattedDateString}</Text>
                  </View>

                  <View style={styles.reviewItemRow}>
                    <Ionicons name="location-outline" size={15} color="#38BDF8" style={{ marginRight: 8 }} />
                    <Text style={styles.reviewItemText} numberOfLines={1}>
                      {getResolvedLocation().name}
                    </Text>
                  </View>

                  <View style={styles.reviewItemRow}>
                    <Ionicons
                      name={registrationMode === 'instant' ? 'flash-outline' : 'shield-checkmark-outline'}
                      size={15}
                      color={registrationMode === 'instant' ? '#10B981' : '#F43F5E'}
                      style={{ marginRight: 8 }}
                    />
                    <Text style={styles.reviewItemText}>
                      {registrationMode === 'instant' ? 'Instant RSVP' : 'Approval Required'} ·{' '}
                      {capacityMode === 'unlimited'
                        ? 'Unlimited capacity'
                        : `${capacityMode === 'custom' ? customCapacityText : selectedCapacity} capacity`}
                    </Text>
                  </View>

                  {!!description.trim() && (
                    <View style={styles.reviewItemRow}>
                      <Ionicons name="document-text-outline" size={15} color="#94A3B8" style={{ marginRight: 8 }} />
                      <Text style={styles.reviewItemText} numberOfLines={2}>
                        About: {description.trim()}
                      </Text>
                    </View>
                  )}

                  {!!rules.trim() && (
                    <View style={styles.reviewItemRow}>
                      <Ionicons name="shield-checkmark-outline" size={15} color="#F59E0B" style={{ marginRight: 8 }} />
                      <Text style={[styles.reviewItemText, { color: '#FDE68A' }]} numberOfLines={2}>
                        Rules: {rules.trim()}
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            )}
          </ScrollView>

          {/* Bottom Fixed Action Bar */}
          <View style={styles.footer}>
            {currentStep < totalSteps ? (
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={handleNextStep}
                activeOpacity={0.85}
              >
                <Text style={styles.primaryBtnText}>
                  {currentStep === 1 ? 'Continue to Location' : 'Continue to Registration'}
                </Text>
                <Ionicons name="arrow-forward" size={18} color="#0B0E14" style={{ marginLeft: 8 }} />
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={[styles.primaryBtn, styles.publishBtn]}
                onPress={handlePublishEvent}
                disabled={isSubmitting}
                activeOpacity={0.85}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Text style={styles.publishBtnText}>Create Event</Text>
                    <Ionicons name="checkmark-circle" size={18} color="#FFFFFF" style={{ marginLeft: 8 }} />
                  </>
                )}
              </TouchableOpacity>
            )}
          </View>

          {/* Apple Clock Time Picker Modal */}
          <AppleClockTimePickerModal
            visible={activeTimePicker !== null}
            title={activeTimePicker === 'start' ? 'Start Time' : 'End Time'}
            initialHours={activeTimePicker === 'start' ? startHour24 : endHour24}
            initialMinutes={activeTimePicker === 'start' ? startMinute : endMinute}
            accentColor="#F43F5E"
            allowUndecided={false}
            onSelectUndecided={() => {}}
            onConfirm={(h24, min) => {
              if (activeTimePicker === 'start') {
                setStartHour24(h24);
                setStartMinute(min);
              } else {
                setEndHour24(h24);
                setEndMinute(min);
              }
              setActiveTimePicker(null);
            }}
            onClose={() => setActiveTimePicker(null)}
          />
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
    gap: 6,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 4,
  },
  progressBar: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#1E232B',
  },
  progressBarActive: {
    backgroundColor: '#F43F5E',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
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
    color: '#F43F5E',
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
    backgroundColor: 'rgba(244, 63, 94, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(244, 63, 94, 0.3)',
    marginHorizontal: 16,
    marginTop: 10,
    padding: 12,
    borderRadius: 12,
  },
  errorText: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    color: '#FB7185',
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
    fontSize: 22,
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  stepSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 13.5,
    color: '#9CA3AF',
    marginTop: 4,
    marginBottom: 18,
    lineHeight: 19,
  },
  bannerPicker: {
    height: 140,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#16191D',
    borderWidth: 1,
    borderColor: '#292D32',
    borderStyle: 'dashed',
    marginBottom: 16,
  },
  bannerImg: {
    width: '100%',
    height: '100%',
  },
  bannerPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  bannerUploadText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#9CA3AF',
  },
  fieldLabel: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
    color: '#9CA3AF',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  textInput: {
    backgroundColor: '#16191D',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#292D32',
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: '#FFFFFF',
    fontFamily: FontFamily.medium,
    fontSize: 14.5,
  },
  multilineInput: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  categoryScroll: {
    gap: 8,
    paddingVertical: 4,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#16191D',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#292D32',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  categoryChipSelected: {
    backgroundColor: '#F43F5E',
    borderColor: '#F43F5E',
  },
  categoryChipText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#E5E7EB',
  },
  categoryChipTextSelected: {
    color: '#FFFFFF',
    fontFamily: FontFamily.bold,
  },
  dateTimeCard: {
    backgroundColor: '#16191D',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#292D32',
    padding: 14,
  },
  dateRow: {
    flexDirection: 'row',
    gap: 10,
  },
  datePickerBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0B0E14',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#292D32',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  datePickerBtnText: {
    flex: 1,
    fontFamily: FontFamily.bold,
    fontSize: 13.5,
    color: '#FFFFFF',
  },
  timePickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0B0E14',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#292D32',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  timePickerBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    color: '#FFFFFF',
  },
  calendarContainer: {
    marginTop: 12,
    backgroundColor: '#0B0E14',
    borderRadius: 12,
    padding: 10,
  },
  modeTabsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 14,
  },
  modeTab: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#16191D',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#292D32',
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 6,
  },
  modeTabActive: {
    backgroundColor: '#1F242D',
    borderColor: '#FFFFFF',
  },
  modeTabText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#9CA3AF',
  },
  modeTabTextActive: {
    color: '#FFFFFF',
    fontFamily: FontFamily.bold,
  },
  modeContentBox: {
    backgroundColor: '#16191D',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#292D32',
    padding: 14,
    marginBottom: 14,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0B0E14',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#292D32',
    paddingHorizontal: 12,
    height: 42,
  },
  searchInput: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#FFFFFF',
  },
  searchActionBtn: {
    backgroundColor: '#F43F5E',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  searchActionText: {
    fontFamily: FontFamily.bold,
    fontSize: 11.5,
    color: '#FFFFFF',
  },
  venueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#20252D',
  },
  venueRowSelected: {
    backgroundColor: 'rgba(244, 63, 94, 0.08)',
    borderRadius: 8,
    paddingHorizontal: 8,
  },
  venueName: {
    fontFamily: FontFamily.bold,
    fontSize: 13.5,
    color: '#FFFFFF',
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 1,
    gap: 3,
  },
  verifiedBadgeText: {
    fontFamily: FontFamily.bold,
    fontSize: 9.5,
    color: '#10B981',
  },
  venueAddress: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#9CA3AF',
    marginTop: 2,
  },
  currentLocationBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    paddingVertical: 6,
  },
  currentLocationBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 12.5,
    color: '#38BDF8',
  },
  resultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#20252D',
  },
  resultItemSelected: {
    backgroundColor: 'rgba(56, 189, 248, 0.1)',
    borderRadius: 6,
    paddingHorizontal: 6,
  },
  resultItemText: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    color: '#E5E7EB',
  },
  mapHintText: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#9CA3AF',
    marginBottom: 8,
  },
  mapContainer: {
    height: 180,
    borderRadius: 14,
    overflow: 'hidden',
    position: 'relative',
  },
  mapPinOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 24,
  },
  resolvedAddressBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
  },
  resolvedAddressText: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    color: '#E5E7EB',
  },
  platformRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  platformPill: {
    backgroundColor: '#0B0E14',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#292D32',
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  platformPillSelected: {
    borderColor: '#A78BFA',
    backgroundColor: 'rgba(167, 139, 250, 0.15)',
  },
  platformPillText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#9CA3AF',
  },
  platformPillTextSelected: {
    color: '#A78BFA',
    fontFamily: FontFamily.bold,
  },
  tbdCard: {
    alignItems: 'center',
    backgroundColor: '#16191D',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#292D32',
    padding: 22,
    marginBottom: 14,
  },
  tbdTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    color: '#FFFFFF',
    marginTop: 10,
  },
  tbdSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    color: '#9CA3AF',
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 18,
  },
  locationSummaryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#16191D',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#292D32',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  locationSummaryText: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#FFFFFF',
  },
  joinChoiceContainer: {
    gap: 12,
  },
  choiceCard: {
    backgroundColor: '#16191D',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#292D32',
    padding: 16,
  },
  choiceCardInstantActive: {
    borderColor: '#10B981',
    backgroundColor: 'rgba(16, 185, 129, 0.08)',
  },
  choiceCardApprovalActive: {
    borderColor: '#F43F5E',
    backgroundColor: 'rgba(244, 63, 94, 0.08)',
  },
  choiceCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  choiceIconBox: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceBadgeInstant: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  choiceBadgeInstantText: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    color: '#10B981',
    letterSpacing: 0.6,
  },
  choiceBadgeApproval: {
    backgroundColor: 'rgba(244, 63, 94, 0.15)',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  choiceBadgeApprovalText: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    color: '#F43F5E',
    letterSpacing: 0.6,
  },
  choiceTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 17,
    color: '#FFFFFF',
    marginBottom: 4,
  },
  choiceDesc: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#9CA3AF',
    lineHeight: 18,
    marginBottom: 12,
  },
  choiceRadioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.06)',
  },
  choiceRadioLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    color: '#9CA3AF',
  },
  limitRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  limitPill: {
    backgroundColor: '#16191D',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#292D32',
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  limitPillSelected: {
    backgroundColor: '#F43F5E',
    borderColor: '#F43F5E',
  },
  limitPillText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#E5E7EB',
  },
  limitPillTextSelected: {
    color: '#FFFFFF',
    fontFamily: FontFamily.bold,
  },
  screeningBox: {
    backgroundColor: '#16191D',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#292D32',
    padding: 14,
    marginTop: 18,
  },
  screeningToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  screeningTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
    color: '#FFFFFF',
  },
  screeningDesc: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#9CA3AF',
    marginTop: 2,
    lineHeight: 16,
  },
  questionsList: {
    marginTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#242932',
    paddingTop: 12,
    gap: 10,
  },
  questionInputBox: {
    gap: 4,
  },
  questionNumLabel: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
    color: '#F43F5E',
  },
  questionTextInput: {
    backgroundColor: '#0B0E14',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#292D32',
    paddingHorizontal: 12,
    paddingVertical: 8,
    color: '#FFFFFF',
    fontFamily: FontFamily.regular,
    fontSize: 13,
  },
  addQuestionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  addQuestionBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 12.5,
    color: '#F43F5E',
  },
  reviewCard: {
    backgroundColor: '#16191D',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#292D32',
    padding: 16,
    gap: 10,
  },
  reviewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#242932',
  },
  reviewTitle: {
    flex: 1,
    fontFamily: FontFamily.bold,
    fontSize: 16,
    color: '#FFFFFF',
    marginRight: 8,
  },
  reviewCategoryBadge: {
    backgroundColor: 'rgba(244, 63, 94, 0.15)',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  reviewCategoryText: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
    color: '#F43F5E',
  },
  reviewItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  reviewItemText: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#D1D5DB',
  },
  footer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.06)',
    backgroundColor: '#0B0E14',
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F43F5E',
    borderRadius: 14,
    height: 50,
  },
  publishBtn: {
    backgroundColor: '#F43F5E',
  },
  primaryBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 15.5,
    color: '#FFFFFF',
  },
  publishBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 15.5,
    color: '#FFFFFF',
  },
});

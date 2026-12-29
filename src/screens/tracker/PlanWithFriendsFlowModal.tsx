// src/screens/tracker/PlanWithFriendsFlowModal.tsx
// Foray Universal Plan Activities — Complete 3-Screen Reference Implementation
// Screen 1: Plan Activities (Upcoming / Past, 7-Day Strip, Scenic Daily Highlight, Date-grouped Cards, + Create New Plan)
// Screen 2: Create New Plan (4-Step Guided Wizard: Activity -> Date & Time -> Details -> Review)
// Screen 3: Review Plan (Hero Card, Section summaries with Edit controls, Reminders, Create action)
// Screen 4: Plan Details (Full metadata, Invitee list with RSVP badges, Directions, Edit, Cancel, Delete)

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Image,
  Platform,
  StatusBar,
  ActivityIndicator,
  Switch,
  Alert,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { FontFamily, FontSize, Radii, Spacing, useAppTheme } from '../../theme';
import {
  friendPlanService,
  FriendPlan,
  PlanRsvpStatus,
  PlanStatus,
  CreateFriendPlanInput,
  PlanAttendee,
} from '../../services/friend-plan.service';
import { MobileNotificationService } from '../../services/mobile-notification.service';
import { ConnectionService } from '../../services/connection.service';
import { useAuth } from '../../hooks/useAuth';
import { AppDialog } from '../../components/ui';
import { PlanDetailsContent } from './PlanDetailsScreen';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export interface PlanWithFriendsFlowModalProps {
  visible?: boolean;
  onClose?: () => void;
  onPlanConfirmed?: (plan: FriendPlan) => void;
  onOpenChat?: (plan: FriendPlan) => void;
  initialPlan?: FriendPlan | null;
  initialScreen?: 'list' | 'wizard' | 'details';
}

// ─────────────────────────────────────────────────────────────────────────────
// CATALOG DATA & PRESETS
// ─────────────────────────────────────────────────────────────────────────────

interface ActivityCatalogItem {
  id: string;
  name: string;
  category: 'Sports' | 'Outdoor' | 'Wellness' | 'Creative' | 'Learning' | 'Fitness' | 'Other';
  description: string;
  image: string;
  defaultVenueName: string;
  defaultVenueAddress: string;
  iconName: keyof typeof Ionicons.glyphMap;
  badgeColor: string;
  defaultTags: string[];
}

const ACTIVITIES_CATALOG: ActivityCatalogItem[] = [
  {
    id: 'badminton',
    name: 'Badminton',
    category: 'Sports',
    description: 'Play a match with friends',
    image: 'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?w=600&auto=format&fit=crop&q=80',
    defaultVenueName: 'Play Arena',
    defaultVenueAddress: 'Yelahanka, Bangalore',
    iconName: 'tennisball',
    badgeColor: '#00E676',
    defaultTags: ['Sport', 'Indoor', 'With Friends'],
  },
  {
    id: 'football',
    name: 'Football',
    category: 'Sports',
    description: 'Organize a game',
    image: 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?w=600&auto=format&fit=crop&q=80',
    defaultVenueName: 'Bangalore Football Turf',
    defaultVenueAddress: 'Kalyan Nagar, Bangalore',
    iconName: 'football',
    badgeColor: '#8B5CF6',
    defaultTags: ['Sport', 'Outdoor', 'Solo'],
  },
  {
    id: 'hiking',
    name: 'Hiking',
    category: 'Outdoor',
    description: 'Explore trails and nature',
    image: 'https://images.unsplash.com/photo-1551632811-561732d1e306?w=600&auto=format&fit=crop&q=80',
    defaultVenueName: 'Nandi Hills Trailhead',
    defaultVenueAddress: 'Nandi Hills, Chikkaballapur',
    iconName: 'trail-sign',
    badgeColor: '#F97316',
    defaultTags: ['Adventure', 'Outdoor', 'Group'],
  },
  {
    id: 'cycling',
    name: 'Cycling',
    category: 'Outdoor',
    description: 'Ride and stay fit',
    image: 'https://images.unsplash.com/photo-1544197150-b99a580bb7a8?w=600&auto=format&fit=crop&q=80',
    defaultVenueName: 'Cubbon Park Loop',
    defaultVenueAddress: 'Cubbon Park, Bangalore',
    iconName: 'bicycle',
    badgeColor: '#38BDF8',
    defaultTags: ['Sport', 'Outdoor', 'With Friends'],
  },
  {
    id: 'gym',
    name: 'Gym',
    category: 'Fitness',
    description: 'Plan a workout session',
    image: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=600&auto=format&fit=crop&q=80',
    defaultVenueName: 'Cult Fit Indiranagar',
    defaultVenueAddress: '100ft Road, Indiranagar, Bangalore',
    iconName: 'barbell',
    badgeColor: '#A855F7',
    defaultTags: ['Fitness', 'Indoor', 'Solo'],
  },
  {
    id: 'yoga',
    name: 'Yoga',
    category: 'Wellness',
    description: 'Join a class or practice',
    image: 'https://images.unsplash.com/photo-1545205597-3d9d02c29597?w=600&auto=format&fit=crop&q=80',
    defaultVenueName: 'Sattva Yoga Studio',
    defaultVenueAddress: 'Koramangala 4th Block, Bangalore',
    iconName: 'flower',
    badgeColor: '#EC4899',
    defaultTags: ['Wellness', 'Indoor', 'Group'],
  },
  {
    id: 'running',
    name: 'Running',
    category: 'Outdoor',
    description: 'Go for a run',
    image: 'https://images.unsplash.com/photo-1552674605-db6ffd4facb5?w=600&auto=format&fit=crop&q=80',
    defaultVenueName: 'Sankey Tank Perimeter',
    defaultVenueAddress: 'Sadashivanagar, Bangalore',
    iconName: 'walk',
    badgeColor: '#00E676',
    defaultTags: ['Sport', 'Outdoor', 'Solo'],
  },
  {
    id: 'coding',
    name: 'Coding',
    category: 'Learning',
    description: 'Hackathon & project build sprint',
    image: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=600&auto=format&fit=crop&q=80',
    defaultVenueName: 'Third Wave Coffee',
    defaultVenueAddress: 'Indiranagar 12th Main, Bangalore',
    iconName: 'code-slash',
    badgeColor: '#3B82F6',
    defaultTags: ['Tech', 'Indoor', 'With Friends'],
  },
  {
    id: 'cooking',
    name: 'Cooking',
    category: 'Creative',
    description: 'Bake and prepare artisan recipes',
    image: 'https://images.unsplash.com/photo-1556910103-1c02745aae4d?w=600&auto=format&fit=crop&q=80',
    defaultVenueName: 'Culinary Art Studio',
    defaultVenueAddress: 'Lavelle Road, Bangalore',
    iconName: 'restaurant',
    badgeColor: '#F59E0B',
    defaultTags: ['Creative', 'Indoor', 'Group'],
  },
  {
    id: 'reading',
    name: 'Reading',
    category: 'Learning',
    description: 'Book club discussion & silent study',
    image: 'https://images.unsplash.com/photo-1497633762265-9d179a990aa6?w=600&auto=format&fit=crop&q=80',
    defaultVenueName: 'Atta Galatta',
    defaultVenueAddress: 'Indiranagar, Bangalore',
    iconName: 'book',
    badgeColor: '#FBBF24',
    defaultTags: ['Learning', 'Indoor', 'With Friends'],
  },
];

const CATEGORY_TABS = ['Popular', 'Sports', 'Outdoor', 'Wellness', 'Creative', 'Learning', 'Fitness'];

const SUGGESTED_VENUES = [
  { name: 'Play Arena', address: 'Yelahanka, Bangalore' },
  { name: 'Bangalore Football Turf', address: 'Kalyan Nagar, Bangalore' },
  { name: 'Nandi Hills Trailhead', address: 'Nandi Hills, Chikkaballapur' },
  { name: 'Cubbon Park Loop', address: 'Cubbon Park, Bangalore' },
  { name: 'Cult Fit Studio', address: '100ft Road, Indiranagar, Bangalore' },
  { name: 'Third Wave Coffee', address: 'Indiranagar 12th Main, Bangalore' },
];

const TIME_PRESETS = [
  { label: 'Morning', start: '7:00 AM', end: '8:30 AM' },
  { label: 'Noon', start: '12:00 PM', end: '1:30 PM' },
  { label: 'Evening', start: '5:00 PM', end: '6:30 PM' },
  { label: 'Night', start: '7:30 PM', end: '9:00 PM' },
];

const REMINDER_OPTIONS = [
  { label: '10 minutes before', minutes: 10 },
  { label: '30 minutes before', minutes: 30 },
  { label: '1 hour before', minutes: 60 },
  { label: '1 day before', minutes: 1440 },
];

// Helper: Format Date to ISO string YYYY-MM-DD
function toIsoDate(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// Helper: Format Date to display e.g. "Thu, 30 Oct 2026"
function toDisplayDate(d: Date): string {
  return d.toLocaleDateString('en-US', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN COMPONENT: PlanWithFriendsFlowModal
// ─────────────────────────────────────────────────────────────────────────────

export const PlanWithFriendsFlowModal = React.memo(function PlanWithFriendsFlowModal({
  visible = true,
  onClose,
  onPlanConfirmed,
  onOpenChat,
  initialPlan,
  initialScreen,
}: PlanWithFriendsFlowModalProps) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { colors, isDark } = useAppTheme();

  // Unified Apple Warm Sun Yellow visual identity (#F9DE4F / #D97706)
  const yellowPrimary = '#F9DE4F';
  const yellowAccent = isDark ? '#F9DE4F' : '#D97706';
  const yellowBg = isDark ? 'rgba(249, 222, 79, 0.12)' : '#FEFCE8';
  const yellowBorder = isDark ? 'rgba(249, 222, 79, 0.28)' : 'rgba(217, 119, 6, 0.22)';

  // Navigation mode: 'list' (Screen 1) | 'wizard' (Step 1-4) | 'details' (Screen 4)
  const [currentScreen, setCurrentScreen] = useState<'list' | 'wizard' | 'details'>('list');
  const [activeTab, setActiveTab] = useState<'Upcoming' | 'Past'>('Upcoming');

  // Filter & Selected date for list
  const [selectedDateFilter, setSelectedDateFilter] = useState<string | null>(null);

  // Plans data
  const [plans, setPlans] = useState<FriendPlan[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedPlanForDetails, setSelectedPlanForDetails] = useState<FriendPlan | null>(null);

  // User's connections for friend invitation
  const [connections, setConnections] = useState<any[]>([]);

  // Wizard state (Steps 1 to 4)
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3 | 4>(1);
  const [isEditingExisting, setIsEditingExisting] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);

  // Step 1: Activity
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Popular');
  const [selectedActivity, setSelectedActivity] = useState<ActivityCatalogItem>(ACTIVITIES_CATALOG[0]);

  // Step 2: Date & Time
  const [planDate, setPlanDate] = useState<Date>(() => new Date());
  const [startTime, setStartTime] = useState('5:00 PM');
  const [endTime, setEndTime] = useState('6:30 PM');

  // Step 3: Details
  const [venueName, setVenueName] = useState(ACTIVITIES_CATALOG[0].defaultVenueName);
  const [venueAddress, setVenueAddress] = useState(ACTIVITIES_CATALOG[0].defaultVenueAddress);
  const [isCustomVenue, setIsCustomVenue] = useState(false);
  const [participationType, setParticipationType] = useState<'friends' | 'solo' | 'group'>('friends');
  const [invitedFriends, setInvitedFriends] = useState<{ id: string; name: string; avatarUrl?: string }[]>([]);
  const [notes, setNotes] = useState('Friendly match. Bring own racket if possible.');
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [reminderMinutes, setReminderMinutes] = useState(30);

  // Saving / Submitting feedback
  const [isSubmitting, setIsSubmitting] = useState(false);

  // ───────────────────────────────────────────────────────────────────────────
  // INITIAL LOAD
  // ───────────────────────────────────────────────────────────────────────────

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const userId = user?.id || 'default_user';
      const [fetchedPlans, conns] = await Promise.all([
        friendPlanService.getPlans(userId).catch(() => []),
        user?.id ? ConnectionService.getAcceptedConnections(user.id).catch(() => []) : Promise.resolve([]),
      ]);
      setPlans(fetchedPlans || []);
      setConnections(conns || []);
    } catch (err) {
      console.warn('[PlanWithFriendsFlowModal] error loading plans:', err);
    } finally {
      setIsLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    if (visible) {
      loadData();
      if (initialPlan) {
        setSelectedPlanForDetails(initialPlan);
        setCurrentScreen('details');
      } else if (initialScreen) {
        setCurrentScreen(initialScreen);
      } else {
        setCurrentScreen('list');
      }
      setSelectedDateFilter(null);
    }
  }, [visible, initialPlan, initialScreen, loadData]);

  // Generate 7-day strip from today for calendar
  const weekDays = useMemo(() => {
    const list = [];
    const today = new Date();
    for (let i = 0; i < 7; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      const iso = toIsoDate(d);
      list.push({
        iso,
        dayOfWeek: d.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase(),
        dayNumber: d.getDate(),
        fullDate: d,
        isToday: i === 0,
      });
    }
    return list;
  }, []);

  // Filter plans based on Upcoming / Past tabs and selected horizontal date
  const filteredPlans = useMemo(() => {
    const nowIso = toIsoDate(new Date());

    return plans.filter((p) => {
      // Tab filter
      if (activeTab === 'Upcoming') {
        const isUpcomingStatus = p.status === 'upcoming';
        const isUpcomingDate = !p.targetDate || p.targetDate >= nowIso;
        if (!isUpcomingStatus || !isUpcomingDate) return false;
      } else {
        const isPast = p.status === 'completed' || p.status === 'cancelled' || (p.targetDate && p.targetDate < nowIso);
        if (!isPast) return false;
      }

      // Date filter from horizontal selector
      if (selectedDateFilter) {
        if (p.targetDate !== selectedDateFilter) return false;
      }

      return true;
    });
  }, [plans, activeTab, selectedDateFilter]);

  // Group filtered plans by date for the section headers
  const groupedPlans = useMemo(() => {
    const groups: { [dateStr: string]: { label: string; dateStr: string; items: FriendPlan[] } } = {};
    const todayIso = toIsoDate(new Date());
    const tomorrowIso = toIsoDate(new Date(Date.now() + 86400000));

    filteredPlans.forEach((plan) => {
      const target = plan.targetDate || todayIso;
      let label = plan.dateStr;

      if (target === todayIso) {
        label = `Today • ${plan.dateStr.split(',')[0]}, ${plan.dateStr.split(',')[1]?.trim() || ''}`;
      } else if (target === tomorrowIso) {
        label = `Tomorrow • ${plan.dateStr.split(',')[0]}, ${plan.dateStr.split(',')[1]?.trim() || ''}`;
      }

      if (!groups[target]) {
        groups[target] = {
          label,
          dateStr: target,
          items: [],
        };
      }
      groups[target].items.push(plan);
    });

    // Sort by date ascending for upcoming, descending for past
    return Object.values(groups).sort((a, b) => {
      if (activeTab === 'Upcoming') {
        return a.dateStr.localeCompare(b.dateStr);
      }
      return b.dateStr.localeCompare(a.dateStr);
    });
  }, [filteredPlans, activeTab]);

  // Count planned activities for today
  const todayPlannedCount = useMemo(() => {
    const todayIso = toIsoDate(new Date());
    return plans.filter((p) => p.status === 'upcoming' && p.targetDate === todayIso).length;
  }, [plans]);

  // Step 1 activity search & category filter
  const filteredCatalogActivities = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return ACTIVITIES_CATALOG.filter((item) => {
      const matchesSearch = !q || item.name.toLowerCase().includes(q) || item.description.toLowerCase().includes(q);
      const matchesCat =
        selectedCategory === 'Popular' ||
        item.category.toLowerCase() === selectedCategory.toLowerCase() ||
        (selectedCategory === 'Fitness' && (item.category === 'Sports' || item.category === 'Fitness'));
      return matchesSearch && matchesCat;
    });
  }, [searchQuery, selectedCategory]);

  // ───────────────────────────────────────────────────────────────────────────
  // WORKFLOW HANDLERS
  // ───────────────────────────────────────────────────────────────────────────

  // Open Create Wizard
  const handleOpenCreateWizard = () => {
    setIsEditingExisting(false);
    setEditingPlanId(null);
    setWizardStep(1);
    setSelectedActivity(ACTIVITIES_CATALOG[0]);
    setPlanDate(new Date());
    setStartTime('5:00 PM');
    setEndTime('6:30 PM');
    setVenueName(ACTIVITIES_CATALOG[0].defaultVenueName);
    setVenueAddress(ACTIVITIES_CATALOG[0].defaultVenueAddress);
    setParticipationType('friends');
    setInvitedFriends([]);
    setNotes('Friendly match. Bring own racket if possible.');
    setReminderEnabled(true);
    setReminderMinutes(30);
    setCurrentScreen('wizard');
  };

  // Open Edit Wizard
  const handleOpenEditWizard = (plan: FriendPlan) => {
    setIsEditingExisting(true);
    setEditingPlanId(plan.id);
    setWizardStep(1);

    // Match catalog item
    const matched = ACTIVITIES_CATALOG.find(
      (a) => a.name.toLowerCase() === plan.activityName.toLowerCase()
    ) || {
      id: 'custom',
      name: plan.activityName,
      category: 'Sports' as const,
      description: 'Custom activity plan',
      image: plan.heroImageUrl || ACTIVITIES_CATALOG[0].image,
      defaultVenueName: plan.venueName,
      defaultVenueAddress: plan.venueAddress,
      iconName: 'tennisball' as const,
      badgeColor: '#00E676',
      defaultTags: plan.tags || ['Sport', 'With Friends'],
    };

    setSelectedActivity(matched);
    setStartTime(plan.startTime || '5:00 PM');
    setEndTime(plan.endTime || '6:30 PM');
    setVenueName(plan.venueName);
    setVenueAddress(plan.venueAddress);
    setParticipationType(plan.participationType || 'friends');
    setNotes(plan.message || '');
    setReminderEnabled(plan.reminderEnabled ?? true);
    setReminderMinutes(plan.reminderMinutesBefore || 30);

    // Parse date if valid
    if (plan.targetDate) {
      const parts = plan.targetDate.split('-');
      if (parts.length === 3) {
        setPlanDate(new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10)));
      }
    }

    setCurrentScreen('wizard');
  };

  // Step 1: Select an activity
  const handleSelectActivity = (item: ActivityCatalogItem) => {
    setSelectedActivity(item);
    setVenueName(item.defaultVenueName);
    setVenueAddress(item.defaultVenueAddress);
    setWizardStep(2);
  };

  // Step 2: Validate and continue to Details
  const handleContinueToDetails = () => {
    setWizardStep(3);
  };

  // Step 3: Validate and continue to Review
  const handleContinueToReview = () => {
    setWizardStep(4);
  };

  // Step 4: Submit & Persist Plan (Create or Update)
  const handleSavePlan = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);

    try {
      const userId = user?.id || 'default_user';
      const targetDate = toIsoDate(planDate);
      const dateDisplay = toDisplayDate(planDate);
      const timeStr = `${startTime} – ${endTime}`;

      const tags = [
        selectedActivity.category,
        participationType === 'solo' ? 'Solo' : participationType === 'group' ? 'Group' : 'With Friends',
      ];
      if (venueName.toLowerCase().includes('court') || selectedActivity.name === 'Badminton' || selectedActivity.name === 'Gym') {
        tags.splice(1, 0, 'Indoor');
      } else {
        tags.splice(1, 0, 'Outdoor');
      }

      const attendees: PlanAttendee[] = [
        {
          id: userId,
          name: 'You',
          status: 'going',
        },
        ...invitedFriends.map((f) => ({
          id: f.id,
          name: f.name,
          avatarUrl: f.avatarUrl,
          status: 'going' as PlanRsvpStatus,
        })),
      ];

      let savedPlan: FriendPlan;

      if (isEditingExisting && editingPlanId) {
        // Update existing plan
        savedPlan = await friendPlanService.updatePlan(editingPlanId, {
          activityName: selectedActivity.name,
          activityCategory: selectedActivity.category.toLowerCase(),
          dateStr: dateDisplay,
          targetDate,
          startTime,
          endTime,
          timeStr,
          venueName,
          venueAddress,
          heroImageUrl: selectedActivity.image,
          message: notes,
          privacy: participationType === 'solo' ? 'solo' : 'friends',
          participationType,
          tags,
          attendees,
          reminderEnabled,
          reminderMinutesBefore: reminderMinutes,
        });

        // Reschedule notification
        if (savedPlan.notificationId) {
          await MobileNotificationService.cancelPlanReminder(savedPlan.notificationId);
        }
        if (reminderEnabled) {
          const scheduledDate = new Date(planDate);
          const notificationId = await MobileNotificationService.schedulePlanReminder({
            planId: savedPlan.id,
            activityName: savedPlan.activityName,
            venueName: savedPlan.venueName,
            scheduledAt: scheduledDate,
            minutesBefore: reminderMinutes,
          });
          if (notificationId) {
            await friendPlanService.updatePlan(savedPlan.id, { notificationId });
          }
        }

        AppDialog.success('Plan Updated', `Your changes to ${selectedActivity.name} have been saved.`);
      } else {
        // Create new plan
        const input: CreateFriendPlanInput = {
          creatorId: userId,
          activityName: selectedActivity.name,
          activityCategory: selectedActivity.category.toLowerCase(),
          dateStr: dateDisplay,
          targetDate,
          startTime,
          endTime,
          timeStr,
          venueName,
          venueAddress,
          heroImageUrl: selectedActivity.image,
          message: notes,
          privacy: participationType === 'solo' ? 'solo' : 'friends',
          participationType,
          tags,
          attendees,
          reminderEnabled,
          reminderMinutesBefore: reminderMinutes,
        };

        savedPlan = await friendPlanService.createPlan(input);

        // Schedule notification if reminder enabled
        if (reminderEnabled) {
          const scheduledDate = new Date(planDate);
          const notificationId = await MobileNotificationService.schedulePlanReminder({
            planId: savedPlan.id,
            activityName: savedPlan.activityName,
            venueName: savedPlan.venueName,
            scheduledAt: scheduledDate,
            minutesBefore: reminderMinutes,
          });
          if (notificationId) {
            await friendPlanService.updatePlan(savedPlan.id, { notificationId });
          }
        }

        onPlanConfirmed?.(savedPlan);
        AppDialog.success('Plan Created!', `Your plan for ${selectedActivity.name} on ${dateDisplay} is ready.`);
      }

      await loadData();
      setSelectedPlanForDetails(savedPlan);
      setCurrentScreen('details');
    } catch (err: any) {
      console.warn('[PlanWithFriendsFlowModal] error saving plan:', err);
      AppDialog.error('Save Failed', err?.message || 'Could not save your plan. Please check your network connection.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Cancellation Workflow
  const handleCancelPlan = (plan: FriendPlan) => {
    Alert.alert(
      'Cancel Plan',
      `Are you sure you want to cancel ${plan.activityName}? This will notify any invited participants and cancel reminders.`,
      [
        { text: 'Keep Plan', style: 'cancel' },
        {
          text: 'Cancel Plan',
          style: 'destructive',
          onPress: async () => {
            try {
              if (plan.notificationId) {
                await MobileNotificationService.cancelPlanReminder(plan.notificationId);
              }
              await friendPlanService.cancelPlan(plan.id);
              await loadData();
              if (selectedPlanForDetails?.id === plan.id) {
                setSelectedPlanForDetails((prev) => (prev ? { ...prev, status: 'cancelled', isUpcoming: false } : null));
              }
              AppDialog.info('Plan Cancelled', 'The scheduled activity has been cancelled.');
            } catch (err) {
              AppDialog.error('Error', 'Could not cancel plan. Please try again.');
            }
          },
        },
      ]
    );
  };

  // Deletion Workflow
  const handleDeletePlan = (plan: FriendPlan) => {
    Alert.alert(
      'Delete Plan',
      `Permanently delete ${plan.activityName}? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              if (plan.notificationId) {
                await MobileNotificationService.cancelPlanReminder(plan.notificationId);
              }
              await friendPlanService.deletePlan(plan.id);
              await loadData();
              setSelectedPlanForDetails(null);
              setCurrentScreen('list');
              AppDialog.info('Plan Deleted', 'The plan was permanently removed.');
            } catch (err) {
              AppDialog.error('Error', 'Could not delete plan.');
            }
          },
        },
      ]
    );
  };

  // RSVP toggle
  const handleToggleRsvp = async (plan: FriendPlan, status: PlanRsvpStatus) => {
    try {
      await friendPlanService.updateRsvp(plan.id, status);
      await loadData();
      if (selectedPlanForDetails?.id === plan.id) {
        setSelectedPlanForDetails((prev) => (prev ? { ...prev, myRsvp: status } : null));
      }
    } catch (err) {
      console.warn('[PlanWithFriendsFlowModal] error updating RSVP:', err);
    }
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.container,
          {
            paddingTop: Platform.OS === 'ios' ? 12 : Math.max(insets.top, 16),
            paddingBottom: Math.max(insets.bottom, 16),
          },
        ]}
      >
        <StatusBar barStyle="light-content" backgroundColor="#08090C" />

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* SCREEN 1: PLAN ACTIVITIES (OVERVIEW LIST) */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        {currentScreen === 'list' && (
          <View style={styles.screenView}>
            {/* Top Header */}
            <View style={styles.headerBar}>
              <TouchableOpacity
                style={styles.backCircleBtn}
                onPress={onClose}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel="Go back"
              >
                <Ionicons name="arrow-back" size={20} color="#FFFFFF" />
              </TouchableOpacity>
              <Text style={styles.headerTitle}>Plan Activities</Text>
              <View style={{ width: 40 }} />
            </View>

            {/* Segmented Tabs: Upcoming | Past */}
            <View style={styles.tabsContainer}>
              <View style={styles.segmentedTabsTrack}>
                {(['Upcoming', 'Past'] as const).map((tab) => {
                  const isActive = activeTab === tab;
                  return (
                    <TouchableOpacity
                      key={tab}
                      style={[styles.tabButton, isActive && styles.tabButtonActive]}
                      onPress={() => {
                        setActiveTab(tab);
                        setSelectedDateFilter(null);
                      }}
                      activeOpacity={0.8}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: isActive }}
                    >
                      <Text style={[styles.tabButtonText, isActive && styles.tabButtonTextActive]}>
                        {tab}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Horizontal 7-Day Calendar Strip */}
            <View style={styles.calendarStripWrap}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.calendarStripContent}
              >
                {weekDays.map((d) => {
                  const isSelected = selectedDateFilter === d.iso;
                  return (
                    <TouchableOpacity
                      key={d.iso}
                      style={[styles.datePill, isSelected && styles.datePillActive]}
                      onPress={() => {
                        // Tapping the same date toggles filter off
                        if (isSelected) {
                          setSelectedDateFilter(null);
                        } else {
                          setSelectedDateFilter(d.iso);
                        }
                      }}
                      activeOpacity={0.8}
                      accessibilityRole="button"
                      accessibilityLabel={`${d.dayOfWeek} ${d.dayNumber}`}
                    >
                      <Text style={[styles.datePillDay, isSelected && styles.datePillDayActive]}>
                        {d.dayOfWeek}
                      </Text>
                      <Text style={[styles.datePillNumber, isSelected && styles.datePillNumberActive]}>
                        {d.dayNumber}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>

            {/* Scrollable Content */}
            <ScrollView
              style={styles.scrollArea}
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
            >
              {/* Daily Highlight Banner (only on Upcoming when there are activities) */}
              {activeTab === 'Upcoming' && todayPlannedCount > 0 && !selectedDateFilter && (
                <View style={styles.highlightBanner}>
                  <Image
                    source={{
                      uri: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1000&q=80',
                    }}
                    style={styles.highlightBannerImage}
                  />
                  <View style={styles.highlightOverlay} />
                  <View style={styles.highlightContent}>
                    <Text style={styles.highlightTitle}>Make it a great day!</Text>
                    <Text style={styles.highlightSubtitle}>
                      You have {todayPlannedCount} {todayPlannedCount === 1 ? 'activity' : 'activities'} planned today.
                    </Text>
                  </View>
                </View>
              )}

              {/* Grouped Activity Cards */}
              {isLoading ? (
                <View style={styles.loadingContainer}>
                  <ActivityIndicator size="large" color="#8B5CF6" />
                </View>
              ) : groupedPlans.length === 0 ? (
                <View style={styles.emptyContainer}>
                  <Ionicons name="calendar-outline" size={48} color="#2A2F3D" style={{ marginBottom: 12 }} />
                  <Text style={styles.emptyHeading}>
                    {selectedDateFilter ? 'No Plans for Selected Date' : activeTab === 'Upcoming' ? 'No Upcoming Plans' : 'No Past Plans'}
                  </Text>
                  <Text style={styles.emptyText}>
                    {activeTab === 'Upcoming'
                      ? 'No plans yet. Find something you enjoy and make it happen.'
                      : 'You do not have any past or completed activities recorded.'}
                  </Text>
                  {selectedDateFilter && (
                    <TouchableOpacity
                      style={styles.resetFilterBtn}
                      onPress={() => setSelectedDateFilter(null)}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.resetFilterText}>View All Upcoming Plans</Text>
                    </TouchableOpacity>
                  )}
                </View>
              ) : (
                groupedPlans.map((group) => (
                  <View key={group.dateStr} style={styles.dateGroupContainer}>
                    {/* Date Section Header */}
                    <View style={styles.groupHeaderRow}>
                      <Text style={styles.groupHeaderTitle}>{group.label}</Text>
                      <Text style={styles.groupHeaderCount}>
                        {group.items.length} {group.items.length === 1 ? 'activity' : 'activities'}
                      </Text>
                    </View>

                    {/* Cards in this Date Group */}
                    {group.items.map((plan) => {
                      const badgeBg =
                        plan.activityName === 'Badminton'
                          ? '#8B5CF6'
                          : plan.activityName === 'Football'
                          ? '#A78BFA'
                          : plan.activityName === 'Hiking'
                          ? '#F97316'
                          : plan.activityName === 'Cycling'
                          ? '#38BDF8'
                          : '#8B5CF6';

                      const iconName =
                        plan.activityName === 'Badminton'
                          ? 'tennisball'
                          : plan.activityName === 'Football'
                          ? 'football'
                          : plan.activityName === 'Hiking'
                          ? 'trail-sign'
                          : plan.activityName === 'Cycling'
                          ? 'bicycle'
                          : 'walk';

                      return (
                        <TouchableOpacity
                          key={plan.id}
                          style={styles.activityCard}
                          onPress={() => {
                            setSelectedPlanForDetails(plan);
                            setCurrentScreen('details');
                          }}
                          activeOpacity={0.8}
                          accessibilityRole="button"
                          accessibilityLabel={`View plan for ${plan.activityName}`}
                        >
                          {/* Left: Square Thumbnail */}
                          <Image
                            source={{ uri: plan.heroImageUrl || ACTIVITIES_CATALOG[0].image }}
                            style={styles.cardThumbnail}
                          />

                          {/* Right Content */}
                          <View style={styles.cardInfoCol}>
                            {/* Title & Badge Row */}
                            <View style={styles.cardTitleRow}>
                              <View style={[styles.miniBadge, { backgroundColor: badgeBg }]}>
                                <Ionicons name={iconName as any} size={13} color="#08090C" />
                              </View>
                              <Text style={styles.cardTitle} numberOfLines={1}>
                                {plan.activityName}
                              </Text>
                            </View>

                            {/* Time & Venue */}
                            <Text style={styles.cardTimeText}>
                              {plan.timeStr}
                            </Text>
                            <View style={styles.cardVenueRow}>
                              <Ionicons name="location-sharp" size={13} color="#8E92A0" style={{ marginRight: 4 }} />
                              <Text style={styles.cardVenueText} numberOfLines={1}>
                                {plan.venueName}
                              </Text>
                            </View>

                            {/* Tag Chips */}
                            <View style={styles.cardTagsRow}>
                              {(plan.tags || ['Sport', 'Indoor', 'With Friends']).map((tag, tIdx) => (
                                <View key={tIdx} style={styles.tagChip}>
                                  <Text style={styles.tagChipText}>{tag}</Text>
                                </View>
                              ))}
                            </View>
                          </View>

                          {/* Chevron */}
                          <Ionicons name="chevron-forward" size={18} color="#666666" style={styles.cardChevron} />
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                ))
              )}
            </ScrollView>

            {/* Pinned Bottom Button: + Create New Plan */}
            <View style={styles.bottomBarFixed}>
              <TouchableOpacity
                style={styles.createPlanBtn}
                onPress={handleOpenCreateWizard}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel="Create New Plan"
              >
                <Ionicons name="add" size={22} color="#08090C" style={{ marginRight: 6 }} />
                <Text style={styles.createPlanBtnText}>Create New Plan</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* SCREEN 2: CREATE NEW PLAN (4-STEP GUIDED WIZARD) */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        {currentScreen === 'wizard' && (
          <View style={styles.screenView}>
            {/* Header */}
            <View style={styles.headerBar}>
              <TouchableOpacity
                style={styles.backCircleBtn}
                onPress={() => {
                  if (wizardStep > 1) {
                    setWizardStep((prev) => (prev - 1) as any);
                  } else if (isEditingExisting && selectedPlanForDetails) {
                    setCurrentScreen('details');
                  } else {
                    setCurrentScreen('list');
                  }
                }}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel="Go back"
              >
                <Ionicons name="arrow-back" size={20} color="#FFFFFF" />
              </TouchableOpacity>
              <Text style={styles.headerTitle}>
                {wizardStep === 4 ? 'Review Plan' : isEditingExisting ? 'Edit Plan' : 'Create New Plan'}
              </Text>
              {wizardStep === 4 ? (
                <TouchableOpacity
                  style={styles.createPillBtn}
                  onPress={handleSavePlan}
                  activeOpacity={0.8}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <ActivityIndicator size="small" color="#08090C" />
                  ) : (
                    <Text style={styles.createPillBtnText}>
                      {isEditingExisting ? 'Save' : 'Create'}
                    </Text>
                  )}
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  onPress={() => {
                    if (isEditingExisting && selectedPlanForDetails) {
                      setCurrentScreen('details');
                    } else {
                      setCurrentScreen('list');
                    }
                  }}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text style={styles.cancelTextBtn}>Cancel</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* 4-Step Progress Indicator (Shown on Steps 1 to 4) */}
            <View style={styles.progressContainer}>
              <View style={styles.progressRow}>
                {([1, 2, 3, 4] as const).map((step, idx) => {
                  const isActive = wizardStep === step;
                  const isPassed = wizardStep > step;
                  const label =
                    step === 1 ? 'Activity' : step === 2 ? 'Date & Time' : step === 3 ? 'Details' : 'Review';

                  return (
                    <React.Fragment key={step}>
                      {idx > 0 && (
                        <View style={[styles.progressLine, isPassed && styles.progressLineActive]} />
                      )}
                      <TouchableOpacity
                        style={styles.stepCol}
                        onPress={() => {
                          // Allow jumping back to previous steps
                          if (step < wizardStep) {
                            setWizardStep(step);
                          }
                        }}
                        activeOpacity={0.8}
                      >
                        <View
                          style={[
                            styles.stepCircle,
                            isActive && styles.stepCircleActive,
                            isPassed && styles.stepCirclePassed,
                          ]}
                        >
                          <Text
                            style={[
                              styles.stepNumber,
                              isActive && styles.stepNumberActive,
                              isPassed && styles.stepNumberPassed,
                            ]}
                          >
                            {step}
                          </Text>
                        </View>
                        <Text
                          style={[
                            styles.stepLabel,
                            (isActive || isPassed) && styles.stepLabelActive,
                          ]}
                          numberOfLines={1}
                        >
                          {label}
                        </Text>
                      </TouchableOpacity>
                    </React.Fragment>
                  );
                })}
              </View>
            </View>

            {/* ── STEP 1: CHOOSE AN ACTIVITY ──────────────────────────────── */}
            {wizardStep === 1 && (
              <View style={{ flex: 1 }}>
                <View style={styles.stepSectionHeader}>
                  <Text style={styles.stepHeading}>1. Choose an Activity</Text>
                  <Text style={styles.stepSubheading}>Pick an activity you want to plan.</Text>
                </View>

                {/* Search Bar */}
                <View style={styles.searchBarWrap}>
                  <Ionicons name="search" size={18} color="#8E92A0" style={{ marginRight: 8 }} />
                  <TextInput
                    style={styles.searchInput}
                    placeholder="Search activities..."
                    placeholderTextColor="#5C6070"
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                  />
                  {searchQuery.length > 0 && (
                    <TouchableOpacity onPress={() => setSearchQuery('')}>
                      <Ionicons name="close-circle" size={16} color="#8E92A0" />
                    </TouchableOpacity>
                  )}
                </View>

                {/* Category Filter Pills */}
                <View style={styles.categoryPillsWrap}>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.categoryPillsContent}
                  >
                    {CATEGORY_TABS.map((cat) => {
                      const isSelected = selectedCategory === cat;
                      return (
                        <TouchableOpacity
                          key={cat}
                          style={[styles.categoryPill, isSelected && styles.categoryPillActive]}
                          onPress={() => setSelectedCategory(cat)}
                          activeOpacity={0.8}
                        >
                          <Text
                            style={[
                              styles.categoryPillText,
                              isSelected && styles.categoryPillTextActive,
                            ]}
                          >
                            {cat}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>

                {/* Activity Catalog Rows */}
                <ScrollView
                  style={styles.scrollArea}
                  contentContainerStyle={[styles.scrollContent, { paddingBottom: 40 }]}
                  showsVerticalScrollIndicator={false}
                >
                  {filteredCatalogActivities.map((item) => (
                    <TouchableOpacity
                      key={item.id}
                      style={styles.catalogItemRow}
                      onPress={() => handleSelectActivity(item)}
                      activeOpacity={0.8}
                      accessibilityRole="button"
                      accessibilityLabel={`Select ${item.name}`}
                    >
                      <Image source={{ uri: item.image }} style={styles.catalogThumb} />

                      <View style={styles.catalogInfoCol}>
                        <View style={styles.catalogTitleRow}>
                          <View style={[styles.miniBadge, { backgroundColor: item.badgeColor }]}>
                            <Ionicons name={item.iconName} size={14} color="#08090C" />
                          </View>
                          <Text style={styles.catalogNameText}>{item.name}</Text>
                        </View>
                        <Text style={styles.catalogDescText} numberOfLines={1}>
                          {item.description}
                        </Text>
                      </View>

                      <Ionicons name="chevron-forward" size={18} color="#666666" />
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}

            {/* ── STEP 2: DATE & TIME ─────────────────────────────────────── */}
            {wizardStep === 2 && (
              <ScrollView
                style={styles.scrollArea}
                contentContainerStyle={[styles.scrollContent, { paddingBottom: 40 }]}
                showsVerticalScrollIndicator={false}
              >
                <View style={styles.stepSectionHeader}>
                  <Text style={styles.stepHeading}>2. Date & Time</Text>
                  <Text style={styles.stepSubheading}>When do you want to do this activity?</Text>
                </View>

                {/* Selected Activity Preview Bar */}
                <View style={styles.selectedActivityBar}>
                  <Image source={{ uri: selectedActivity.image }} style={styles.selectedActivityThumb} />
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={styles.selectedActivityName}>{selectedActivity.name}</Text>
                    <Text style={styles.selectedActivitySub}>{selectedActivity.category}</Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => setWizardStep(1)}
                    style={styles.changeBtn}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.changeBtnText}>Change</Text>
                  </TouchableOpacity>
                </View>

                {/* Date Selection */}
                <Text style={styles.fieldSectionLabel}>Select Date</Text>
                <View style={styles.datePresetsGrid}>
                  {[
                    { label: 'Today', d: new Date() },
                    { label: 'Tomorrow', d: new Date(Date.now() + 86400000) },
                    { label: 'This Sat', d: new Date(Date.now() + ((6 - new Date().getDay() + 7) % 7 || 7) * 86400000) },
                    { label: 'This Sun', d: new Date(Date.now() + ((7 - new Date().getDay() + 7) % 7 || 7) * 86400000) },
                  ].map((preset, idx) => {
                    const isSelected = toIsoDate(planDate) === toIsoDate(preset.d);
                    return (
                      <TouchableOpacity
                        key={idx}
                        style={[styles.datePresetCard, isSelected && styles.datePresetCardActive]}
                        onPress={() => setPlanDate(preset.d)}
                        activeOpacity={0.8}
                      >
                        <Text style={[styles.datePresetLabel, isSelected && styles.datePresetLabelActive]}>
                          {preset.label}
                        </Text>
                        <Text style={[styles.datePresetDate, isSelected && styles.datePresetDateActive]}>
                          {preset.d.toLocaleDateString('en-US', { day: 'numeric', month: 'short' })}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Time Slot Presets */}
                <Text style={[styles.fieldSectionLabel, { marginTop: 20 }]}>Time Slot</Text>
                <View style={styles.timePresetsGrid}>
                  {TIME_PRESETS.map((slot, sIdx) => {
                    const isSelected = startTime === slot.start && endTime === slot.end;
                    return (
                      <TouchableOpacity
                        key={sIdx}
                        style={[styles.timePresetCard, isSelected && styles.timePresetCardActive]}
                        onPress={() => {
                          setStartTime(slot.start);
                          setEndTime(slot.end);
                        }}
                        activeOpacity={0.8}
                      >
                        <Text style={[styles.timePresetLabel, isSelected && styles.timePresetLabelActive]}>
                          {slot.label}
                        </Text>
                        <Text style={[styles.timePresetRange, isSelected && styles.timePresetRangeActive]}>
                          {slot.start} – {slot.end}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Custom Time Inputs */}
                <View style={styles.customTimeRow}>
                  <View style={{ flex: 1, marginRight: 10 }}>
                    <Text style={styles.subInputLabel}>Start Time</Text>
                    <TextInput
                      style={styles.textInputBox}
                      value={startTime}
                      onChangeText={setStartTime}
                      placeholder="e.g. 5:00 PM"
                      placeholderTextColor="#5C6070"
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.subInputLabel}>End Time</Text>
                    <TextInput
                      style={styles.textInputBox}
                      value={endTime}
                      onChangeText={setEndTime}
                      placeholder="e.g. 6:30 PM"
                      placeholderTextColor="#5C6070"
                    />
                  </View>
                </View>

                {/* Continue Action */}
                <TouchableOpacity
                  style={[styles.createPlanBtn, { marginTop: 28 }]}
                  onPress={handleContinueToDetails}
                  activeOpacity={0.85}
                >
                  <Text style={styles.createPlanBtnText}>Continue to Details</Text>
                  <Ionicons name="arrow-forward" size={18} color="#08090C" style={{ marginLeft: 6 }} />
                </TouchableOpacity>
              </ScrollView>
            )}

            {/* ── STEP 3: DETAILS (LOCATION & PARTICIPANTS) ────────────────── */}
            {wizardStep === 3 && (
              <ScrollView
                style={styles.scrollArea}
                contentContainerStyle={[styles.scrollContent, { paddingBottom: 40 }]}
                showsVerticalScrollIndicator={false}
              >
                <View style={styles.stepSectionHeader}>
                  <Text style={styles.stepHeading}>3. Details</Text>
                  <Text style={styles.stepSubheading}>Where and with whom are you planning?</Text>
                </View>

                {/* Venue / Location */}
                <Text style={styles.fieldSectionLabel}>Location / Venue</Text>
                <View style={styles.venueCardsWrap}>
                  {SUGGESTED_VENUES.map((v, vIdx) => {
                    const isSelected = venueName === v.name;
                    return (
                      <TouchableOpacity
                        key={vIdx}
                        style={[styles.venueSelectCard, isSelected && styles.venueSelectCardActive]}
                        onPress={() => {
                          setVenueName(v.name);
                          setVenueAddress(v.address);
                          setIsCustomVenue(false);
                        }}
                        activeOpacity={0.8}
                      >
                        <Ionicons
                          name="location"
                          size={18}
                          color={isSelected ? '#8B5CF6' : '#8E92A0'}
                          style={{ marginRight: 10 }}
                        />
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.venueSelectName, isSelected && styles.venueSelectNameActive]}>
                            {v.name}
                          </Text>
                          <Text style={styles.venueSelectAddr}>{v.address}</Text>
                        </View>
                        {isSelected && <Ionicons name="checkmark-circle" size={18} color="#8B5CF6" />}
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Custom Venue Input */}
                <View style={{ marginTop: 12 }}>
                  <Text style={styles.subInputLabel}>Or enter custom venue:</Text>
                  <TextInput
                    style={styles.textInputBox}
                    value={venueName}
                    onChangeText={(val) => {
                      setVenueName(val);
                      setVenueAddress(val);
                      setIsCustomVenue(true);
                    }}
                    placeholder="Venue name or address"
                    placeholderTextColor="#5C6070"
                  />
                </View>

                {/* Participation Mode */}
                <Text style={[styles.fieldSectionLabel, { marginTop: 22 }]}>Who is coming?</Text>
                <View style={styles.participationRow}>
                  {[
                    { mode: 'friends' as const, label: 'With Friends', icon: 'people' },
                    { mode: 'solo' as const, label: 'Solo', icon: 'person' },
                    { mode: 'group' as const, label: 'Open Group', icon: 'globe' },
                  ].map((pMode) => {
                    const isSelected = participationType === pMode.mode;
                    return (
                      <TouchableOpacity
                        key={pMode.mode}
                        style={[styles.participationCard, isSelected && styles.participationCardActive]}
                        onPress={() => setParticipationType(pMode.mode)}
                        activeOpacity={0.8}
                      >
                        <Ionicons
                          name={pMode.icon as any}
                          size={18}
                          color={isSelected ? '#08090C' : '#8E92A0'}
                        />
                        <Text
                          style={[
                            styles.participationText,
                            isSelected && styles.participationTextActive,
                          ]}
                        >
                          {pMode.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Notes Input (Max 200) */}
                <View style={{ marginTop: 22 }}>
                  <View style={styles.notesLabelRow}>
                    <Text style={styles.fieldSectionLabel}>Notes (Optional)</Text>
                    <Text style={styles.charCounter}>{notes.length}/200</Text>
                  </View>
                  <TextInput
                    style={styles.notesInputBox}
                    value={notes}
                    onChangeText={(t) => {
                      if (t.length <= 200) setNotes(t);
                    }}
                    placeholder="e.g. Friendly match. Bring own racket if possible."
                    placeholderTextColor="#5C6070"
                    multiline
                    numberOfLines={3}
                  />
                </View>

                {/* Reminders Switch & Option */}
                <View style={styles.reminderCard}>
                  <View style={styles.reminderHeaderRow}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <Ionicons name="notifications" size={18} color="#8B5CF6" style={{ marginRight: 8 }} />
                      <Text style={styles.reminderTitle}>Notify me before session</Text>
                    </View>
                    <Switch
                      value={reminderEnabled}
                      onValueChange={setReminderEnabled}
                      trackColor={{ false: '#232836', true: '#8B5CF6' }}
                      thumbColor="#FFFFFF"
                    />
                  </View>

                  {reminderEnabled && (
                    <View style={styles.reminderPillsWrap}>
                      {REMINDER_OPTIONS.map((opt) => {
                        const isSelected = reminderMinutes === opt.minutes;
                        return (
                          <TouchableOpacity
                            key={opt.minutes}
                            style={[styles.reminderPill, isSelected && styles.reminderPillActive]}
                            onPress={() => setReminderMinutes(opt.minutes)}
                            activeOpacity={0.8}
                          >
                            <Text
                              style={[
                                styles.reminderPillText,
                                isSelected && styles.reminderPillTextActive,
                              ]}
                            >
                              {opt.label}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  )}
                </View>

                {/* Continue Action */}
                <TouchableOpacity
                  style={[styles.createPlanBtn, { marginTop: 24 }]}
                  onPress={handleContinueToReview}
                  activeOpacity={0.85}
                >
                  <Text style={styles.createPlanBtnText}>Review Plan</Text>
                  <Ionicons name="arrow-forward" size={18} color="#08090C" style={{ marginLeft: 6 }} />
                </TouchableOpacity>
              </ScrollView>
            )}

            {/* ── STEP 4: REVIEW PLAN (SCREEN 3 OF APPROVED SPEC) ─────────── */}
            {wizardStep === 4 && (
              <ScrollView
                style={styles.scrollArea}
                contentContainerStyle={[styles.scrollContent, { paddingBottom: 40 }]}
                showsVerticalScrollIndicator={false}
              >
                {/* Hero Card */}
                <View style={styles.reviewHeroCard}>
                  <Image source={{ uri: selectedActivity.image }} style={styles.reviewHeroThumb} />
                  <View style={styles.reviewHeroContent}>
                    <View style={styles.reviewHeroTitleRow}>
                      <View style={[styles.miniBadge, { backgroundColor: selectedActivity.badgeColor }]}>
                        <Ionicons name={selectedActivity.iconName} size={14} color="#08090C" />
                      </View>
                      <Text style={styles.reviewHeroName}>{selectedActivity.name}</Text>
                      <TouchableOpacity
                        style={styles.heroEditPill}
                        onPress={() => setWizardStep(1)}
                        activeOpacity={0.8}
                      >
                        <Text style={styles.heroEditText}>Edit</Text>
                      </TouchableOpacity>
                    </View>
                    <Text style={styles.reviewHeroSub}>{selectedActivity.description}</Text>

                    {/* Tags */}
                    <View style={styles.reviewTagsRow}>
                      <View style={styles.tagChip}>
                        <Text style={styles.tagChipText}>{selectedActivity.category}</Text>
                      </View>
                      <View style={styles.tagChip}>
                        <Text style={styles.tagChipText}>
                          {selectedActivity.name === 'Badminton' || selectedActivity.name === 'Gym'
                            ? 'Indoor'
                            : 'Outdoor'}
                        </Text>
                      </View>
                      <View style={styles.tagChip}>
                        <Text style={styles.tagChipText}>
                          {participationType === 'solo'
                            ? 'Solo'
                            : participationType === 'group'
                            ? 'Group'
                            : 'With Friends'}
                        </Text>
                      </View>
                    </View>
                  </View>
                </View>

                {/* Section 1: Date & Time */}
                <View style={styles.reviewSectionCard}>
                  <View style={styles.reviewSectionHeader}>
                    <Ionicons name="calendar-outline" size={18} color="#FFFFFF" style={{ marginRight: 8 }} />
                    <Text style={styles.reviewSectionTitle}>Date & Time</Text>
                  </View>

                  <TouchableOpacity
                    style={styles.reviewItemRow}
                    onPress={() => setWizardStep(2)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.reviewItemIconWrap}>
                      <Ionicons name="calendar" size={16} color="#8E92A0" />
                    </View>
                    <Text style={styles.reviewItemLabel}>Date</Text>
                    <Text style={styles.reviewItemValue}>{toDisplayDate(planDate)}</Text>
                    <Ionicons name="chevron-forward" size={16} color="#666666" />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.reviewItemRow}
                    onPress={() => setWizardStep(2)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.reviewItemIconWrap}>
                      <Ionicons name="time" size={16} color="#8E92A0" />
                    </View>
                    <Text style={styles.reviewItemLabel}>Time</Text>
                    <Text style={styles.reviewItemValue}>{startTime} – {endTime}</Text>
                    <Ionicons name="chevron-forward" size={16} color="#666666" />
                  </TouchableOpacity>
                </View>

                {/* Section 2: Location */}
                <View style={styles.reviewSectionCard}>
                  <View style={styles.reviewSectionHeader}>
                    <Ionicons name="location-outline" size={18} color="#FFFFFF" style={{ marginRight: 8 }} />
                    <Text style={styles.reviewSectionTitle}>Location</Text>
                  </View>

                  <TouchableOpacity
                    style={styles.reviewItemRow}
                    onPress={() => setWizardStep(3)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.reviewVenueThumbWrap}>
                      <Ionicons name="business" size={18} color="#8B5CF6" />
                    </View>
                    <View style={{ flex: 1, marginLeft: 10 }}>
                      <Text style={styles.reviewVenueName}>{venueName}</Text>
                      <Text style={styles.reviewVenueAddr}>{venueAddress}</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color="#666666" />
                  </TouchableOpacity>
                </View>

                {/* Section 3: People */}
                <View style={styles.reviewSectionCard}>
                  <View style={styles.reviewSectionHeader}>
                    <Ionicons name="people-outline" size={18} color="#FFFFFF" style={{ marginRight: 8 }} />
                    <Text style={styles.reviewSectionTitle}>People</Text>
                  </View>

                  <TouchableOpacity
                    style={styles.reviewItemRow}
                    onPress={() => setWizardStep(3)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.reviewItemIconWrap}>
                      <Ionicons name="people" size={16} color="#8E92A0" />
                    </View>
                    <View style={{ flex: 1, marginLeft: 10 }}>
                      <Text style={styles.reviewVenueName}>
                        {participationType === 'solo'
                          ? 'Plan Alone (Solo)'
                          : participationType === 'group'
                          ? 'Open Group'
                          : 'With Friends'}
                      </Text>
                      <Text style={styles.reviewVenueAddr}>
                        {participationType === 'solo'
                          ? 'Just you'
                          : `${invitedFriends.length + 1} people going`}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color="#666666" />
                  </TouchableOpacity>
                </View>

                {/* Section 4: Notes (Optional) */}
                <View style={styles.reviewSectionCard}>
                  <View style={styles.reviewSectionHeader}>
                    <Ionicons name="document-text-outline" size={18} color="#FFFFFF" style={{ marginRight: 8 }} />
                    <Text style={styles.reviewSectionTitle}>Notes (Optional)</Text>
                  </View>
                  <Text style={styles.reviewNotesContent}>{notes || 'No notes added.'}</Text>
                  <Text style={styles.reviewCharCount}>{notes.length}/200</Text>
                </View>

                {/* Section 5: Reminders */}
                <View style={styles.reviewSectionCard}>
                  <View style={styles.reviewSectionHeader}>
                    <Ionicons name="notifications-outline" size={18} color="#FFFFFF" style={{ marginRight: 8 }} />
                    <Text style={styles.reviewSectionTitle}>Reminders</Text>
                  </View>

                  <View style={styles.reviewItemRow}>
                    <View style={styles.reviewItemIconWrap}>
                      <Ionicons name="alarm" size={16} color="#8E92A0" />
                    </View>
                    <Text style={styles.reviewItemLabel}>Notify me</Text>
                    <Switch
                      value={reminderEnabled}
                      onValueChange={setReminderEnabled}
                      trackColor={{ false: '#232836', true: '#8B5CF6' }}
                      thumbColor="#FFFFFF"
                    />
                  </View>

                  {reminderEnabled && (
                    <TouchableOpacity
                      style={styles.reviewItemRow}
                      onPress={() => setWizardStep(3)}
                      activeOpacity={0.7}
                    >
                      <View style={styles.reviewItemIconWrap}>
                        <Ionicons name="time" size={16} color="#8E92A0" />
                      </View>
                      <Text style={styles.reviewItemLabel}>Reminder Time</Text>
                      <Text style={styles.reviewItemValue}>{reminderMinutes} minutes before</Text>
                      <Ionicons name="chevron-forward" size={16} color="#666666" />
                    </TouchableOpacity>
                  )}
                </View>

                {/* Bottom Primary Button */}
                <TouchableOpacity
                  style={[styles.createPlanBtn, { marginTop: 12 }]}
                  onPress={handleSavePlan}
                  activeOpacity={0.85}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <ActivityIndicator size="small" color="#08090C" />
                  ) : (
                    <>
                      <Ionicons name="checkmark-sharp" size={20} color="#08090C" style={{ marginRight: 6 }} />
                      <Text style={styles.createPlanBtnText}>
                        {isEditingExisting ? 'Save Changes' : 'Create Plan'}
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              </ScrollView>
            )}
          </View>
        )}

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* SCREEN 3: PLAN DETAILS SCREEN */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        {currentScreen === 'details' && selectedPlanForDetails && (
          <PlanDetailsContent
            plan={selectedPlanForDetails}
            onClose={() => {
              if (initialPlan) {
                onClose?.();
              } else {
                setSelectedPlanForDetails(null);
                setCurrentScreen('list');
              }
            }}
            onEdit={(plan) => handleOpenEditWizard(plan)}
            onPlanUpdated={(updated) => {
              setSelectedPlanForDetails(updated);
              loadData();
            }}
            onPlanDeleted={(delId) => {
              setSelectedPlanForDetails(null);
              setCurrentScreen('list');
              loadData();
            }}
            isModal={true}
          />
        )}
      </View>
    </Modal>
  );
});

// ─────────────────────────────────────────────────────────────────────────────
// REACT NAVIGATION COMPATIBLE SCREEN EXPORT
// ─────────────────────────────────────────────────────────────────────────────

export function PlanActivitiesScreen() {
  const navigation = useNavigation<any>();
  return <PlanWithFriendsFlowModal visible={true} onClose={() => navigation.goBack()} />;
}

// ─────────────────────────────────────────────────────────────────────────────
// STYLESHEET (DARK MONOCHROME + NEON LIME #A6BB58 ACCENT)
// ─────────────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#08090C',
  },
  screenView: {
    flex: 1,
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  backCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#161922',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: '#FFFFFF',
    textAlign: 'center',
  },
  cancelTextBtn: {
    fontFamily: FontFamily.medium,
    fontSize: 15,
    color: '#8E92A0',
  },
  createPillBtn: {
    backgroundColor: '#F9DE4F',
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  createPillBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
    color: '#08090C',
  },

  // Segmented Tabs
  tabsContainer: {
    paddingHorizontal: 18,
    marginTop: 6,
    marginBottom: 12,
  },
  segmentedTabsTrack: {
    flexDirection: 'row',
    backgroundColor: '#12141C',
    borderRadius: 24,
    padding: 3,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  tabButton: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabButtonActive: {
    backgroundColor: '#F9DE4F',
  },
  tabButtonText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: '#8E92A0',
  },
  tabButtonTextActive: {
    color: '#08090C',
  },

  // 7-Day Horizontal Calendar Strip
  calendarStripWrap: {
    marginBottom: 14,
  },
  calendarStripContent: {
    paddingHorizontal: 18,
    gap: 8,
  },
  datePill: {
    width: 48,
    height: 64,
    borderRadius: 14,
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
  },
  datePillActive: {
    backgroundColor: '#F9DE4F',
    borderColor: '#F9DE4F',
  },
  datePillDay: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    color: '#8E92A0',
    marginBottom: 4,
  },
  datePillDayActive: {
    color: '#08090C',
  },
  datePillNumber: {
    fontFamily: FontFamily.bold,
    fontSize: 17,
    color: '#FFFFFF',
  },
  datePillNumberActive: {
    color: '#08090C',
  },

  // Scroll Area
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingBottom: 90,
  },

  // Highlight Banner
  highlightBanner: {
    height: 110,
    borderRadius: 18,
    overflow: 'hidden',
    position: 'relative',
    marginBottom: 18,
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  highlightBannerImage: {
    ...StyleSheet.absoluteFill,
  },
  highlightOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(8, 9, 12, 0.65)',
  },
  highlightContent: {
    position: 'relative',
    zIndex: 2,
  },
  highlightTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 19,
    color: '#FFFFFF',
    marginBottom: 4,
  },
  highlightSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#D1D5DB',
  },

  // Group Header
  dateGroupContainer: {
    marginBottom: 16,
  },
  groupHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  groupHeaderTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: '#FFFFFF',
  },
  groupHeaderCount: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#8E92A0',
  },

  // Planned Activity Card
  activityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12141C',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 12,
    marginBottom: 10,
  },
  cardThumbnail: {
    width: 68,
    height: 68,
    borderRadius: 14,
    backgroundColor: '#1C202C',
  },
  cardInfoCol: {
    flex: 1,
    marginLeft: 12,
    marginRight: 6,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 3,
  },
  miniBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 7,
  },
  cardTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    color: '#FFFFFF',
    flex: 1,
  },
  cardTimeText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#D1D5DB',
    marginBottom: 3,
  },
  cardVenueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  cardVenueText: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#8E92A0',
    flex: 1,
  },
  cardTagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  tagChip: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  tagChipText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#9CA3AF',
  },
  cardChevron: {
    marginLeft: 4,
  },

  // Bottom Fixed Bar
  bottomBarFixed: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 18,
    paddingVertical: 14,
    backgroundColor: 'rgba(8, 9, 12, 0.95)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.06)',
  },
  createPlanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F9DE4F',
    borderRadius: 22,
    paddingVertical: 14,
  },
  createPlanBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    color: '#08090C',
  },

  // Wizard Steps Progress Bar
  progressContainer: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.06)',
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepCol: {
    alignItems: 'center',
    width: 60,
  },
  stepCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#1C202C',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  stepCircleActive: {
    backgroundColor: '#8B5CF6',
  },
  stepCirclePassed: {
    backgroundColor: '#A78BFA',
  },
  stepNumber: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    color: '#8E92A0',
  },
  stepNumberActive: {
    color: '#FFFFFF',
  },
  stepNumberPassed: {
    color: '#FFFFFF',
  },
  stepLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#6B7280',
    textAlign: 'center',
  },
  stepLabelActive: {
    color: '#A78BFA',
  },
  progressLine: {
    flex: 1,
    height: 2,
    backgroundColor: '#1C202C',
    marginHorizontal: 4,
    marginTop: -16,
  },
  progressLineActive: {
    backgroundColor: '#8B5CF6',
  },

  // Step Header
  stepSectionHeader: {
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 10,
  },
  stepHeading: {
    fontFamily: FontFamily.bold,
    fontSize: 20,
    color: '#FFFFFF',
    marginBottom: 3,
  },
  stepSubheading: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#8E92A0',
  },

  // Search Bar
  searchBarWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12141C',
    borderRadius: 14,
    marginHorizontal: 18,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 14,
    color: '#FFFFFF',
  },

  // Category Pills
  categoryPillsWrap: {
    marginBottom: 10,
  },
  categoryPillsContent: {
    paddingHorizontal: 18,
    gap: 8,
  },
  categoryPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  categoryPillActive: {
    backgroundColor: '#A6BB58',
    borderColor: '#A6BB58',
  },
  categoryPillText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#8E92A0',
  },
  categoryPillTextActive: {
    fontFamily: FontFamily.bold,
    color: '#08090C',
  },

  // Catalog Item Row
  catalogItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12141C',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    padding: 10,
    marginBottom: 8,
  },
  catalogThumb: {
    width: 60,
    height: 60,
    borderRadius: 12,
    backgroundColor: '#1C202C',
  },
  catalogInfoCol: {
    flex: 1,
    marginLeft: 12,
    marginRight: 6,
  },
  catalogTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 3,
  },
  catalogNameText: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    color: '#FFFFFF',
  },
  catalogDescText: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#8E92A0',
  },

  // Selected Activity Preview Bar
  selectedActivityBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12141C',
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    marginBottom: 16,
  },
  selectedActivityThumb: {
    width: 44,
    height: 44,
    borderRadius: 10,
  },
  selectedActivityName: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: '#FFFFFF',
  },
  selectedActivitySub: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#8E92A0',
  },
  changeBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: '#1C202C',
  },
  changeBtnText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#A6BB58',
  },

  // Form Section Labels
  fieldSectionLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: '#FFFFFF',
    marginBottom: 8,
  },
  subInputLabel: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#8E92A0',
    marginBottom: 4,
  },
  textInputBox: {
    backgroundColor: '#12141C',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontFamily: FontFamily.regular,
    fontSize: 14,
    color: '#FFFFFF',
  },

  // Date Presets
  datePresetsGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  datePresetCard: {
    flex: 1,
    backgroundColor: '#12141C',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  datePresetCardActive: {
    backgroundColor: 'rgba(139, 92, 246, 0.12)',
    borderColor: '#8B5CF6',
  },
  datePresetLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
    color: '#8E92A0',
    marginBottom: 2,
  },
  datePresetLabelActive: {
    color: '#C084FC',
  },
  datePresetDate: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
    color: '#FFFFFF',
  },
  datePresetDateActive: {
    color: '#C084FC',
  },

  // Time Presets
  timePresetsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  timePresetCard: {
    width: (SCREEN_WIDTH - 36 - 8) / 2,
    backgroundColor: '#12141C',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  timePresetCardActive: {
    backgroundColor: 'rgba(139, 92, 246, 0.12)',
    borderColor: '#8B5CF6',
  },
  timePresetLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#8E92A0',
    marginBottom: 2,
  },
  timePresetLabelActive: {
    color: '#C084FC',
  },
  timePresetRange: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    color: '#FFFFFF',
  },
  timePresetRangeActive: {
    color: '#C084FC',
  },
  customTimeRow: {
    flexDirection: 'row',
    marginTop: 12,
  },

  // Venue Cards
  venueCardsWrap: {
    gap: 8,
  },
  venueSelectCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12141C',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    padding: 12,
  },
  venueSelectCardActive: {
    backgroundColor: 'rgba(139, 92, 246, 0.12)',
    borderColor: '#8B5CF6',
  },
  venueSelectName: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
    color: '#FFFFFF',
    marginBottom: 2,
  },
  venueSelectNameActive: {
    color: '#C084FC',
  },
  venueSelectAddr: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#8E92A0',
  },

  // Participation Mode
  participationRow: {
    flexDirection: 'row',
    gap: 8,
  },
  participationCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#12141C',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    paddingVertical: 11,
    gap: 6,
  },
  participationCardActive: {
    backgroundColor: '#8B5CF6',
    borderColor: '#8B5CF6',
  },
  participationText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#8E92A0',
  },
  participationTextActive: {
    fontFamily: FontFamily.bold,
    color: '#FFFFFF',
  },

  // Notes
  notesLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  charCounter: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#6B7280',
  },
  notesInputBox: {
    backgroundColor: '#12141C',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 12,
    fontFamily: FontFamily.regular,
    fontSize: 14,
    color: '#FFFFFF',
    textAlignVertical: 'top',
    minHeight: 70,
  },

  // Reminders Card
  reminderCard: {
    backgroundColor: '#12141C',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 14,
    marginTop: 18,
  },
  reminderHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  reminderTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: '#FFFFFF',
  },
  reminderPillsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.06)',
  },
  reminderPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: '#1C202C',
  },
  reminderPillActive: {
    backgroundColor: '#8B5CF6',
  },
  reminderPillText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#8E92A0',
  },
  reminderPillTextActive: {
    fontFamily: FontFamily.bold,
    color: '#FFFFFF',
  },

  // Review Hero Card
  reviewHeroCard: {
    flexDirection: 'row',
    backgroundColor: '#12141C',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 12,
    marginBottom: 14,
  },
  reviewHeroThumb: {
    width: 76,
    height: 76,
    borderRadius: 14,
  },
  reviewHeroContent: {
    flex: 1,
    marginLeft: 12,
  },
  reviewHeroTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  reviewHeroName: {
    fontFamily: FontFamily.bold,
    fontSize: 17,
    color: '#FFFFFF',
    flex: 1,
  },
  heroEditPill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
    backgroundColor: 'rgba(139, 92, 246, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.25)',
  },
  heroEditText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#C084FC',
  },
  reviewHeroSub: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#8E92A0',
    marginBottom: 6,
  },
  reviewTagsRow: {
    flexDirection: 'row',
    gap: 6,
  },

  // Review Section Card
  reviewSectionCard: {
    backgroundColor: '#12141C',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 14,
    marginBottom: 12,
  },
  reviewSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  reviewSectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: '#FFFFFF',
  },
  reviewItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.04)',
  },
  reviewItemIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#1C202C',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  reviewItemLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#8E92A0',
    flex: 1,
  },
  reviewItemValue: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#FFFFFF',
    marginRight: 6,
  },
  reviewVenueThumbWrap: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: 'rgba(139, 92, 246, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  reviewVenueName: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
    color: '#FFFFFF',
  },
  reviewVenueAddr: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#8E92A0',
  },
  reviewNotesContent: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#D1D5DB',
    lineHeight: 18,
  },
  reviewCharCount: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#6B7280',
    textAlign: 'right',
    marginTop: 4,
  },

  // Plan Details Screen
  detailsHeroContainer: {
    height: 180,
    borderRadius: 20,
    overflow: 'hidden',
    position: 'relative',
    marginBottom: 14,
    justifyContent: 'flex-end',
    padding: 16,
  },
  detailsHeroImage: {
    ...StyleSheet.absoluteFill,
  },
  detailsHeroOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(8, 9, 12, 0.55)',
  },
  detailsStatusChip: {
    position: 'absolute',
    top: 14,
    left: 14,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusChipUpcoming: {
    backgroundColor: '#8B5CF6',
  },
  statusChipCompleted: {
    backgroundColor: '#38BDF8',
  },
  statusChipCancelled: {
    backgroundColor: '#EF4444',
  },
  detailsStatusText: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    color: '#FFFFFF',
  },
  detailsHeroTextCol: {
    position: 'relative',
    zIndex: 2,
  },
  detailsHeroTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 22,
    color: '#FFFFFF',
    marginBottom: 2,
  },
  detailsHeroSubtitle: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#E5E7EB',
  },

  // RSVP Bar Card
  rsvpBarCard: {
    backgroundColor: '#12141C',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 12,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rsvpBarLabel: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    color: '#FFFFFF',
  },
  rsvpButtonsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  rsvpPillBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: '#1C202C',
  },
  rsvpPillGoing: {
    backgroundColor: '#8B5CF6',
  },
  rsvpPillMaybe: {
    backgroundColor: '#F59E0B',
  },
  rsvpPillDeclined: {
    backgroundColor: '#EF4444',
  },
  rsvpPillText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    color: '#8E92A0',
  },
  rsvpPillTextActive: {
    color: '#FFFFFF',
  },

  detailsVenueName: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: '#FFFFFF',
    marginBottom: 2,
  },
  detailsVenueAddr: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#8E92A0',
  },

  // Attendees List
  attendeesList: {
    gap: 8,
  },
  attendeeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
  },
  attendeeAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#1C202C',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  attendeeAvatarInitials: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    color: '#C084FC',
  },
  attendeeName: {
    fontFamily: FontFamily.medium,
    fontSize: 14,
    color: '#FFFFFF',
    flex: 1,
  },
  attendeeStatusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  attGoing: {
    backgroundColor: 'rgba(139, 92, 246, 0.18)',
  },
  attMaybe: {
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
  },
  attDeclined: {
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
  },
  attendeeStatusText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    color: '#FFFFFF',
  },

  // Details Action Buttons
  detailsActionsCol: {
    marginTop: 8,
    gap: 10,
  },
  detailsActionBtnPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#8B5CF6',
    borderRadius: 16,
    paddingVertical: 14,
  },
  detailsActionBtnPrimaryText: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: '#FFFFFF',
  },
  detailsActionBtnSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#12141C',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingVertical: 14,
  },
  detailsActionBtnSecondaryText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: '#8E92A0',
  },

  // Loading & Empty States
  loadingContainer: {
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyContainer: {
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  emptyHeading: {
    fontFamily: FontFamily.bold,
    fontSize: 17,
    color: '#FFFFFF',
    marginBottom: 6,
    textAlign: 'center',
  },
  emptyText: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#8E92A0',
    textAlign: 'center',
    lineHeight: 19,
  },
  resetFilterBtn: {
    marginTop: 14,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 14,
    backgroundColor: '#1C202C',
  },
  resetFilterText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#C084FC',
  },
});

// OnboardingCoordinatorScreen — Master coordinator for the progressive 7-step onboarding experience
// Screens 3 through 9: Welcome → Profile Basics → Choose Hobbies → Participation Style → Availability → Location → Review Profile.

import React, { useState, useEffect, useCallback } from 'react';
import { View, StyleSheet, ActivityIndicator, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../hooks/useAuth';
import { ProfileService } from '../../services/profile.service';
import { HobbyMappingService, CANONICAL_HOBBIES } from '../../services/hobby-mapping.service';
import { OnboardingHeader } from '../../components/ui/OnboardingHeader';

// Step components (Screens 3 to 9)
import { WelcomeStep } from './steps/WelcomeStep';
import { ProfileBasicsStep } from './steps/ProfileBasicsStep';
import { HobbiesStep } from './steps/HobbiesStep';
import { SkillAndPreferencesStep } from './steps/SkillAndPreferencesStep';
import { AvailabilityStep } from './steps/AvailabilityStep';
import { LocationStep } from './steps/LocationStep';
import { CompletionStep } from './steps/CompletionStep';

import { Colors, FontFamily, FontSize, Spacing } from '../../theme';
import type {
  ProfileRow,
  HobbyRow,
  UserHobbyRow,
  UserHobbyPlaystyleRow,
  UserAvailabilityRow,
  UserMotivationRow,
  UserLocationRow,
  SkillLevel,
  Playstyle,
  TimePeriod,
  OnboardingStep,
} from '../../types/database';

interface OnboardingCoordinatorScreenProps {
  onOnboardingComplete: () => void;
}

const STEP_ORDER: OnboardingStep[] = [
  'welcome',
  'about',
  'hobbies',
  'skills',
  'availability',
  'location',
  'summary',
];

const STEP_INDEX_MAP: Record<OnboardingStep, number> = {
  welcome: 1,
  about: 2,
  profile: 2,
  hobbies: 3,
  skills: 4,
  preferences: 4,
  vibe: 4,
  when_where: 5,
  availability: 5,
  location: 6,
  intent: 4,
  summary: 7,
  review: 7,
  completed: 7,
};

const STEP_TITLE_MAP: Record<OnboardingStep, string> = {
  welcome: 'Welcome',
  about: 'Profile Basics',
  profile: 'Profile Basics',
  hobbies: 'Your Interests',
  skills: 'Participation Style',
  preferences: 'Participation Style',
  vibe: 'Participation Style',
  when_where: 'When & Where',
  availability: 'Availability',
  location: 'Your Circle',
  intent: 'Your Goals',
  summary: 'Review Profile',
  review: 'Review Profile',
  completed: 'Completed',
};

// Map legacy step names to new 7-step names for seamless migration
function normalizeStepName(step?: string | null): OnboardingStep {
  switch (step) {
    case 'welcome':
      return 'welcome';
    case 'profile':
    case 'photo':
    case 'about':
      return 'about';
    case 'hobbies':
      return 'hobbies';
    case 'skills':
    case 'preferences':
    case 'playstyle':
    case 'vibe':
    case 'intent':
    case 'motivation':
      return 'skills';
    case 'availability':
      return 'availability';
    case 'location':
    case 'radius':
    case 'when_where':
      return 'location';
    case 'summary':
    case 'review':
    case 'completed':
      return 'summary';
    default:
      return 'welcome';
  }
}

const EXCLUDED_TAGS = new Set(['sports', 'food']);

export function OnboardingCoordinatorScreen({ onOnboardingComplete }: OnboardingCoordinatorScreenProps) {
  const { user, signOut } = useAuth();
  const userId = user?.id;

  const [currentStep, setCurrentStep] = useState<OnboardingStep>('welcome');
  const [isInitializing, setIsInitializing] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Loaded database state
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [catalogHobbies, setCatalogHobbies] = useState<HobbyRow[]>([]);
  const [isLoadingCatalog, setIsLoadingCatalog] = useState(false);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const [userHobbies, setUserHobbies] = useState<(UserHobbyRow & { hobby: HobbyRow })[]>([]);
  const [playstyles, setPlaystyles] = useState<UserHobbyPlaystyleRow[]>([]);
  const [availability, setAvailability] = useState<UserAvailabilityRow[]>([]);
  const [motivations, setMotivations] = useState<UserMotivationRow[]>([]);
  const [location, setLocation] = useState<UserLocationRow | null>(null);

  // Load active hobby catalog using HobbyMappingService
  const loadCatalog = useCallback(async () => {
    setIsLoadingCatalog(true);
    setCatalogError(null);
    try {
      const hobbies = await HobbyMappingService.loadCatalog(true);
      const filtered = (hobbies || []).filter((h) => {
        const n = (h.name || '').trim().toLowerCase();
        const c = (h.category || '').trim().toLowerCase();
        if (EXCLUDED_TAGS.has(n)) return false;
        if (c === 'sports' && n === 'sports') return false;
        if (c === 'food' && n === 'food') return false;
        return true;
      });
      setCatalogHobbies(filtered && filtered.length > 0 ? filtered : CANONICAL_HOBBIES);
    } catch {
      setCatalogHobbies(CANONICAL_HOBBIES);
    } finally {
      setIsLoadingCatalog(false);
    }
  }, []);

  // Initialize and restore state from Supabase
  const loadUserData = useCallback(async () => {
    if (!userId) {
      setIsInitializing(false);
      return;
    }
    setIsInitializing(true);

    try {
      const userProfile = await ProfileService.getProfile(userId);
      setProfile(userProfile);

      if (userProfile?.onboarding_completed) {
        onOnboardingComplete();
        return;
      }

      const [hobbiesData, playstylesData, availData, motivData, locData] = await Promise.all([
        ProfileService.getUserHobbies(userId).catch(() => []),
        ProfileService.getUserPlaystyles(userId).catch(() => []),
        ProfileService.getUserAvailability(userId).catch(() => []),
        ProfileService.getUserMotivations(userId).catch(() => []),
        ProfileService.getUserLocation(userId).catch(() => null),
      ]);

      setUserHobbies(hobbiesData);
      setPlaystyles(playstylesData);
      setAvailability(availData);
      setMotivations(motivData);
      setLocation(locData);

      // Determine starting step based on saved progress
      if (userProfile?.onboarding_step) {
        setCurrentStep(normalizeStepName(userProfile.onboarding_step));
      } else if (!userProfile?.first_name || !userProfile?.date_of_birth) {
        setCurrentStep('welcome');
      } else if (hobbiesData.length === 0) {
        setCurrentStep('hobbies');
      } else if (playstylesData.length === 0) {
        setCurrentStep('skills');
      } else if (availData.length === 0) {
        setCurrentStep('availability');
      } else if (!locData) {
        setCurrentStep('location');
      } else {
        setCurrentStep('summary');
      }
    } catch (err) {
      console.warn('[OnboardingCoordinator] loadUserData error:', err);
      setCurrentStep('welcome');
    } finally {
      setIsInitializing(false);
    }
  }, [userId, onOnboardingComplete]);

  useEffect(() => {
    loadCatalog();
    loadUserData();
  }, [loadCatalog, loadUserData]);

  const navigateToStep = async (step: OnboardingStep) => {
    setCurrentStep(step);
    if (userId) {
      await ProfileService.updateStep(userId, step);
    }
  };

  const handleBack = () => {
    const currentIndex = STEP_ORDER.indexOf(currentStep);
    if (currentIndex > 0) {
      const prevStep = STEP_ORDER[currentIndex - 1];
      setCurrentStep(prevStep);
      if (userId) {
        ProfileService.updateStep(userId, prevStep);
      }
    }
  };

  // ─── Step Handlers ──────────────────────────────────────────────────────────

  // Screen 4: Profile Basics (Photo, Name, Username, Bio, DOB)
  const handleSaveProfileBasics = async (data: {
    firstName: string;
    username: string;
    bio: string;
    dateOfBirth: string;
    avatarUrl: string | null;
  }) => {
    setIsSaving(true);
    try {
      if (userId) {
        const updated = await ProfileService.upsertProfile(userId, {
          first_name: data.firstName,
          username: data.username,
          bio: data.bio,
          date_of_birth: data.dateOfBirth,
          avatar_url: data.avatarUrl,
          onboarding_step: 'hobbies',
        });
        setProfile(updated);
      } else {
        setProfile((prev) => ({
          ...(prev as any),
          first_name: data.firstName,
          username: data.username,
          bio: data.bio,
          date_of_birth: data.dateOfBirth,
          avatar_url: data.avatarUrl,
        }));
      }
      await navigateToStep('hobbies');
    } finally {
      setIsSaving(false);
    }
  };

  // Screen 5: Hobbies Selection
  const handleSaveHobbies = async (selectedIds: string[]) => {
    setIsSaving(true);
    try {
      const { validUuids, unresolved } = HobbyMappingService.resolveUuids(selectedIds);
      if (unresolved.length > 0) {
        console.warn('[Onboarding] Unresolved hobby IDs during save:', unresolved);
      }
      if (validUuids.length === 0) {
        throw new Error('Please select at least 1 valid hobby to continue.');
      }

      if (userId) {
        await ProfileService.syncUserHobbies(userId, validUuids);
        const reloaded = await ProfileService.getUserHobbies(userId);
        setUserHobbies(reloaded);
      } else {
        const selected = catalogHobbies
          .filter((h) => validUuids.includes(h.id))
          .map((h) => ({
            id: `uh_${h.id}`,
            user_id: 'preview_user',
            hobby_id: h.id,
            skill_level: 'beginner' as SkillLevel,
            years_experience: null,
            created_at: new Date().toISOString(),
            hobby: h,
          }));
        setUserHobbies(selected);
      }
      await navigateToStep('skills');
    } finally {
      setIsSaving(false);
    }
  };

  // Screen 6: Skill Level & Preferences
  const handleSavePreferences = async (data: {
    skills: { hobbyId: string; skillLevel: SkillLevel }[];
    playstyles: Record<string, Playstyle[]>;
    motivations: string[];
  }) => {
    setIsSaving(true);
    try {
      if (userId) {
        for (const item of data.skills) {
          await ProfileService.updateHobbySkillLevel(userId, item.hobbyId, item.skillLevel);
        }
        await ProfileService.syncPlaystyles(userId, data.playstyles);
        await ProfileService.syncUserMotivations(userId, data.motivations);

        const [reloadedHobbies, reloadedStyles, reloadedMotivations] = await Promise.all([
          ProfileService.getUserHobbies(userId),
          ProfileService.getUserPlaystyles(userId),
          ProfileService.getUserMotivations(userId),
        ]);

        setUserHobbies(reloadedHobbies);
        setPlaystyles(reloadedStyles);
        setMotivations(reloadedMotivations);
      } else {
        setUserHobbies((prev) =>
          prev.map((uh) => {
            const found = data.skills.find((s) => s.hobbyId === uh.hobby_id);
            return found ? { ...uh, skill_level: found.skillLevel } : uh;
          })
        );
        const mockPlaystyles: UserHobbyPlaystyleRow[] = [];
        Object.entries(data.playstyles).forEach(([hid, styles]) => {
          styles.forEach((style) => {
            mockPlaystyles.push({
              id: `ps_${hid}_${style}`,
              user_id: 'preview_user',
              hobby_id: hid,
              playstyle: style,
              created_at: new Date().toISOString(),
            });
          });
        });
        setPlaystyles(mockPlaystyles);
        setMotivations(
          data.motivations.map((m, i) => ({
            id: `m_${i}`,
            user_id: 'preview_user',
            motivation: m,
            created_at: new Date().toISOString(),
          }))
        );
      }
      await navigateToStep('availability');
    } finally {
      setIsSaving(false);
    }
  };

  // Screen 7: Availability
  const handleSaveAvailability = async (slots: { day_of_week: number; time_period: TimePeriod }[]) => {
    setIsSaving(true);
    try {
      if (userId) {
        await ProfileService.syncUserAvailability(userId, slots);
        const reloaded = await ProfileService.getUserAvailability(userId);
        setAvailability(reloaded);
      } else {
        setAvailability(
          slots.map((s, i) => ({
            id: `av_${i}`,
            user_id: 'preview_user',
            day_of_week: s.day_of_week,
            time_period: s.time_period,
            created_at: new Date().toISOString(),
          }))
        );
      }
      await navigateToStep('location');
    } finally {
      setIsSaving(false);
    }
  };

  // Screen 8: Location & Discovery
  const handleSaveLocation = async (data: {
    location: {
      latitude: number;
      longitude: number;
      city?: string | null;
      country?: string | null;
    };
    radiusKm: number;
  }) => {
    setIsSaving(true);
    try {
      if (userId) {
        const savedLoc = await ProfileService.saveUserLocation(userId, data.location);
        await ProfileService.updateDiscoveryRadius(userId, data.radiusKm);

        setLocation(savedLoc);
        setProfile((prev) => (prev ? { ...prev, discovery_radius_km: data.radiusKm } : null));
      } else {
        setLocation({
          id: 'loc_preview',
          user_id: 'preview_user',
          latitude: data.location.latitude,
          longitude: data.location.longitude,
          city: data.location.city || 'Bangalore',
          country: data.location.country || 'India',
          location_updated_at: new Date().toISOString(),
        });
        setProfile((prev) => (prev ? { ...prev, discovery_radius_km: data.radiusKm } : null));
      }
      await navigateToStep('summary');
    } finally {
      setIsSaving(false);
    }
  };

  // Screen 9: Review & Finalize
  const handleFinalCompletion = async () => {
    setIsSaving(true);
    try {
      if (userId) {
        // Ensure required tables have at least minimum valid records
        if (playstyles.length === 0 && userHobbies.length > 0) {
          const fallbackMap: Record<string, Playstyle[]> = {};
          userHobbies.forEach((h) => {
            fallbackMap[h.hobby_id] = ['casual', 'social'];
          });
          await ProfileService.syncPlaystyles(userId, fallbackMap);
        }
        if (availability.length === 0) {
          await ProfileService.syncUserAvailability(userId, [
            { day_of_week: 5, time_period: 'morning' },
            { day_of_week: 6, time_period: 'morning' },
          ]);
        }
        if (motivations.length === 0) {
          await ProfileService.syncUserMotivations(userId, ['Meet new people', 'Stay active']);
        }
        if (!location) {
          await ProfileService.saveUserLocation(userId, {
            latitude: 12.9716,
            longitude: 77.5946,
            city: 'Local Area',
            country: 'India',
          });
        }

        await ProfileService.completeOnboarding(userId);
      }
      onOnboardingComplete();
    } finally {
      setIsSaving(false);
    }
  };

  if (isInitializing) {
    return (
      <SafeAreaView style={styles.centerSafeArea} edges={['top', 'left', 'right']}>
        <ActivityIndicator size="large" color={Colors.brand.primary} />
        <Text style={styles.initText}>Setting up your profile...</Text>
      </SafeAreaView>
    );
  }

  const currentStepNum = STEP_INDEX_MAP[currentStep] || 1;
  const canGoBack = currentStep !== 'welcome' && currentStep !== 'summary';

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      {/* Show progress header for steps 2 through 7 (hide on initial Welcome) */}
      {currentStep !== 'welcome' && (
        <OnboardingHeader
          currentStep={currentStepNum}
          totalSteps={7}
          stepTitle={STEP_TITLE_MAP[currentStep]}
          onBack={handleBack}
          canGoBack={canGoBack}
        />
      )}

      <View style={styles.contentContainer}>
        {/* Step 1 (Screen 3): Welcome to Onboarding */}
        {currentStep === 'welcome' && (
          <WelcomeStep
            onStart={() => navigateToStep('about')}
            onSignOut={signOut}
          />
        )}

        {/* Step 2 (Screen 4): Profile Basics */}
        {currentStep === 'about' && (
          <ProfileBasicsStep
            userId={userId || ''}
            initialProfile={profile}
            onSave={handleSaveProfileBasics}
            isLoading={isSaving}
          />
        )}

        {/* Step 3 (Screen 5): Choose Hobbies */}
        {currentStep === 'hobbies' && (
          <HobbiesStep
            allHobbies={catalogHobbies}
            selectedHobbyIds={userHobbies.map((h) => h.hobby_id)}
            isLoadingCatalog={isLoadingCatalog}
            catalogError={catalogError}
            onRetryCatalog={loadCatalog}
            onSave={handleSaveHobbies}
            isLoading={isSaving}
          />
        )}

        {/* Step 4 (Screen 6): Skill Level & Preferences */}
        {currentStep === 'skills' && (
          <SkillAndPreferencesStep
            selectedHobbies={userHobbies.map((uh) => ({
              hobbyId: uh.hobby_id,
              hobbyName: uh.hobby?.name || 'Hobby',
              skillLevel: uh.skill_level,
            }))}
            initialSkills={userHobbies.reduce((acc, h) => {
              acc[h.hobby_id] = h.skill_level;
              return acc;
            }, {} as Record<string, SkillLevel>)}
            initialPlaystyles={playstyles.reduce((acc, p) => {
              if (!acc[p.hobby_id]) acc[p.hobby_id] = [];
              acc[p.hobby_id].push(p.playstyle);
              return acc;
            }, {} as Record<string, Playstyle[]>)}
            initialMotivations={motivations.map((m) => m.motivation)}
            onSave={handleSavePreferences}
            isLoading={isSaving}
          />
        )}

        {/* Step 5 (Screen 7): Availability */}
        {currentStep === 'availability' && (
          <AvailabilityStep
            initialSlots={availability.map((a) => ({
              day_of_week: a.day_of_week,
              time_period: a.time_period,
            }))}
            onSave={handleSaveAvailability}
            onSkip={() => navigateToStep('location')}
            isLoading={isSaving}
          />
        )}

        {/* Step 6 (Screen 8): Location & Discovery */}
        {currentStep === 'location' && (
          <LocationStep
            initialLocation={location}
            initialRadius={profile?.discovery_radius_km ?? 10}
            onSave={handleSaveLocation}
            onSkip={() => navigateToStep('summary')}
            isLoading={isSaving}
          />
        )}

        {/* Step 7 (Screen 9): Review Your Profile & Enter App */}
        {currentStep === 'summary' && (
          <CompletionStep
            profile={profile}
            userHobbies={userHobbies}
            playstyles={playstyles}
            availability={availability}
            location={location}
            motivations={motivations}
            onEditSection={(targetStep) => navigateToStep(targetStep)}
            onComplete={handleFinalCompletion}
            isLoading={isSaving}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.surface.base,
  },
  centerSafeArea: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.surface.base,
  },
  initText: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.base,
    color: Colors.neutral.gray700,
    marginTop: Spacing[4],
  },
  contentContainer: {
    flex: 1,
  },
});

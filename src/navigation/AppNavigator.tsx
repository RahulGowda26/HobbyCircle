// AppNavigator — Authenticated navigation stack
// Checks user onboarding status and directs to either Onboarding flow or MainTabs
// Chat screen is layered above tabs as a stack modal

import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../types/navigation';
import { useAuth } from '../hooks/useAuth';
import { OnboardingCoordinatorScreen } from '../screens/onboarding/OnboardingCoordinatorScreen';
import { MainTabNavigator } from './MainTabNavigator';
import { ChatScreen } from '../screens/chat/ChatScreen';
import { CommunityDetailScreen } from '../screens/communities/CommunityDetailScreen';
import { CommunityChatScreen } from '../screens/communities/CommunityChatScreen';
import { CommunityUpdatesScreen } from '../screens/communities/CommunityUpdatesScreen';
import { DiscussionDetailScreen } from '../screens/communities/DiscussionDetailScreen';
import { AllCommunitiesScreen } from '../screens/explore/AllCommunitiesScreen';
import { ActivitiesHomeScreen } from '../screens/activities/ActivitiesHomeScreen';
import { ActivityCategoriesScreen } from '../screens/activities/ActivityCategoriesScreen';
import { ActivityEventsScreen } from '../screens/activities/ActivityEventsScreen';
import { NearbyActivitiesScreen } from '../screens/activities/NearbyActivitiesScreen';
import { ActivityDetailScreen } from '../screens/activities/ActivityDetailScreen';
import { PeopleHomeScreen } from '../screens/people/PeopleHomeScreen';
import { RecommendedPeopleScreen } from '../screens/people/RecommendedPeopleScreen';
import { PersonProfileScreen } from '../screens/people/PersonProfileScreen';
import { ActivityHistoryScreen } from '../screens/tracker/ActivityHistoryScreen';
import { HobbyHistoryScreen } from '../screens/tracker/HobbyHistoryScreen';
import { ActivityDetailScreen as TrackedActivityDetailScreen } from '../screens/tracker/ActivityDetailScreen';
import { TrackerHomeScreen } from '../screens/tracker/TrackerHomeScreen';
import { LogActivityScreen } from '../screens/tracker/LogActivityScreen';
import { ActivityLibraryScreen } from '../screens/tracker/ActivityLibraryScreen';
import { ActivityDiscoveryScreen } from '../screens/tracker/ActivityDiscoveryScreen';
import { CategoryBrowsingScreen } from '../screens/tracker/CategoryBrowsingScreen';
import { CreateCustomActivityScreen } from '../screens/tracker/CreateCustomActivityScreen';
import { ActivityStatsScreen } from '../screens/tracker/ActivityStatsScreen';
import { YourProgressScreen } from '../screens/tracker/ViewProgressModal';
import { PlanActivitiesScreen } from '../screens/tracker/PlanWithFriendsFlowModal';
import { PlanDetailsScreen } from '../screens/tracker/PlanDetailsScreen';
import { ProfessionalDashboardScreen } from '../screens/professional/ProfessionalDashboardScreen';
import { ProfessionalEventBuilderScreen } from '../screens/professional/ProfessionalEventBuilderScreen';
import { ManageEventApplicationsScreen } from '../screens/professional/ManageEventApplicationsScreen';
import { ApplyToEventScreen } from '../screens/professional/ApplyToEventScreen';
import { ReputationDetailScreen } from '../screens/reputation/ReputationDetailScreen';
import { AttendanceManagementScreen } from '../screens/attendance/AttendanceManagementScreen';
import { DisputeDetailScreen } from '../screens/attendance/DisputeDetailScreen';
import { FriendsCircleScreen } from '../screens/friends/FriendsCircleScreen';
import { AuthSessionTestScreen } from '../screens/auth/AuthSessionTestScreen';
import { PersonalDetailsScreen } from '../screens/auth/PersonalDetailsScreen';
import { NotificationCenterScreen } from '../screens/notifications/NotificationCenterScreen';

const Stack = createNativeStackNavigator<AppStackParamList>();

export function AppNavigator() {
  const { isOnboarded, setIsOnboarded } = useAuth();

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {!isOnboarded ? (
        <Stack.Screen name="Onboarding">
          {() => (
            <OnboardingCoordinatorScreen
              onOnboardingComplete={() => setIsOnboarded(true)}
            />
          )}
        </Stack.Screen>
      ) : (
        <>
          <Stack.Screen name="MainTabs" component={MainTabNavigator} />
          <Stack.Screen
            name="Chat"
            component={ChatScreen}
            options={{
              animation: 'slide_from_right',
            }}
          />
          <Stack.Screen
            name="CommunityDetail"
            component={CommunityDetailScreen}
            options={{
              animation: 'slide_from_right',
            }}
          />
          <Stack.Screen
            name="CommunityChat"
            component={CommunityChatScreen}
            options={{
              animation: 'slide_from_right',
            }}
          />
          <Stack.Screen
            name="CommunityDiscussionDetail"
            component={DiscussionDetailScreen}
            options={{
              animation: 'slide_from_right',
            }}
          />
          <Stack.Screen
            name="AllCommunities"
            component={AllCommunitiesScreen}
            options={{
              animation: 'slide_from_right',
            }}
          />
          <Stack.Screen
            name="ActivitiesHome"
            component={ActivitiesHomeScreen}
            options={{
              animation: 'slide_from_right',
            }}
          />
          <Stack.Screen
            name="ActivityCategories"
            component={ActivityCategoriesScreen}
            options={{
              animation: 'slide_from_right',
            }}
          />
          <Stack.Screen
            name="ActivityEvents"
            component={ActivityEventsScreen}
            options={{
              animation: 'slide_from_right',
            }}
          />
          <Stack.Screen
            name="NearbyActivities"
            component={NearbyActivitiesScreen}
            options={{
              animation: 'slide_from_right',
            }}
          />
          <Stack.Screen
            name="CommunityUpdates"
            component={CommunityUpdatesScreen}
            options={{
              animation: 'slide_from_right',
            }}
          />
          <Stack.Screen
            name="ActivityDetail"
            component={ActivityDetailScreen}
            options={{
              animation: 'slide_from_right',
            }}
          />
          <Stack.Screen
            name="PeopleHome"
            component={PeopleHomeScreen}
            options={{
              animation: 'slide_from_right',
            }}
          />
          <Stack.Screen
            name="RecommendedPeople"
            component={RecommendedPeopleScreen}
            options={{
              animation: 'slide_from_right',
            }}
          />
          <Stack.Screen
            name="PlanDetails"
            component={PlanDetailsScreen}
            options={{
              animation: 'slide_from_right',
            }}
          />
          <Stack.Screen
            name="PersonProfile"
            component={PersonProfileScreen}
            options={{
              animation: 'slide_from_right',
            }}
          />
          <Stack.Screen
            name="ActivityHistory"
            component={ActivityHistoryScreen}
            options={{
              animation: 'slide_from_right',
            }}
          />
          <Stack.Screen
            name="HobbyHistory"
            component={HobbyHistoryScreen}
            options={{
              animation: 'slide_from_right',
            }}
          />
          <Stack.Screen
            name="TrackedActivityDetail"
            component={TrackedActivityDetailScreen}
            options={{
              animation: 'slide_from_right',
            }}
          />
          <Stack.Screen
            name="TrackerHomeScreen"
            component={TrackerHomeScreen}
            options={{
              animation: 'slide_from_right',
            }}
          />
          <Stack.Screen
            name="TrackedActivityDetailScreen"
            component={TrackedActivityDetailScreen}
            options={{
              animation: 'slide_from_right',
            }}
          />
          <Stack.Screen
            name="LogActivityScreen"
            component={LogActivityScreen}
            options={{
              animation: 'slide_from_right',
            }}
          />
          <Stack.Screen
            name="ActivityLibraryScreen"
            component={ActivityLibraryScreen}
            options={{
              animation: 'slide_from_right',
            }}
          />
          <Stack.Screen
            name="ActivityDiscoveryScreen"
            component={ActivityDiscoveryScreen}
            options={{
              animation: 'slide_from_right',
            }}
          />
          <Stack.Screen
            name="CategoryBrowsingScreen"
            component={CategoryBrowsingScreen}
            options={{
              animation: 'slide_from_right',
            }}
          />
          <Stack.Screen
            name="CreateCustomActivityScreen"
            component={CreateCustomActivityScreen}
            options={{
              animation: 'slide_from_right',
            }}
          />
          <Stack.Screen
            name="ActivityStatsScreen"
            component={ActivityStatsScreen}
            options={{
              animation: 'slide_from_right',
            }}
          />
          <Stack.Screen
            name="YourProgressScreen"
            component={YourProgressScreen}
            options={{
              animation: 'slide_from_right',
            }}
          />
          <Stack.Screen
            name="PlanActivitiesScreen"
            component={PlanActivitiesScreen}
            options={{
              animation: 'slide_from_right',
            }}
          />
          <Stack.Screen
            name="FriendsCircle"
            component={FriendsCircleScreen}
            options={{
              animation: 'slide_from_right',
            }}
          />
          <Stack.Screen
            name="ProfessionalDashboard"
            component={ProfessionalDashboardScreen}
            options={{
              animation: 'slide_from_right',
            }}
          />
          <Stack.Screen
            name="ProfessionalEventBuilder"
            component={ProfessionalEventBuilderScreen}
            options={{
              animation: 'slide_from_right',
            }}
          />
          <Stack.Screen
            name="ManageEventApplications"
            component={ManageEventApplicationsScreen}
            options={{
              animation: 'slide_from_right',
            }}
          />
          <Stack.Screen
            name="ApplyToEvent"
            component={ApplyToEventScreen}
            options={{
              animation: 'slide_from_right',
            }}
          />
          <Stack.Screen
            name="ReputationDetail"
            component={ReputationDetailScreen}
            options={{
              animation: 'slide_from_right',
            }}
          />
          <Stack.Screen
            name="AttendanceManagement"
            component={AttendanceManagementScreen}
            options={{
              animation: 'slide_from_right',
            }}
          />
          <Stack.Screen
            name="DisputeDetail"
            component={DisputeDetailScreen}
            options={{
              animation: 'slide_from_right',
            }}
          />
          <Stack.Screen
            name="PersonalDetails"
            component={PersonalDetailsScreen as any}
            options={{
              animation: 'slide_from_right',
            }}
          />
          <Stack.Screen
            name="NotificationCenter"
            component={NotificationCenterScreen}
            options={{
              animation: 'slide_from_right',
            }}
          />
          <Stack.Screen
            name="Updates"
            component={NotificationCenterScreen}
            options={{
              animation: 'slide_from_right',
            }}
          />
        </>
      )}
    </Stack.Navigator>
  );
}

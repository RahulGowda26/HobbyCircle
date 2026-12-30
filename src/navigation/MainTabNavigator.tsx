// MainTabNavigator — 5-tab bottom navigation bar matching HobbyCircle dark reference design
// Tabs: Home, Discover, Create (center FAB), Chat, Profile

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform, useWindowDimensions } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { MainTabParamList } from '../types/navigation';
import { Colors, FontFamily, FontSize, Spacing, Radii } from '../theme';
import { HomeScreen } from '../screens/home/HomeScreen';
import { NewDiscoverScreen } from '../screens/explore/NewDiscoverScreen';
import { ChatListScreen } from '../screens/chat/ChatListScreen';
import { ProfileScreen } from '../screens/profile/ProfileScreen';
import { CreateHubScreen } from '../screens/create/CreateHubScreen';
import { TrackerHomeScreen } from '../screens/tracker/TrackerHomeScreen';
import { CreateActivityModal } from '../screens/activities/CreateActivityModal';
import { CreateCommunityModal } from '../screens/communities/CreateCommunityModal';
import { CreateOptionsModal } from '../components/modals/CreateOptionsModal';
import { CreateHubModal } from '../screens/create/CreateHubModal';
import { CreateOverlayModal } from '../components/navigation/CreateOverlayModal';
import { GlassmorphicTabBar } from '../components/navigation/GlassmorphicTabBar';
import { DesktopSidebar, DESKTOP_SIDEBAR_WIDTH } from '../components/web/DesktopSidebar';
import { CreatePostModal } from '../screens/profile/CreatePostModal';
import { CreateTaskModal } from '../screens/tasks/CreateTaskModal';
import { PlanWithFriendsFlowModal } from '../screens/tracker/PlanWithFriendsFlowModal';
import { CreateGroupPlanModal } from '../screens/tracker/CreateGroupPlanModal';
import { CreateHangoutModal } from '../screens/hangouts/CreateHangoutModal';
import { CreateEventModal } from '../screens/events/CreateEventModal';
import { HobbyTrackingHubModal } from '../screens/tracker/HobbyTrackingHubModal';
import { UniversalLiveSessionScreen } from '../screens/tracker/UniversalLiveSessionScreen';
import { UniversalSessionReviewModal } from '../screens/tracker/UniversalSessionReviewModal';
import { ManualSessionModal } from '../screens/tracker/ManualSessionModal';
import { HobbyHistoryScreen } from '../screens/tracker/HobbyHistoryScreen';
import { ActivityShareComposerModal } from '../screens/tracker/ActivityShareComposerModal';
import { hobbySessionService } from '../services/tracker/hobby-session.service';
import type { HobbyTemplate, HobbySession, TrackingMode } from '../types/hobby-session';
import { getTemplateById } from '../services/tracker/hobby-templates';
import { Modal } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../hooks/useAuth';
import { useUnreadMessageCount } from '../hooks/useUnreadMessageCount';
import { ProfileService } from '../services/profile.service';
import { SyncService } from '../services/sync.service';

const Tab = createBottomTabNavigator<MainTabParamList>();

const TAB_ICONS: Record<string, { active: keyof typeof Ionicons.glyphMap; inactive: keyof typeof Ionicons.glyphMap }> = {
  HomeTab: { active: 'home', inactive: 'home-outline' },
  DiscoverTab: { active: 'compass', inactive: 'compass-outline' },
  CreateTab: { active: 'add-circle', inactive: 'add-circle-outline' },
  ChatListTab: { active: 'chatbubbles', inactive: 'chatbubbles-outline' },
  ProfileTab: { active: 'person', inactive: 'person-outline' },
};

const TAB_LABELS: Record<string, string> = {
  HomeTab: 'Home',
  DiscoverTab: 'Discover',
  CreateTab: 'Create',
  ChatListTab: 'Chat',
  ProfileTab: 'Profile',
};

export function MainTabNavigator() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isDesktopWeb = Platform.OS === 'web' && width >= 960;
  const navigation = useNavigation<any>();
  const { user } = useAuth();
  const totalUnreadMessages = useUnreadMessageCount();
  const [isOptionsModalVisible, setIsOptionsModalVisible] = useState(false);
  const [isCreateModalVisible, setIsCreateModalVisible] = useState(false);
  const [isCreateCommunityVisible, setIsCreateCommunityVisible] = useState(false);
  const [isCreateHangoutVisible, setIsCreateHangoutVisible] = useState(false);
  const [isCreateEventVisible, setIsCreateEventVisible] = useState(false);
  const [isPlanWithFriendsFlowVisible, setIsPlanWithFriendsFlowVisible] = useState(false);
  const [isTaskModalVisible, setIsTaskModalVisible] = useState(false);
  const [isCreatePostVisible, setIsCreatePostVisible] = useState(false);
  const [createPostMediaUri, setCreatePostMediaUri] = useState<string | null>(null);
  const [createPostUseCamera, setCreatePostUseCamera] = useState(false);
  const [userHobbies, setUserHobbies] = useState<any[]>([]);


  // Universal Hobby Tracking Engine Modals
  const [isTrackingHubVisible, setIsTrackingHubVisible] = useState(false);
  const [isLiveSessionVisible, setIsLiveSessionVisible] = useState(false);
  const [isManualModalVisible, setIsManualModalVisible] = useState(false);
  const [isReviewModalVisible, setIsReviewModalVisible] = useState(false);
  const [isHistoryVisible, setIsHistoryVisible] = useState(false);
  const [activeTemplate, setActiveTemplate] = useState<HobbyTemplate>(getTemplateById('running'));
  const [reviewSession, setReviewSession] = useState<HobbySession | null>(null);
  const [isShareComposerVisible, setIsShareComposerVisible] = useState(false);
  const [shareSession, setShareSession] = useState<HobbySession | null>(null);

  const handleOpenShareComposer = useCallback((session?: HobbySession | null) => {
    setShareSession(session || null);
    setIsReviewModalVisible(false);
    setTimeout(() => {
      setIsShareComposerVisible(true);
    }, Platform.OS === 'android' ? 300 : 50);
  }, []);

  const handleStartLive = useCallback(async (template: HobbyTemplate, mode?: TrackingMode) => {
    setActiveTemplate(template);
    setIsTrackingHubVisible(false);
    setIsLiveSessionVisible(true);
    hobbySessionService.startLiveSession(template, mode).catch((err) => {
      console.warn('[MainTabNavigator] startLiveSession error:', err);
    });
  }, []);

  const handleQuickLog = useCallback((template: HobbyTemplate) => {
    setActiveTemplate(template);
    setIsTrackingHubVisible(false);
    setTimeout(() => {
      setIsManualModalVisible(true);
    }, Platform.OS === 'android' ? 300 : 50);
  }, []);

  const handleFinishToReview = useCallback((session: HobbySession) => {
    setIsLiveSessionVisible(false);
    setReviewSession(session);
    setTimeout(() => {
      setIsReviewModalVisible(true);
    }, Platform.OS === 'android' ? 300 : 50);
  }, []);

  const handleManualSaved = useCallback((session: HobbySession) => {
    setIsManualModalVisible(false);
    setReviewSession(session);
    setTimeout(() => {
      setIsReviewModalVisible(true);
    }, Platform.OS === 'android' ? 300 : 50);
  }, []);

  // Initialize app-wide Realtime synchronization for authenticated user
  useEffect(() => {
    if (user?.id) {
      SyncService.initRealtime(user.id);
    }
    return () => {
      SyncService.cleanupRealtime();
    };
  }, [user?.id]);

  // Load hobbies when Create is pressed
  const handleCreatePress = useCallback(async () => {
    setIsOptionsModalVisible(true);
    if (user?.id) {
      try {
        const userHobbiesData = await ProfileService.getUserHobbies(user.id);
        const mapped = userHobbiesData.map((uh) => uh.hobby).filter(Boolean);
        if (mapped.length > 0) {
          setUserHobbies(mapped);
        } else {
          const allActive = await ProfileService.getActiveHobbies();
          setUserHobbies(allActive);
        }
      } catch {
        // fallback empty
      }
    }
  }, [user?.id]);

  const [isCreateOverlayVisible, setIsCreateOverlayVisible] = useState(false);

  const screenOptions = useMemo(
    () => ({
      headerShown: false,
      freezeOnBlur: true,
      lazy: true,
      tabBarPosition: (isDesktopWeb ? 'left' : 'bottom') as 'left' | 'bottom',
      sceneStyle: isDesktopWeb
        ? { backgroundColor: '#000000' }
        : { backgroundColor: '#05070A' },
      tabBarStyle: isDesktopWeb
        ? {
            borderTopWidth: 0,
            backgroundColor: '#07080B',
            elevation: 0,
          }
        : {
            position: 'absolute' as const,
            borderTopWidth: 0,
            backgroundColor: 'transparent',
            elevation: 0,
          },
    }),
    [isDesktopWeb]
  );

  return (
    <>
      <Tab.Navigator
        screenOptions={screenOptions}
        tabBar={(props) =>
          isDesktopWeb ? (
            <DesktopSidebar
              {...props}
              unreadCount={totalUnreadMessages}
              onCreatePress={handleCreatePress}
            />
          ) : (
            <GlassmorphicTabBar {...props} />
          )
        }
      >
        <Tab.Screen name="HomeTab" component={HomeScreen} />
        <Tab.Screen
          name="DiscoverTab"
          component={NewDiscoverScreen}
          listeners={({ navigation }) => ({
            tabPress: () => {
              navigation.navigate('DiscoverTab', { resetToGateway: Date.now() });
            },
          })}
        />
        <Tab.Screen name="CreateTab">
          {() => (
            <CreateHubScreen
              onCreateActivity={() => setIsCreateModalVisible(true)}
              onCreateCommunity={() => setIsCreateCommunityVisible(true)}
            />
          )}
        </Tab.Screen>
        <Tab.Screen name="ChatListTab" component={ChatListScreen} />
        <Tab.Screen name="ProfileTab" component={ProfileScreen} />
      </Tab.Navigator>

      {/* Real Inline Create Overlay Experience matching Screen 1, 2, 3 */}
      <CreateOverlayModal
        visible={isCreateOverlayVisible}
        onClose={() => setIsCreateOverlayVisible(false)}
        onSuccessNavigate={(type, id) => {
          setIsCreateOverlayVisible(false);
          if (type === 'activity' && id) {
            navigation.navigate('ActivityDetail', { activityId: id });
          } else if (type === 'community' && id) {
            navigation.navigate('CommunityDetail', { communityId: id });
          }
        }}
      />

      {/* Create Hub Modal matching Screen 4 locked design */}
      <CreateHubModal
        visible={isOptionsModalVisible}
        onClose={() => setIsOptionsModalVisible(false)}
        onSelectCreatePost={(initialUri, useCamera) => {
          setIsOptionsModalVisible(false);
          setCreatePostMediaUri(initialUri || null);
          setCreatePostUseCamera(!!useCamera);
          setTimeout(() => {
            setIsCreatePostVisible(true);
          }, Platform.OS === 'android' ? 250 : 50);
        }}
        onSelectCreateActivity={() => {
          setIsOptionsModalVisible(false);
          setTimeout(() => {
            setIsCreateModalVisible(true);
          }, Platform.OS === 'android' ? 250 : 50);
        }}
        onSelectCreateEvent={() => {
          setIsOptionsModalVisible(false);
          setTimeout(() => {
            setIsCreateEventVisible(true);
          }, Platform.OS === 'android' ? 250 : 50);
        }}
        onSelectCreateHangout={() => {
          setIsOptionsModalVisible(false);
          setTimeout(() => {
            setIsCreateHangoutVisible(true);
          }, Platform.OS === 'android' ? 250 : 50);
        }}
        onSelectCreateCommunity={() => {
          setIsOptionsModalVisible(false);
          setTimeout(() => {
            setIsCreateCommunityVisible(true);
          }, Platform.OS === 'android' ? 300 : 50);
        }}
        onSelectCreatePlan={() => {
          setIsOptionsModalVisible(false);
          setTimeout(() => {
            setIsPlanWithFriendsFlowVisible(true);
          }, Platform.OS === 'android' ? 250 : 50);
        }}
      />

      {/* Create Post Modal */}
      <CreatePostModal
        visible={isCreatePostVisible}
        userId={user?.id || ''}
        initialMediaUri={createPostMediaUri}
        initialCamera={createPostUseCamera}
        onClose={() => {
          setIsCreatePostVisible(false);
          setCreatePostMediaUri(null);
          setCreatePostUseCamera(false);
        }}
        onPostCreated={() => {
          setIsCreatePostVisible(false);
          setCreatePostMediaUri(null);
          setCreatePostUseCamera(false);
        }}
      />

      {/* Universal Hobby Tracking Hub Modal */}
      <HobbyTrackingHubModal
        visible={isTrackingHubVisible}
        onClose={() => setIsTrackingHubVisible(false)}
        onStartLiveSession={handleStartLive}
        onQuickLogSession={handleQuickLog}
        onOpenHistory={() => setIsHistoryVisible(true)}
        onOpenShareComposer={() => handleOpenShareComposer(null)}
      />

      {/* Universal Live Tracking Screen */}
      <UniversalLiveSessionScreen
        visible={isLiveSessionVisible}
        onClose={() => setIsLiveSessionVisible(false)}
        onFinishToReview={handleFinishToReview}
      />

      {/* Manual Quick Log Modal */}
      <ManualSessionModal
        visible={isManualModalVisible}
        template={activeTemplate}
        onClose={() => setIsManualModalVisible(false)}
        onSessionLogged={handleManualSaved}
      />

      {/* Universal Session Review & Share Modal */}
      <UniversalSessionReviewModal
        visible={isReviewModalVisible}
        session={reviewSession}
        onClose={() => {
          setIsReviewModalVisible(false);
          setReviewSession(null);
        }}
        onSaved={(saved) => {
          setIsReviewModalVisible(false);
          setReviewSession(null);
        }}
        onShareToFeed={handleOpenShareComposer}
      />

      {/* Activity Share Composer Modal */}
      <ActivityShareComposerModal
        visible={isShareComposerVisible}
        session={shareSession}
        userId={user?.id || ''}
        onClose={() => {
          setIsShareComposerVisible(false);
          setShareSession(null);
        }}
        onPublished={() => {
          setIsShareComposerVisible(false);
          setShareSession(null);
          SyncService.emitActivitiesChanged({ action: 'create' });
        }}
      />

      {/* Hobby History Fullscreen Modal */}
      <Modal
        visible={isHistoryVisible}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setIsHistoryVisible(false)}
      >
        <HobbyHistoryScreen
          onBack={() => setIsHistoryVisible(false)}
          onStartNewSession={() => {
            setIsHistoryVisible(false);
            setIsTrackingHubVisible(true);
          }}
          onShareActivity={(sess) => {
            setIsHistoryVisible(false);
            handleOpenShareComposer(sess);
          }}
        />
      </Modal>

      {/* Create Group Plan Modal (Full Guided Experience) */}
      <CreateGroupPlanModal
        visible={isPlanWithFriendsFlowVisible}
        currentUserId={user?.id || ''}
        onClose={() => setIsPlanWithFriendsFlowVisible(false)}
        onPlanCreated={() => {
          setIsPlanWithFriendsFlowVisible(false);
          SyncService.emitActivitiesChanged({ action: 'plan' });
        }}
      />

      {/* Create Hangout Modal (Casual Social Flow) */}
      <CreateHangoutModal
        visible={isCreateHangoutVisible}
        currentUserId={user?.id || ''}
        onClose={() => setIsCreateHangoutVisible(false)}
        onCreated={() => {
          setIsCreateHangoutVisible(false);
          SyncService.emitActivitiesChanged({ action: 'hangout' });
        }}
      />

      {/* Create Event Modal (General Events & Hackathons) */}
      <CreateEventModal
        visible={isCreateEventVisible}
        currentUserId={user?.id || ''}
        onClose={() => setIsCreateEventVisible(false)}
        onEventCreated={() => {
          setIsCreateEventVisible(false);
          SyncService.emitActivitiesChanged({ action: 'create' });
        }}
      />

      {/* Create Community Modal */}
      <CreateCommunityModal
        visible={isCreateCommunityVisible}
        hobbies={userHobbies}
        currentUserId={user?.id || ''}
        defaultCity="Bengaluru"
        onClose={() => setIsCreateCommunityVisible(false)}
        onCreated={(communityId) => {
          setIsCreateCommunityVisible(false);
          SyncService.emitCommunitiesChanged({ action: 'create', communityId });
          if (communityId) {
            navigation.navigate('CommunityDetail', { communityId });
          }
        }}
      />

      {/* Create Task / Habit Modal */}
      <CreateTaskModal
        visible={isTaskModalVisible}
        hobbies={userHobbies}
        currentUserId={user?.id || ''}
        onClose={() => setIsTaskModalVisible(false)}
        onCreated={() => {
          setIsTaskModalVisible(false);
          SyncService.emitActivitiesChanged({ action: 'task' });
        }}
      />

      {/* Create Activity Modal */}
      <CreateActivityModal
        visible={isCreateModalVisible}
        hobbies={userHobbies}
        currentUserId={user?.id || ''}
        onClose={() => setIsCreateModalVisible(false)}
        onCreated={() => {
          setIsCreateModalVisible(false);
          SyncService.emitActivitiesChanged({ action: 'create' });
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  activeHomePill: {
    backgroundColor: '#101722',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  createCircleIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    backgroundColor: '#101722',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
  },
  createTabTouch: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 0,
  },
  createLabel: {
    fontSize: 11,
    fontWeight: '500',
    color: '#64748B',
    marginTop: 2,
  },
  chatIconWrapper: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatRedDot: {
    position: 'absolute',
    top: -1,
    right: -3,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#10B981',
  },
  tabIconWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    height: 26,
  },
  discoveryActiveIndicator: {
    position: 'absolute',
    bottom: -4,
    width: 22,
    height: 2,
    borderRadius: 1,
    backgroundColor: '#10B981',
  },
});

// ActivityDetailScreen — Stack route entrypoint for the redesigned FORAY Activity Detail
// Renders the unified role-aware ActivityDetailView (Attendee / Host / Participant Management).

import React from 'react';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { AppStackParamList } from '../../types/navigation';
import { useAuth } from '../../hooks/useAuth';
import { ActivityDetailView } from './detail/ActivityDetailView';

export function ActivityDetailScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<RouteProp<AppStackParamList, 'ActivityDetail'>>();
  const { user } = useAuth();

  const activityId = route.params?.activityId;
  const initialActivity = route.params?.activity || null;

  return (
    <ActivityDetailView
      visible
      activityId={activityId}
      initialActivity={initialActivity}
      currentUserId={user?.id || ''}
      initialView="details"
      onClose={() => navigation.goBack()}
    />
  );
}

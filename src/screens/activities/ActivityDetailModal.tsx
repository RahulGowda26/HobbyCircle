// ActivityDetailModal — Modal entrypoint for the redesigned FORAY Activity Detail
// Preserves ActivityDetailModalProps compatibility across Home, Discover, Profile & People screens.

import React from 'react';
import { Modal } from 'react-native';
import type { ActivityWithDetails } from '../../types/database';
import { ActivityDetailView } from './detail/ActivityDetailView';

export interface ActivityDetailModalProps {
  visible: boolean;
  activity: ActivityWithDetails | null;
  currentUserId: string;
  initialTab?: 'details' | 'manage' | 'people';
  onClose: () => void;
  onJoin: (activity: ActivityWithDetails) => Promise<void> | void;
  onLeave?: (activity: ActivityWithDetails) => Promise<void> | void;
  onOpenChat?: (activity: ActivityWithDetails) => void;
  onBookCourt?: (activity: ActivityWithDetails) => void;
  onRefresh?: () => void;
  isProcessing?: boolean;
}

export function ActivityDetailModal({
  visible,
  activity,
  currentUserId,
  initialTab = 'details',
  onClose,
  onJoin,
  onLeave,
  onOpenChat,
  onBookCourt,
  onRefresh,
}: ActivityDetailModalProps) {
  return (
    <Modal
      visible={visible && Boolean(activity)}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      {activity ? (
        <ActivityDetailView
          visible={visible}
          activityId={activity.id}
          initialActivity={activity}
          currentUserId={currentUserId}
          initialView={initialTab}
          onClose={onClose}
          onJoin={onJoin}
          onLeave={onLeave}
          onOpenChat={onOpenChat}
          onBookCourt={onBookCourt}
          onRefresh={onRefresh}
        />
      ) : null}
    </Modal>
  );
}

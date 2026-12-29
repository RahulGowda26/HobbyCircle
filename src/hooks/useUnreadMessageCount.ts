// useUnreadMessageCount — Hook to subscribe reactively to the total unread chat message count
// Automatically cleans up on unmount or user change

import { useState, useEffect } from 'react';
import { useAuth } from './useAuth';
import { ChatService } from '../services/chat.service';

export function useUnreadMessageCount(): number {
  const { user } = useAuth();
  const [unreadCount, setUnreadCount] = useState<number>(() => ChatService.getCachedUnreadCount());

  useEffect(() => {
    if (!user?.id) {
      setUnreadCount(0);
      return;
    }

    // Initialize messaging and realtime listener for this user
    ChatService.initUserMessaging(user.id);

    // Subscribe to unread count updates
    const unsubscribe = ChatService.addUnreadListener((count) => {
      setUnreadCount(count);
    });

    return () => {
      unsubscribe();
    };
  }, [user?.id]);

  return unreadCount;
}

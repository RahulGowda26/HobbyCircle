// Chat and messaging types for 1-on-1 conversations

import type { MessageRow, ProfileRow } from './database';

export interface ChatPartnerInfo {
  id: string;
  name: string;
  avatarUrl?: string | null;
  sharedHobby?: string;
  matchScore?: number;
}

export interface ChatState {
  messages: MessageRow[];
  partner: ChatPartnerInfo;
  isLoading: boolean;
  isSending: boolean;
}

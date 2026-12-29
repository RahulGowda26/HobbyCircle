// Types for Tasks & Accountability Milestone

import type { ProfileRow, HobbyRow } from './database';

export type TaskTrackingType = 'boolean' | 'numeric' | 'duration';
export type TaskRecurrenceType = 'daily' | 'weekly_days' | 'frequency_per_week' | 'one_off';
export type TaskStatus = 'pending_acceptance' | 'active' | 'declined' | 'completed' | 'archived';

export interface TaskRow {
  id: string;
  creator_id: string;
  assignee_id: string;
  hobby_id: string | null;
  title: string;
  description: string | null;
  tracking_type: TaskTrackingType;
  target_value: number;
  unit: string | null;
  recurrence_type: TaskRecurrenceType;
  recurrence_days: string[] | null;
  frequency_target: number | null;
  status: TaskStatus;
  start_date: string;
  end_date: string | null;
  current_streak: number;
  best_streak: number;
  grace_days_remaining: number;
  total_completions: number;
  last_completed_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface TaskLogRow {
  id: string;
  task_id: string;
  user_id: string;
  log_date: string;
  completed_value: number;
  is_completed: boolean;
  notes: string | null;
  proof_media_url: string | null;
  created_at: string;
  updated_at: string;
}

export type TaskNudgeType = 'nudge' | 'high_five';

export interface TaskNudgeRow {
  id: string;
  task_id: string;
  sender_id: string;
  receiver_id: string;
  nudge_type: TaskNudgeType;
  created_at: string;
}

export interface TaskWithDetails extends TaskRow {
  creator: ProfileRow;
  assignee: ProfileRow;
  hobby: HobbyRow | null;
  todayLog: TaskLogRow | null;
  recentLogs?: TaskLogRow[];
  isPartnerTask: boolean;
  canNudgeToday?: boolean;
}

export interface CreateTaskInput {
  assignee_id?: string; // If omitted or equal to creator_id, personal task
  hobby_id?: string | null;
  title: string;
  description?: string | null;
  tracking_type?: TaskTrackingType;
  target_value?: number;
  unit?: string | null;
  recurrence_type?: TaskRecurrenceType;
  recurrence_days?: string[] | null;
  frequency_target?: number | null;
  start_date?: string;
  end_date?: string | null;
}

export interface LogTaskInput {
  task_id: string;
  completed_value?: number;
  is_completed?: boolean;
  notes?: string | null;
  proof_media_url?: string | null;
}

// Task Service — Manages Personal Habits, Peer Challenges, Daily Logs, Streaks & Nudges

import { supabase } from '../lib/supabase';
import { ProfileService } from './profile.service';
import type {
  TaskRow,
  TaskLogRow,
  TaskWithDetails,
  CreateTaskInput,
  LogTaskInput,
  TaskNudgeType,
} from '../types/task';

/**
 * Returns YYYY-MM-DD string in local timezone
 */
export function getTodayDateString(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns YYYY-MM-DD string for yesterday
 */
export function getYesterdayDateString(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export class TaskService {
  /**
   * Fetch all active & pending tasks assigned to current user, plus today's check-in status
   */
  static async getMyTasks(userId: string): Promise<TaskWithDetails[]> {
    try {
      const today = getTodayDateString();

      // 1. Fetch tasks where current user is assignee
      const { data: tasksData, error: tasksError } = await supabase
        .from('tasks')
        .select(`
          *,
          hobby:hobbies(*)
        `)
        .eq('assignee_id', userId)
        .in('status', ['active', 'pending_acceptance'])
        .order('created_at', { ascending: false });

      if (tasksError) {
        if (tasksError.code === '42P01' || tasksError.code === 'PGRST205') {
          // Table doesn't exist yet on remote DB
          return [];
        }
        console.warn('[TaskService] getMyTasks error:', tasksError.message);
        return [];
      }

      if (!tasksData || tasksData.length === 0) {
        return [];
      }

      const taskIds = tasksData.map((t) => t.id);

      // 2. Fetch today's logs and participant profiles in parallel
      const [{ data: logsData, error: logsError }, profileMap] = await Promise.all([
        supabase
          .from('task_logs')
          .select('*')
          .in('task_id', taskIds)
          .eq('log_date', today),
        ProfileService.getPublicProfilesMap(
          tasksData.flatMap((t: any) => [t.creator_id, t.assignee_id])
        ),
      ]);

      if (logsError && logsError.code !== '42P01') {
        console.warn('[TaskService] getMyTasks logs error:', logsError.message);
      }

      const logsMap = new Map<string, TaskLogRow>();
      (logsData || []).forEach((log: any) => {
        logsMap.set(log.task_id, log as TaskLogRow);
      });

      return tasksData.map((task: any) => ({
        ...task,
        creator: profileMap[task.creator_id] || null,
        assignee: profileMap[task.assignee_id] || null,
        todayLog: logsMap.get(task.id) || null,
        isPartnerTask: task.creator_id !== userId,
      })) as TaskWithDetails[];
    } catch (err) {
      console.warn('[TaskService] getMyTasks unexpected error:', err);
      return [];
    }
  }

  /**
   * Fetch tasks created by current user for others (Partner Accountability)
   */
  static async getPartnerTasks(userId: string): Promise<TaskWithDetails[]> {
    try {
      const today = getTodayDateString();

      const { data: tasksData, error: tasksError } = await supabase
        .from('tasks')
        .select(`
          *,
          hobby:hobbies(*)
        `)
        .eq('creator_id', userId)
        .neq('assignee_id', userId)
        .in('status', ['active', 'pending_acceptance'])
        .order('created_at', { ascending: false });

      if (tasksError) {
        if (tasksError.code === '42P01' || tasksError.code === 'PGRST205') return [];
        console.warn('[TaskService] getPartnerTasks error:', tasksError.message);
        return [];
      }

      if (!tasksData || tasksData.length === 0) return [];

      const taskIds = tasksData.map((t) => t.id);

      // Fetch today's logs, nudges, and profiles in parallel
      const [{ data: logsData }, { data: nudgesData }, profileMap] = await Promise.all([
        supabase
          .from('task_logs')
          .select('*')
          .in('task_id', taskIds)
          .eq('log_date', today),
        supabase
          .from('task_nudges')
          .select('*')
          .eq('sender_id', userId)
          .in('task_id', taskIds)
          .gte('created_at', `${today}T00:00:00.000Z`),
        ProfileService.getPublicProfilesMap(
          tasksData.flatMap((t: any) => [t.creator_id, t.assignee_id])
        ),
      ]);

      const logsMap = new Map<string, TaskLogRow>();
      (logsData || []).forEach((log: any) => {
        logsMap.set(log.task_id, log as TaskLogRow);
      });

      const nudgedTaskIds = new Set((nudgesData || []).map((n: any) => n.task_id));

      return tasksData.map((task: any) => ({
        ...task,
        creator: profileMap[task.creator_id] || null,
        assignee: profileMap[task.assignee_id] || null,
        todayLog: logsMap.get(task.id) || null,
        isPartnerTask: true,
        canNudgeToday: !nudgedTaskIds.has(task.id),
      })) as TaskWithDetails[];
    } catch (err) {
      console.warn('[TaskService] getPartnerTasks unexpected error:', err);
      return [];
    }
  }

  /**
   * Get single task with recent history logs
   */
  static async getTaskDetails(taskId: string, userId: string): Promise<TaskWithDetails | null> {
    try {
      const today = getTodayDateString();

      const { data: taskData, error: taskError } = await supabase
        .from('tasks')
        .select(`
          *,
          hobby:hobbies(*)
        `)
        .eq('id', taskId)
        .single();

      if (taskError || !taskData) {
        return null;
      }

      const [{ data: recentLogs }, { data: nudges }, profileMap] = await Promise.all([
        supabase
          .from('task_logs')
          .select('*')
          .eq('task_id', taskId)
          .order('log_date', { ascending: false })
          .limit(30),
        supabase
          .from('task_nudges')
          .select('id')
          .eq('task_id', taskId)
          .eq('sender_id', userId)
          .gte('created_at', `${today}T00:00:00.000Z`)
          .limit(1),
        ProfileService.getPublicProfilesMap([taskData.creator_id, taskData.assignee_id]),
      ]);

      const todayLog = (recentLogs || []).find((l: any) => l.log_date === today) || null;

      return {
        ...taskData,
        creator: profileMap[taskData.creator_id] || null,
        assignee: profileMap[taskData.assignee_id] || null,
        todayLog: todayLog as TaskLogRow | null,
        recentLogs: (recentLogs || []) as TaskLogRow[],
        isPartnerTask: taskData.creator_id !== userId,
        canNudgeToday: (nudges || []).length === 0,
      } as TaskWithDetails;
    } catch (err) {
      console.warn('[TaskService] getTaskDetails unexpected error:', err);
      return null;
    }
  }

  /**
   * Create a new task (personal or assigned to an accepted connection)
   */
  static async createTask(
    userId: string,
    input: CreateTaskInput
  ): Promise<TaskRow> {
    const isPersonal = !input.assignee_id || input.assignee_id === userId;
    const assigneeId = input.assignee_id || userId;
    const initialStatus = isPersonal ? 'active' : 'pending_acceptance';

    const payload = {
      creator_id: userId,
      assignee_id: assigneeId,
      hobby_id: input.hobby_id || null,
      title: input.title.trim(),
      description: input.description?.trim() || null,
      tracking_type: input.tracking_type || 'boolean',
      target_value: input.target_value && input.target_value > 0 ? input.target_value : 1,
      unit: input.unit?.trim() || null,
      recurrence_type: input.recurrence_type || 'daily',
      recurrence_days: input.recurrence_days || null,
      frequency_target: input.frequency_target || null,
      status: initialStatus,
      start_date: input.start_date || getTodayDateString(),
      end_date: input.end_date || null,
      current_streak: 0,
      best_streak: 0,
      grace_days_remaining: 1,
      total_completions: 0,
    };

    const { data, error } = await supabase
      .from('tasks')
      .insert(payload)
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to create task: ${error.message}`);
    }

    // If assigned to another user, in-app notification is automatically generated
    // by database trigger trg_task_notification on public.tasks.

    return data as TaskRow;
  }

  /**
   * Log daily completion for a task and update streaks
   */
  static async logDailyTask(
    userId: string,
    input: LogTaskInput
  ): Promise<{ log: TaskLogRow; task: TaskRow }> {
    const today = getTodayDateString();
    const yesterday = getYesterdayDateString();

    // 1. Fetch current task state
    const { data: task, error: fetchErr } = await supabase
      .from('tasks')
      .select('*')
      .eq('id', input.task_id)
      .single();

    if (fetchErr || !task) {
      throw new Error(`Task not found: ${fetchErr?.message || ''}`);
    }

    if (task.assignee_id !== userId) {
      throw new Error('Only the assignee can log progress on this task');
    }

    if (task.status !== 'active') {
      throw new Error('This task is not currently active');
    }

    const completedValue =
      input.completed_value !== undefined
        ? input.completed_value
        : task.tracking_type === 'boolean'
        ? 1
        : task.target_value;

    const isCompleted =
      input.is_completed !== undefined
        ? input.is_completed
        : completedValue >= task.target_value;

    // 2. Upsert task_logs record for (task_id, today)
    const logPayload = {
      task_id: task.id,
      user_id: userId,
      log_date: today,
      completed_value: completedValue,
      is_completed: isCompleted,
      notes: input.notes?.trim() || null,
      proof_media_url: input.proof_media_url || null,
    };

    const { data: logData, error: logErr } = await supabase
      .from('task_logs')
      .upsert(logPayload, { onConflict: 'task_id,log_date' })
      .select()
      .single();

    if (logErr) {
      throw new Error(`Failed to log task progress: ${logErr.message}`);
    }

    // 3. Recalculate streak & completions if completed
    let newStreak = task.current_streak;
    let newGraceDays = task.grace_days_remaining;
    let newTotalCompletions = task.total_completions;

    if (isCompleted) {
      if (task.last_completed_date === today) {
        // Already completed today, no change to streak
      } else if (task.last_completed_date === yesterday) {
        // Consecutive day!
        newStreak = task.current_streak + 1;
        newTotalCompletions += 1;
      } else if (!task.last_completed_date) {
        // First completion ever
        newStreak = 1;
        newTotalCompletions += 1;
      } else {
        // Missed one or more days: check grace days
        const lastDate = new Date(task.last_completed_date);
        const currDate = new Date(today);
        const diffDays = Math.round((currDate.getTime() - lastDate.getTime()) / (1000 * 3600 * 24));

        if (diffDays === 2 && newGraceDays > 0) {
          // Exactly 1 missed day and grace day available
          newGraceDays -= 1;
          newStreak = task.current_streak + 1;
        } else {
          // Streak broken
          newStreak = 1;
        }
        newTotalCompletions += 1;
      }
    }

    const newBestStreak = Math.max(task.best_streak, newStreak);

    // 4. Update task table stats
    const { data: updatedTask, error: updateErr } = await supabase
      .from('tasks')
      .update({
        current_streak: newStreak,
        best_streak: newBestStreak,
        grace_days_remaining: newGraceDays,
        total_completions: newTotalCompletions,
        last_completed_date: isCompleted ? today : task.last_completed_date,
        updated_at: new Date().toISOString(),
      })
      .eq('id', task.id)
      .select()
      .single();

    if (updateErr) {
      console.warn('[TaskService] Streak update warning:', updateErr.message);
    }

    // If assigned by someone else and just completed, in-app notification is
    // automatically generated by database trigger trg_task_completed_notification on public.task_logs.

    return {
      log: logData as TaskLogRow,
      task: (updatedTask || task) as TaskRow,
    };
  }

  /**
   * Accept an assigned task
   */
  static async acceptTask(taskId: string, userId: string): Promise<TaskRow> {
    const { data, error } = await supabase
      .from('tasks')
      .update({ status: 'active', updated_at: new Date().toISOString() })
      .eq('id', taskId)
      .eq('assignee_id', userId)
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to accept task: ${error.message}`);
    }

    // In-app challenge accepted notification is automatically generated
    // by database trigger trg_task_notification on public.tasks.

    return data as TaskRow;
  }

  /**
   * Decline an assigned task
   */
  static async declineTask(taskId: string, userId: string): Promise<TaskRow> {
    const { data, error } = await supabase
      .from('tasks')
      .update({ status: 'declined', updated_at: new Date().toISOString() })
      .eq('id', taskId)
      .eq('assignee_id', userId)
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to decline task: ${error.message}`);
    }

    return data as TaskRow;
  }

  /**
   * Send accountability nudge or high-five to partner
   */
  static async sendNudge(
    taskId: string,
    senderId: string,
    receiverId: string,
    type: TaskNudgeType
  ): Promise<void> {
    const today = getTodayDateString();

    // Check rate limit: 1 nudge per sender per task per day
    const { data: existing } = await supabase
      .from('task_nudges')
      .select('id')
      .eq('task_id', taskId)
      .eq('sender_id', senderId)
      .gte('created_at', `${today}T00:00:00.000Z`)
      .limit(1);

    if (existing && existing.length > 0) {
      throw new Error("You've already nudged your partner today!");
    }

    const { error } = await supabase.from('task_nudges').insert({
      task_id: taskId,
      sender_id: senderId,
      receiver_id: receiverId,
      nudge_type: type,
    });

    if (error) {
      throw new Error(`Failed to send nudge: ${error.message}`);
    }

    // In-app nudge notification is automatically generated
    // by database trigger trg_task_nudge_notification on public.task_nudges.
  }
}

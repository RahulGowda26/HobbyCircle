// src/services/goal.service.ts
// HobbyCircle Goal Management Service
// Handles personal hobby goals, time periods, automatic progress calculation
// from canonical activity sessions, and local persistence.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { hobbySessionService } from './tracker/hobby-session.service';

export type GoalType = 'distance' | 'time' | 'sessions' | 'frequency' | 'milestone';
export type GoalPeriod = 'this_week' | 'this_month' | 'this_year';
export type GoalStatus = 'active' | 'completed' | 'paused';

export interface Goal {
  id: string;
  userId: string;
  hobbyId: string;
  hobbyName: string;
  category: string;
  goalType: GoalType;
  title: string;
  targetValue: number;
  currentValue: number;
  unit: string;
  period: GoalPeriod;
  startDate: string;
  endDate: string;
  status: GoalStatus;
  weeklyProgress: number[]; // e.g. [w1, w2, w3, w4]
  daysLeft: number;
  createdAt: string;
  coverImage?: string;
  icon?: string;
  iconColor?: string;
  barColor?: string;
  frequency?: 'Daily' | 'Weekly' | 'Monthly' | 'Yearly';
  reminder?: string;
}

export interface CreateGoalInput {
  userId: string;
  hobbyId: string;
  hobbyName: string;
  category: string;
  goalType: GoalType;
  title?: string;
  targetValue: number;
  unit: string;
  period: GoalPeriod;
  startDate?: string;
  endDate?: string;
  coverImage?: string;
  icon?: string;
  iconColor?: string;
  barColor?: string;
  frequency?: 'Daily' | 'Weekly' | 'Monthly' | 'Yearly';
  reminder?: string;
}

const getGoalsStorageKey = (userId: string) => `@hobbicircle:personal_goals_v2:${userId}`;

class GoalService {
  private inMemoryGoals: Goal[] | null = null;
  private activeUserId: string | null = null;

  /**
   * Reset in-memory goals cache (e.g. on user logout / account switch)
   */
  clearCache(): void {
    this.inMemoryGoals = null;
    this.activeUserId = null;
  }

  /**
   * Fetch all goals for user, computing progress from actual saved sessions
   */
  async getUserGoals(userId: string): Promise<Goal[]> {
    try {
      if (this.activeUserId !== userId || !this.inMemoryGoals) {
        this.activeUserId = userId;
        const key = getGoalsStorageKey(userId);
        const stored = await AsyncStorage.getItem(key);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) {
            // Filter out any legacy mock seed goals
            const cleanGoals = parsed.filter(
              (g: any) =>
                g &&
                typeof g.id === 'string' &&
                !g.id.startsWith('seed-goal-') &&
                !g.id.includes('seed') &&
                g.userId !== 'default_user'
            );
            this.inMemoryGoals = cleanGoals;
            if (cleanGoals.length !== parsed.length) {
              await AsyncStorage.setItem(key, JSON.stringify(cleanGoals));
            }
          } else {
            this.inMemoryGoals = [];
          }
        } else {
          this.inMemoryGoals = [];
        }
      }

      // Reconcile and calculate progress from canonical activity sessions
      await this.recalculateGoalProgress(userId);
      return this.inMemoryGoals || [];
    } catch {
      return this.inMemoryGoals || [];
    }
  }

  /**
   * Automatically calculate goal progress from canonical saved sessions
   */
  async recalculateGoalProgress(userId: string): Promise<void> {
    if (!this.inMemoryGoals || this.inMemoryGoals.length === 0) return;

    try {
      const sessions = await hobbySessionService.getUserSessions(userId);
      if (!sessions || sessions.length === 0) return;

      let changed = false;

      this.inMemoryGoals = this.inMemoryGoals.map((goal) => {
        // Parse local date bounds for the goal window if present
        const startMs = goal.startDate ? new Date(`${goal.startDate}T00:00:00`).getTime() : null;
        const endMs = goal.endDate ? new Date(`${goal.endDate}T23:59:59.999`).getTime() : null;

        // Find matching sessions for this hobby/category within goal date bounds
        const matchingSessions = sessions.filter((s) => {
          const matchHobby =
            s.hobby_name?.toLowerCase() === goal.hobbyName.toLowerCase() ||
            s.template_id?.toLowerCase().includes(goal.hobbyId.toLowerCase()) ||
            s.category?.toLowerCase() === goal.hobbyId.toLowerCase() ||
            s.category?.toLowerCase() === goal.hobbyName.toLowerCase();
          if (!matchHobby) return false;
          if (startMs && endMs && s.started_at) {
            const startedMs = new Date(s.started_at).getTime();
            if (!Number.isNaN(startedMs) && (startedMs < startMs || startedMs > endMs)) {
              return false;
            }
          }
          return true;
        });

        let computedProgress = goal.currentValue;

        if (goal.goalType === 'distance') {
          const totalMeters = matchingSessions.reduce((acc, s) => acc + (s.distance_meters || 0), 0);
          const totalKm = Math.round((totalMeters / 1000) * 10) / 10;
          if (totalKm > 0) {
            computedProgress = Math.max(goal.currentValue, totalKm);
          }
        } else if (goal.goalType === 'sessions') {
          if (matchingSessions.length > 0) {
            computedProgress = Math.max(goal.currentValue, matchingSessions.length);
          }
        } else if (goal.goalType === 'time') {
          const totalSec = matchingSessions.reduce((acc, s) => acc + (s.duration_seconds || 0), 0);
          const totalHrs = Math.round((totalSec / 3600) * 10) / 10;
          if (totalHrs > 0) {
            computedProgress = Math.max(goal.currentValue, totalHrs);
          }
        }

        const isCompleted = computedProgress >= goal.targetValue;
        const newStatus: GoalStatus = isCompleted ? 'completed' : goal.status;

        if (computedProgress !== goal.currentValue || newStatus !== goal.status) {
          changed = true;
          return {
            ...goal,
            currentValue: computedProgress,
            status: newStatus,
          };
        }
        return goal;
      });

      if (changed) {
        const key = getGoalsStorageKey(userId);
        await AsyncStorage.setItem(key, JSON.stringify(this.inMemoryGoals));
      }
    } catch (err) {
      console.warn('[GoalService] recalculateGoalProgress error:', err);
    }
  }

  /**
   * Create a new goal
   */
  async createGoal(input: CreateGoalInput): Promise<Goal> {
    const goals = await this.getUserGoals(input.userId);

    const title =
      input.title ||
      `${input.hobbyName} ${input.targetValue} ${input.unit}`;

    const now = new Date();
    let daysToAdd = 30;
    if (input.period === 'this_week') daysToAdd = 7;
    if (input.period === 'this_year') daysToAdd = 365;

    const endDate =
      input.endDate ||
      new Date(now.getTime() + daysToAdd * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    const startDate = input.startDate || now.toISOString().split('T')[0];

    const newGoal: Goal = {
      id: `goal-${Date.now()}`,
      userId: input.userId,
      hobbyId: input.hobbyId,
      hobbyName: input.hobbyName,
      category: input.category,
      goalType: input.goalType,
      title,
      targetValue: input.targetValue,
      currentValue: 0,
      unit: input.unit,
      period: input.period,
      startDate,
      endDate,
      status: 'active',
      weeklyProgress: [0, 0, 0, 0],
      daysLeft: daysToAdd,
      createdAt: now.toISOString(),
      coverImage: input.coverImage,
      icon: input.icon,
      iconColor: input.iconColor,
      barColor: input.barColor,
      frequency: input.frequency || (input.period === 'this_week' ? 'Weekly' : input.period === 'this_year' ? 'Yearly' : 'Monthly'),
      reminder: input.reminder || 'Every Mon, 9:00 AM',
    };

    const updated = [newGoal, ...goals];
    this.inMemoryGoals = updated;
    await AsyncStorage.setItem(getGoalsStorageKey(input.userId), JSON.stringify(updated));

    // Reconcile immediately with past sessions
    await this.recalculateGoalProgress(input.userId);
    return newGoal;
  }

  /**
   * Update manual milestone progress
   */
  async updateMilestone(goalId: string, value: number): Promise<void> {
    if (!this.inMemoryGoals) return;
    this.inMemoryGoals = this.inMemoryGoals.map((g) => {
      if (g.id === goalId) {
        const isCompleted = value >= g.targetValue;
        return {
          ...g,
          currentValue: value,
          status: isCompleted ? 'completed' : g.status,
        };
      }
      return g;
    });
    if (this.activeUserId) {
      await AsyncStorage.setItem(getGoalsStorageKey(this.activeUserId), JSON.stringify(this.inMemoryGoals));
    }
  }

  /**
   * Delete goal
   */
  async deleteGoal(goalId: string): Promise<void> {
    if (!this.inMemoryGoals) return;
    this.inMemoryGoals = this.inMemoryGoals.filter((g) => g.id !== goalId);
    if (this.activeUserId) {
      await AsyncStorage.setItem(getGoalsStorageKey(this.activeUserId), JSON.stringify(this.inMemoryGoals));
    }
  }
}

export const goalService = new GoalService();

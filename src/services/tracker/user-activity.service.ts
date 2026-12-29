// src/services/tracker/user-activity.service.ts
// Foray Universal Activity Tracker — User Activities & Custom Metrics Service
// Manages local offline caching, optimistic updates, and Supabase synchronization

import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../../lib/supabase';
import type {
  UserActivity,
  CustomMetricDefinition,
  ActivityTemplateItem,
  ActivityCategoryType,
  WeeklyDayProgress,
} from '../../types/activity-tracker';
import { ACTIVITY_TEMPLATE_CATALOG, getTemplateById } from './activity-catalog.data';
import { hobbySessionService } from './hobby-session.service';

const USER_ACTIVITIES_STORAGE_KEY = '@foray:user_activities_cache_v2';
const DRAFT_CUSTOM_ACTIVITY_KEY = '@foray:draft_custom_activity';

function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

class UserActivityService {
  private memoryCache: Map<string, UserActivity[]> = new Map();

  /**
   * Reset in-memory activity cache (e.g. on user logout / account switch)
   */
  clearCache(): void {
    this.memoryCache.clear();
  }

  /**
   * Returns user's active activities with fallback defaults for first-time users.
   */
  async getUserActivities(userId: string): Promise<UserActivity[]> {
    if (!userId) return [];

    // 1. Check in-memory cache
    if (this.memoryCache.has(userId)) {
      return this.memoryCache.get(userId)!;
    }

    // 2. Check AsyncStorage
    try {
      const cached = await AsyncStorage.getItem(`${USER_ACTIVITIES_STORAGE_KEY}_${userId}`);
      if (cached) {
        const parsed: UserActivity[] = JSON.parse(cached);
        this.memoryCache.set(userId, parsed);
        this.refreshFromSupabase(userId).catch(() => {});
        return parsed;
      }
    } catch {
      // ignore
    }

    // 3. Attempt network fetch
    const remote = await this.refreshFromSupabase(userId);
    if (remote && remote.length > 0) {
      return remote;
    }

    // 4. First-time seed: Running, Gym / Strength, Chess (matching Screen 1 Reference)
    const initialSeed = this.createDefaultSeedActivities(userId);
    await this.saveActivitiesLocally(userId, initialSeed);
    return initialSeed;
  }

  private createDefaultSeedActivities(userId: string): UserActivity[] {
    const defaultTemplateIds = ['running', 'gym', 'chess'];
    return defaultTemplateIds
      .map((tId) => {
        const tmpl = getTemplateById(tId);
        if (!tmpl) return null;
        const actId = generateUUID();
        return {
          id: actId,
          userId,
          templateId: tmpl.id,
          name: tmpl.name,
          description: tmpl.description,
          category: tmpl.category,
          icon: tmpl.icon,
          coverImage: tmpl.coverImage,
          configuration: {
            supportsLiveTracking: tmpl.supportsLiveTracking,
            supportsManualLogging: tmpl.supportsManualLogging,
            defaultUnits: {},
            goals: [],
            reminders: [],
          },
          metrics: tmpl.defaultMetrics.map((m, idx) => ({
            ...m,
            id: generateUUID(),
            activityId: actId,
            sortOrder: idx,
          })),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          sessionCountThisWeek: tId === 'running' ? 4 : tId === 'gym' ? 3 : 5,
        };
      })
      .filter(Boolean) as UserActivity[];
  }

  /**
   * Refreshes user activities from Supabase.
   */
  async refreshFromSupabase(userId: string): Promise<UserActivity[]> {
    try {
      const { data: actRows, error: actError } = await supabase
        .from('user_activities')
        .select('*')
        .eq('user_id', userId)
        .is('archived_at', null)
        .order('created_at', { ascending: false });

      if (actError || !actRows) {
        return this.memoryCache.get(userId) || [];
      }

      if (actRows.length === 0) return [];

      const actIds = actRows.map((r: any) => r.id);
      const { data: metricRows } = await supabase
        .from('metric_definitions')
        .select('*')
        .in('activity_id', actIds)
        .order('sort_order', { ascending: true });

      const metricsByActivity = new Map<string, CustomMetricDefinition[]>();
      (metricRows || []).forEach((mr: any) => {
        const list = metricsByActivity.get(mr.activity_id) || [];
        list.push({
          id: mr.id,
          activityId: mr.activity_id,
          name: mr.name,
          key: mr.key,
          dataType: mr.data_type,
          unit: mr.unit,
          isRequired: mr.is_required,
          configuration: mr.configuration,
          sortOrder: mr.sort_order,
        });
        metricsByActivity.set(mr.activity_id, list);
      });

      const fullActivities: UserActivity[] = actRows.map((r: any) => ({
        id: r.id,
        userId: r.user_id,
        templateId: r.template_id,
        name: r.name,
        description: r.description,
        category: r.category as ActivityCategoryType,
        icon: r.icon,
        coverImage: r.cover_image,
        configuration: r.configuration || {
          supportsLiveTracking: true,
          supportsManualLogging: true,
        },
        metrics: metricsByActivity.get(r.id) || [],
        archivedAt: r.archived_at,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      }));

      await this.saveActivitiesLocally(userId, fullActivities);
      return fullActivities;
    } catch {
      return this.memoryCache.get(userId) || [];
    }
  }

  /**
   * Adds an activity from a template into the user's account.
   */
  async addActivityFromTemplate(userId: string, template: ActivityTemplateItem): Promise<UserActivity> {
    const existing = await this.getUserActivities(userId);
    const duplicate = existing.find(
      (a) => a.templateId === template.id || a.name.toLowerCase() === template.name.toLowerCase()
    );
    if (duplicate) {
      return duplicate;
    }

    const newActivityId = generateUUID();
    const newActivity: UserActivity = {
      id: newActivityId,
      userId,
      templateId: template.id,
      name: template.name,
      description: template.description,
      category: template.category,
      icon: template.icon,
      coverImage: template.coverImage,
      configuration: {
        supportsLiveTracking: template.supportsLiveTracking,
        supportsManualLogging: template.supportsManualLogging,
        defaultUnits: {},
        goals: [],
        reminders: [],
      },
      metrics: template.defaultMetrics.map((m, idx) => ({
        ...m,
        id: generateUUID(),
        activityId: newActivityId,
        sortOrder: idx,
      })),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      sessionCountThisWeek: 0,
    };

    const updated = [newActivity, ...existing];
    await this.saveActivitiesLocally(userId, updated);

    // Sync to Supabase in background
    this.persistActivityToRemote(newActivity).catch((err) => {
      console.warn('Background sync failed for user activity:', err);
    });

    return newActivity;
  }

  /**
   * Creates a brand-new custom activity.
   */
  async createCustomActivity(
    userId: string,
    params: {
      name: string;
      category: ActivityCategoryType;
      icon: string;
      description?: string;
      coverImage?: string;
      metrics: Omit<CustomMetricDefinition, 'id' | 'activityId'>[];
      supportsLiveTracking?: boolean;
      supportsManualLogging?: boolean;
    }
  ): Promise<UserActivity> {
    const newActivityId = generateUUID();
    const existing = await this.getUserActivities(userId);

    const newActivity: UserActivity = {
      id: newActivityId,
      userId,
      templateId: null,
      name: params.name.trim(),
      description: params.description?.trim() || null,
      category: params.category,
      icon: params.icon,
      coverImage:
        params.coverImage ||
        'https://images.unsplash.com/photo-1517649763962-0c623266ddc0?auto=format&fit=crop&w=1200&q=80',
      configuration: {
        supportsLiveTracking: params.supportsLiveTracking ?? true,
        supportsManualLogging: params.supportsManualLogging ?? true,
        defaultUnits: {},
        goals: [],
        reminders: [],
      },
      metrics: params.metrics.map((m, idx) => ({
        ...m,
        id: generateUUID(),
        activityId: newActivityId,
        sortOrder: idx,
      })),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      sessionCountThisWeek: 0,
    };

    const updated = [newActivity, ...existing];
    await this.saveActivitiesLocally(userId, updated);

    this.persistActivityToRemote(newActivity).catch((err) => {
      console.warn('Remote sync error for custom activity:', err);
    });

    return newActivity;
  }

  /**
   * Gets a specific activity by ID
   */
  async getActivityById(userId: string, activityId: string): Promise<UserActivity | null> {
    const activities = await this.getUserActivities(userId);
    return activities.find((a) => a.id === activityId) || null;
  }

  /**
   * Updates an existing activity.
   */
  async updateActivity(userId: string, updatedActivity: UserActivity): Promise<void> {
    const activities = await this.getUserActivities(userId);
    const index = activities.findIndex((a) => a.id === updatedActivity.id);
    if (index >= 0) {
      activities[index] = { ...updatedActivity, updatedAt: new Date().toISOString() };
      await this.saveActivitiesLocally(userId, activities);
      this.persistActivityToRemote(activities[index]).catch(() => {});
    }
  }

  /**
   * Archives (soft delete) an activity to preserve historical sessions
   */
  async archiveActivity(userId: string, activityId: string): Promise<void> {
    const activities = await this.getUserActivities(userId);
    const filtered = activities.filter((a) => a.id !== activityId);
    await this.saveActivitiesLocally(userId, filtered);

    supabase
      .from('user_activities')
      .update({ archived_at: new Date().toISOString() })
      .eq('id', activityId)
      .eq('user_id', userId)
      .then(() => {});
  }

  /**
   * Calculates 7-day weekly progress for Tracker Home Screen 1
   */
  async getWeeklyProgress(userId: string): Promise<WeeklyDayProgress[]> {
    const now = new Date();
    const currentDay = now.getDay(); // 0 is Sun, 1 is Mon...
    // Mon = 0 ... Sun = 6
    const mondayOffset = (currentDay + 6) % 7;
    const monday = new Date(now);
    monday.setDate(now.getDate() - mondayOffset);
    monday.setHours(0, 0, 0, 0);

    const days: WeeklyDayProgress[] = [];
    const dayNames: WeeklyDayProgress['dayName'][] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

    // Get user sessions from canonical service
    let userSessions: any[] = [];
    try {
      userSessions = (await hobbySessionService.getUserSessions(userId)) || [];
    } catch {
      userSessions = [];
    }

    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const dStr = d.toISOString().split('T')[0];

      const matchingSessions = userSessions.filter((s: any) => {
        const sDate = (s.started_at || s.startedAt || '').split('T')[0];
        return sDate === dStr;
      });

      const totalMinutes = Math.round(
        matchingSessions.reduce((acc: number, s: any) => acc + (s.duration_seconds || 0), 0) / 60
      );

      const isToday = d.toDateString() === now.toDateString();

      days.push({
        dayName: dayNames[i],
        dayIndex: i,
        dateStr: dStr,
        completedCount: matchingSessions.length,
        totalMinutes,
        isToday,
      });
    }

    return days;
  }

  private async saveActivitiesLocally(userId: string, activities: UserActivity[]) {
    this.memoryCache.set(userId, activities);
    try {
      await AsyncStorage.setItem(`${USER_ACTIVITIES_STORAGE_KEY}_${userId}`, JSON.stringify(activities));
    } catch {
      // ignore
    }
  }

  private async persistActivityToRemote(activity: UserActivity) {
    try {
      await supabase.from('user_activities').upsert({
        id: activity.id,
        user_id: activity.userId,
        template_id: activity.templateId,
        name: activity.name,
        description: activity.description,
        category: activity.category,
        icon: activity.icon,
        cover_image: activity.coverImage,
        configuration: activity.configuration,
        updated_at: new Date().toISOString(),
      });

      if (activity.metrics && activity.metrics.length > 0) {
        const metricRows = activity.metrics.map((m) => ({
          id: m.id,
          activity_id: activity.id,
          user_id: activity.userId,
          name: m.name,
          key: m.key,
          data_type: m.dataType,
          unit: m.unit || '',
          is_required: m.isRequired,
          configuration: m.configuration || {},
          sort_order: m.sortOrder,
          updated_at: new Date().toISOString(),
        }));

        await supabase.from('metric_definitions').upsert(metricRows);
      }
    } catch (e) {
      console.warn('Failed to upsert to Supabase:', e);
    }
  }
}

export const userActivityService = new UserActivityService();


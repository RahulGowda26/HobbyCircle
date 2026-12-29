// src/services/friend-plan.service.ts
// HobbyCircle Friend Planning Service
// Coordinates informal friend activity plans, invitations, RSVPs, and venues
// Persists plans and connects with Home upcoming plans and chat channels.

import AsyncStorage from '@react-native-async-storage/async-storage';

export type PlanRsvpStatus = 'going' | 'maybe' | 'declined';
export type PlanStatus = 'upcoming' | 'completed' | 'cancelled';

export interface PlanAttendee {
  id: string;
  name: string;
  avatarUrl?: string;
  status: PlanRsvpStatus;
}

export interface FriendPlan {
  id: string;
  creatorId: string;
  activityName: string;
  activityCategory: string;
  description?: string;
  dateStr: string; // e.g. "Thu, 30 Oct 2026"
  targetDate: string; // ISO "YYYY-MM-DD"
  startTime?: string; // e.g. "5:00 PM"
  endTime?: string; // e.g. "6:30 PM"
  timeStr: string; // e.g. "5:00 PM – 6:30 PM"
  venueName: string;
  venueAddress: string;
  heroImageUrl?: string;
  galleryImages?: string[];
  favoriteCount?: number;
  maxCapacity?: number;
  message?: string; // notes
  privacy: 'friends' | 'public' | 'solo';
  participationType?: 'solo' | 'friends' | 'group';
  tags?: string[]; // e.g. ['Sport', 'Indoor', 'With Friends']
  attendees: PlanAttendee[];
  myRsvp: PlanRsvpStatus | null;
  status: PlanStatus;
  isUpcoming: boolean;
  reminderEnabled?: boolean;
  reminderMinutesBefore?: number;
  notificationId?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface CreateFriendPlanInput {
  creatorId: string;
  activityName: string;
  activityCategory: string;
  description?: string;
  dateStr: string;
  targetDate?: string;
  startTime?: string;
  endTime?: string;
  timeStr: string;
  venueName: string;
  venueAddress: string;
  heroImageUrl?: string;
  galleryImages?: string[];
  favoriteCount?: number;
  maxCapacity?: number;
  message?: string;
  privacy: 'friends' | 'public' | 'solo';
  participationType?: 'solo' | 'friends' | 'group';
  tags?: string[];
  inviteeIds?: string[];
  attendees?: PlanAttendee[];
  reminderEnabled?: boolean;
  reminderMinutesBefore?: number;
}

const getPlansStorageKey = (userId: string) => `@hobbicircle:friend_plans:${userId}`;

function formatIsoDate(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatDisplayDate(d: Date): string {
  return d.toLocaleDateString('en-US', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function getInitialSeedPlans(): FriendPlan[] {
  return [];
}

class FriendPlanService {
  private inMemoryPlans: FriendPlan[] | null = null;
  private activeUserId: string | null = null;

  /**
   * Reset in-memory plans cache (e.g. on user logout / account switch)
   */
  clearCache(): void {
    this.inMemoryPlans = null;
    this.activeUserId = null;
  }

  async getPlans(userId: string): Promise<FriendPlan[]> {
    try {
      if (this.activeUserId !== userId || !this.inMemoryPlans) {
        this.activeUserId = userId;
        const key = getPlansStorageKey(userId);
        const stored = await AsyncStorage.getItem(key);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) {
            // Filter out any legacy mock seed plans
            const cleanPlans = parsed.filter(
              (p: any) =>
                p &&
                typeof p.id === 'string' &&
                !p.id.startsWith('seed-plan-') &&
                p.creatorId !== 'default_user'
            );
            this.inMemoryPlans = cleanPlans;
            if (cleanPlans.length !== parsed.length) {
              await AsyncStorage.setItem(key, JSON.stringify(cleanPlans));
            }
          } else {
            this.inMemoryPlans = [];
          }
        } else {
          this.inMemoryPlans = [];
        }
      }
      return this.inMemoryPlans || [];
    } catch {
      return this.inMemoryPlans || [];
    }
  }

  async createPlan(input: CreateFriendPlanInput): Promise<FriendPlan> {
    const plans = await this.getPlans(input.creatorId);

    const now = new Date();
    const targetDate = input.targetDate || formatIsoDate(now);

    const newPlan: FriendPlan = {
      id: `plan-${Date.now()}`,
      creatorId: input.creatorId,
      activityName: input.activityName,
      activityCategory: input.activityCategory,
      description: input.description,
      dateStr: input.dateStr,
      targetDate,
      startTime: input.startTime,
      endTime: input.endTime,
      timeStr: input.timeStr,
      venueName: input.venueName,
      venueAddress: input.venueAddress,
      heroImageUrl:
        input.heroImageUrl ||
        'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?w=800&auto=format&fit=crop&q=80',
      galleryImages: input.galleryImages || (input.heroImageUrl ? [input.heroImageUrl] : undefined),
      favoriteCount: input.favoriteCount || 0,
      maxCapacity: input.maxCapacity || 10,
      message: input.message,
      privacy: input.privacy,
      participationType: input.participationType || 'friends',
      tags: input.tags && input.tags.length > 0 ? input.tags : ['Sport', 'With Friends'],
      attendees: input.attendees && input.attendees.length > 0 ? input.attendees : [
        {
          id: input.creatorId,
          name: 'You',
          status: 'going',
        },
      ],
      myRsvp: 'going',
      status: 'upcoming',
      isUpcoming: true,
      reminderEnabled: input.reminderEnabled !== undefined ? input.reminderEnabled : true,
      reminderMinutesBefore: input.reminderMinutesBefore || 30,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };

    const updated = [newPlan, ...plans];
    this.inMemoryPlans = updated;
    await AsyncStorage.setItem(getPlansStorageKey(input.creatorId), JSON.stringify(updated));
    return newPlan;
  }

  async updatePlan(planId: string, updates: Partial<FriendPlan>): Promise<FriendPlan> {
    const userId = this.activeUserId || 'default_user';
    const plans = await this.getPlans(userId);

    let updatedPlan: FriendPlan | null = null;
    const updatedList = plans.map((p) => {
      if (p.id === planId) {
        updatedPlan = {
          ...p,
          ...updates,
          updatedAt: new Date().toISOString(),
        };
        return updatedPlan;
      }
      return p;
    });

    if (!updatedPlan) {
      throw new Error(`Plan with ID ${planId} not found`);
    }

    this.inMemoryPlans = updatedList;
    await AsyncStorage.setItem(getPlansStorageKey(userId), JSON.stringify(updatedList));
    return updatedPlan;
  }

  async updateRsvp(planId: string, rsvp: PlanRsvpStatus): Promise<void> {
    const userId = this.activeUserId || 'default_user';
    if (!this.inMemoryPlans) await this.getPlans(userId);
    if (!this.inMemoryPlans) return;

    this.inMemoryPlans = this.inMemoryPlans.map((p) => {
      if (p.id === planId) {
        const attendees = p.attendees.map((a) =>
          a.id === userId || a.name === 'You' ? { ...a, status: rsvp } : a
        );
        return {
          ...p,
          myRsvp: rsvp,
          attendees,
        };
      }
      return p;
    });

    const key = getPlansStorageKey(userId);
    await AsyncStorage.setItem(key, JSON.stringify(this.inMemoryPlans));
  }

  async cancelPlan(planId: string): Promise<void> {
    const userId = this.activeUserId || 'default_user';
    if (!this.inMemoryPlans) await this.getPlans(userId);
    if (!this.inMemoryPlans) return;

    this.inMemoryPlans = this.inMemoryPlans.map((p) => {
      if (p.id === planId) {
        return {
          ...p,
          status: 'cancelled' as PlanStatus,
          isUpcoming: false,
          updatedAt: new Date().toISOString(),
        };
      }
      return p;
    });

    const key = getPlansStorageKey(userId);
    await AsyncStorage.setItem(key, JSON.stringify(this.inMemoryPlans));
  }

  async deletePlan(planId: string): Promise<void> {
    const userId = this.activeUserId || 'default_user';
    if (!this.inMemoryPlans) await this.getPlans(userId);
    if (!this.inMemoryPlans) return;

    this.inMemoryPlans = this.inMemoryPlans.filter((p) => p.id !== planId);
    const key = getPlansStorageKey(userId);
    await AsyncStorage.setItem(key, JSON.stringify(this.inMemoryPlans));
  }
}

export const friendPlanService = new FriendPlanService();

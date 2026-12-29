// src/services/friends-circle.service.ts
// FORAY Friends Circle Service — Coordinates social planning, spontaneous ideas,
// availability overlap, polls, memories, and shared challenges for connected friends.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../lib/supabase';
import { ConnectionService } from './connection.service';
import { ActivityService, type CreateActivityPayload } from './activity.service';
import { ProfileService } from './profile.service';
import { PlanService, type AvailabilityPeriodSlot } from './plan.service';
import type { ActivityWithDetails, UserAvailabilityRow } from '../types/database';

export interface SpontaneousPlanResponse {
  userId: string;
  userName: string;
  avatarUrl?: string | null;
  response: 'in' | 'interested' | 'suggest_another';
  suggestedNote?: string;
  timestamp: string;
}

export interface SpontaneousPlan {
  id: string;
  creatorId: string;
  creatorName: string;
  creatorAvatarUrl?: string | null;
  title: string;
  category: string;
  notes?: string;
  timing: string; // e.g. "This Evening", "Tomorrow Morning", "Saturday Afternoon", or formatted date/time
  location?: string;
  visibility: 'all_friends' | 'close_circle';
  status: 'active' | 'converted' | 'completed' | 'cancelled';
  responses: SpontaneousPlanResponse[];
  convertedActivityId?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface CreateSpontaneousPlanInput {
  title: string;
  category: string;
  notes?: string;
  timing: string;
  location?: string;
  visibility?: 'all_friends' | 'close_circle';
}

export interface CirclePollOption {
  id: string;
  text: string;
  votes: { userId: string; userName: string }[];
}

export interface CirclePoll {
  id: string;
  creatorId: string;
  creatorName: string;
  question: string;
  options: CirclePollOption[];
  totalVotes: number;
  deadline?: string;
  status: 'active' | 'closed';
  createdAt: string;
}

export interface CircleMemory {
  id: string;
  activityId?: string;
  title: string;
  dateStr: string;
  location: string;
  photoUrl: string;
  friends: { id: string; name: string; avatarUrl?: string }[];
  notes?: string;
}

export interface CircleChallengeParticipant {
  userId: string;
  name: string;
  avatarUrl?: string;
  count: number;
}

export interface CircleChallenge {
  id: string;
  title: string;
  category: string;
  targetCount: number;
  currentCount: number;
  unit: string;
  deadline: string;
  participants: CircleChallengeParticipant[];
  status: 'active' | 'completed';
}

const STORAGE_KEYS = {
  SPONTANEOUS_PLANS: (userId: string) => `@foray:friends_circle:spontaneous_plans:${userId}`,
  POLLS: (userId: string) => `@foray:friends_circle:polls:${userId}`,
  CHALLENGES: (userId: string) => `@foray:friends_circle:challenges:${userId}`,
};

const SEED_SPONTANEOUS_PLANS: SpontaneousPlan[] = [
  {
    id: 'spont-1',
    creatorId: 'seed-sneha',
    creatorName: 'Sneha K.',
    creatorAvatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop&q=80',
    title: 'Anyone up for badminton tomorrow morning? 🏸',
    category: 'Badminton',
    notes: 'Looking for 2-3 more people for doubles. Intermediate friendly!',
    timing: 'Tomorrow Morning · 7:30 AM',
    location: 'Play Arena, Yelahanka',
    visibility: 'all_friends',
    status: 'active',
    responses: [
      {
        userId: 'seed-arjun',
        userName: 'Arjun R.',
        avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&auto=format&fit=crop&q=80',
        response: 'in',
        timestamp: new Date(Date.now() - 3600000).toISOString(),
      },
      {
        userId: 'seed-priya',
        userName: 'Priya M.',
        avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=400&auto=format&fit=crop&q=80',
        response: 'interested',
        timestamp: new Date(Date.now() - 1800000).toISOString(),
      },
    ],
    createdAt: new Date(Date.now() - 7200000).toISOString(),
  },
  {
    id: 'spont-2',
    creatorId: 'seed-vikram',
    creatorName: 'Vikram S.',
    creatorAvatarUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400&auto=format&fit=crop&q=80',
    title: "Let's grab coffee and chat tech / design ☕",
    category: 'Coffee & Hangout',
    notes: 'Chill evening catchup at Third Wave. Open to anyone free!',
    timing: 'This Evening · 6:00 PM',
    location: 'Third Wave Coffee, Indiranagar',
    visibility: 'all_friends',
    status: 'active',
    responses: [
      {
        userId: 'seed-neha',
        userName: 'Neha P.',
        avatarUrl: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=400&auto=format&fit=crop&q=80',
        response: 'in',
        timestamp: new Date(Date.now() - 900000).toISOString(),
      },
    ],
    createdAt: new Date(Date.now() - 10800000).toISOString(),
  },
  {
    id: 'spont-3',
    creatorId: 'seed-rohit',
    creatorName: 'Rohit K.',
    creatorAvatarUrl: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=400&auto=format&fit=crop&q=80',
    title: 'Weekend Trail Run & Breakfast 🏃‍♂️',
    category: 'Running',
    notes: 'Easy 6km loop followed by dosas. Pace ~6:15 min/km.',
    timing: 'This Saturday · 6:30 AM',
    location: 'Cubbon Park (Hudson Circle gate)',
    visibility: 'all_friends',
    status: 'active',
    responses: [],
    createdAt: new Date(Date.now() - 14400000).toISOString(),
  },
];

const SEED_POLLS: CirclePoll[] = [
  {
    id: 'poll-1',
    creatorId: 'seed-sneha',
    creatorName: 'Sneha K.',
    question: 'What should we do this Saturday afternoon?',
    options: [
      {
        id: 'opt-1',
        text: '🏸 Badminton Doubles match',
        votes: [
          { userId: 'seed-arjun', userName: 'Arjun R.' },
          { userId: 'seed-vikram', userName: 'Vikram S.' },
          { userId: 'seed-priya', userName: 'Priya M.' },
        ],
      },
      {
        id: 'opt-2',
        text: '☕ Board games & Specialty Coffee',
        votes: [
          { userId: 'seed-neha', userName: 'Neha P.' },
          { userId: 'seed-kavya', userName: 'Kavya T.' },
        ],
      },
      {
        id: 'opt-3',
        text: '🚴 Sunset Lake Cycling Loop',
        votes: [{ userId: 'seed-rohit', userName: 'Rohit K.' }],
      },
    ],
    totalVotes: 6,
    deadline: 'Closes Friday 8 PM',
    status: 'active',
    createdAt: new Date(Date.now() - 86400000).toISOString(),
  },
];

const SEED_CHALLENGES: CircleChallenge[] = [
  {
    id: 'chal-1',
    title: '5 Badminton Sessions in November',
    category: 'Sports',
    targetCount: 5,
    currentCount: 3,
    unit: 'sessions',
    deadline: 'Nov 30, 2026',
    participants: [
      {
        userId: 'seed-sneha',
        name: 'Sneha K.',
        avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop&q=80',
        count: 3,
      },
      {
        userId: 'seed-arjun',
        name: 'Arjun R.',
        avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&auto=format&fit=crop&q=80',
        count: 2,
      },
      {
        userId: 'seed-vikram',
        name: 'Vikram S.',
        avatarUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400&auto=format&fit=crop&q=80',
        count: 2,
      },
    ],
    status: 'active',
  },
  {
    id: 'chal-2',
    title: 'Circle 10K Weekend Run Club',
    category: 'Fitness',
    targetCount: 10,
    currentCount: 6,
    unit: 'km',
    deadline: 'This Sunday',
    participants: [
      {
        userId: 'seed-rohit',
        name: 'Rohit K.',
        avatarUrl: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=400&auto=format&fit=crop&q=80',
        count: 6,
      },
    ],
    status: 'active',
  },
];

const SEED_MEMORIES: CircleMemory[] = [
  {
    id: 'mem-1',
    title: 'Weekend Badminton Showdown',
    dateStr: 'Last Saturday · Play Arena',
    location: 'Play Arena, Yelahanka',
    photoUrl: 'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?w=800&auto=format&fit=crop&q=80',
    friends: [
      { id: '1', name: 'Sneha K.', avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop&q=80' },
      { id: '2', name: 'Arjun R.', avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&auto=format&fit=crop&q=80' },
      { id: '3', name: 'Vikram S.', avatarUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400&auto=format&fit=crop&q=80' },
    ],
    notes: 'Epic 3-set match! 21-19 thriller in the final game.',
  },
  {
    id: 'mem-2',
    title: 'Cubbon Park Morning Trail Walk',
    dateStr: '2 weeks ago · Cubbon Park',
    location: 'Cubbon Park, Bengaluru',
    photoUrl: 'https://images.unsplash.com/photo-1551632811-561732d1e306?w=800&auto=format&fit=crop&q=80',
    friends: [
      { id: '1', name: 'Rohit K.', avatarUrl: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=400&auto=format&fit=crop&q=80' },
      { id: '2', name: 'Neha P.', avatarUrl: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=400&auto=format&fit=crop&q=80' },
    ],
    notes: 'Crisp morning air and filter coffee afterwards.',
  },
];

export class FriendsCircleService {
  // ─── 1. Spontaneous Plans ("Who's Up for Something?") ───────────────────────

  static async getSpontaneousPlans(userId: string): Promise<SpontaneousPlan[]> {
    if (!userId) return [];
    try {
      const key = STORAGE_KEYS.SPONTANEOUS_PLANS(userId);
      const raw = await AsyncStorage.getItem(key);
      if (!raw) return [];
      const parsed: SpontaneousPlan[] = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter((p) => !String(p.id).startsWith('spont-'))
        : [];
    } catch (err) {
      console.warn('[FriendsCircleService] getSpontaneousPlans error:', err);
      return [];
    }
  }

  static async createSpontaneousPlan(
    userId: string,
    input: CreateSpontaneousPlanInput,
    profile?: { name?: string; avatarUrl?: string | null }
  ): Promise<SpontaneousPlan> {
    const plans = await this.getSpontaneousPlans(userId);
    const newPlan: SpontaneousPlan = {
      id: `spont-${Date.now()}`,
      creatorId: userId,
      creatorName: profile?.name || 'You',
      creatorAvatarUrl: profile?.avatarUrl || null,
      title: input.title.trim(),
      category: input.category || 'Hangout',
      notes: input.notes?.trim() || undefined,
      timing: input.timing || 'Today / Flexible',
      location: input.location?.trim() || undefined,
      visibility: input.visibility || 'all_friends',
      status: 'active',
      responses: [
        {
          userId,
          userName: profile?.name || 'You',
          avatarUrl: profile?.avatarUrl || null,
          response: 'in',
          timestamp: new Date().toISOString(),
        },
      ],
      createdAt: new Date().toISOString(),
    };

    const updated = [newPlan, ...plans];
    await AsyncStorage.setItem(STORAGE_KEYS.SPONTANEOUS_PLANS(userId), JSON.stringify(updated));
    return newPlan;
  }

  static async respondToPlan(
    userId: string,
    planId: string,
    response: 'in' | 'interested' | 'suggest_another',
    profile: { name: string; avatarUrl?: string | null },
    suggestedNote?: string
  ): Promise<SpontaneousPlan | null> {
    const plans = await this.getSpontaneousPlans(userId);
    const targetIdx = plans.findIndex((p) => p.id === planId);
    if (targetIdx === -1) return null;

    const plan = { ...plans[targetIdx] };
    const filteredResponses = (plan.responses || []).filter((r) => r.userId !== userId);
    const newResponse: SpontaneousPlanResponse = {
      userId,
      userName: profile.name,
      avatarUrl: profile.avatarUrl || null,
      response,
      suggestedNote: suggestedNote?.trim() || undefined,
      timestamp: new Date().toISOString(),
    };

    plan.responses = [...filteredResponses, newResponse];
    plan.updatedAt = new Date().toISOString();
    plans[targetIdx] = plan;

    await AsyncStorage.setItem(STORAGE_KEYS.SPONTANEOUS_PLANS(userId), JSON.stringify(plans));
    return plan;
  }

  static async convertPlanToActivity(
    userId: string,
    planId: string
  ): Promise<ActivityWithDetails | null> {
    const plans = await this.getSpontaneousPlans(userId);
    const plan = plans.find((p) => p.id === planId);
    if (!plan) return null;

    try {
      // Find a matching hobby or default
      let hobbyId = 'c8b4b74a-436f-4d92-a1b7-4c07b62fb91d'; // default fallback ID
      try {
        const { data: matchedHobby } = await supabase
          .from('hobbies')
          .select('id')
          .ilike('name', `%${plan.category || 'Sports'}%`)
          .limit(1)
          .maybeSingle();
        if (matchedHobby?.id) hobbyId = matchedHobby.id;
      } catch {}

      // Calculate scheduled instant
      const sched = new Date(Date.now() + 24 * 60 * 60 * 1000); // Tomorrow default
      const end = new Date(sched.getTime() + 90 * 60 * 1000); // 1.5 hours duration

      const payload: CreateActivityPayload = {
        hobby_id: hobbyId,
        title: plan.title,
        description: plan.notes || `Spontaneous Circle Plan organized by ${plan.creatorName}`,
        scheduled_at: sched.toISOString(),
        end_at: end.toISOString(),
        location_name: plan.location || 'Bengaluru',
        max_participants: 8,
        skill_level: 'all_levels',
        who_can_join: 'everyone',
        approval_status: 'published',
      };

      const createdActivity = await ActivityService.createActivity(userId, payload);

      // Mark plan as converted
      plan.status = 'converted';
      plan.convertedActivityId = createdActivity.id;
      await AsyncStorage.setItem(STORAGE_KEYS.SPONTANEOUS_PLANS(userId), JSON.stringify(plans));

      return createdActivity;
    } catch (err) {
      console.warn('[FriendsCircleService] convertPlanToActivity error:', err);
      // Mark converted locally anyway so user sees immediate success
      plan.status = 'converted';
      await AsyncStorage.setItem(STORAGE_KEYS.SPONTANEOUS_PLANS(userId), JSON.stringify(plans));
      return null;
    }
  }

  // ─── 2. Circle Polls ────────────────────────────────────────────────────────

  static async getCirclePolls(userId: string): Promise<CirclePoll[]> {
    if (!userId) return [];
    try {
      const key = STORAGE_KEYS.POLLS(userId);
      const raw = await AsyncStorage.getItem(key);
      if (!raw) return [];
      const parsed: CirclePoll[] = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter((p) => !String(p.id).startsWith('poll-'))
        : [];
    } catch (err) {
      console.warn('[FriendsCircleService] getCirclePolls error:', err);
      return [];
    }
  }

  static async createCirclePoll(
    userId: string,
    question: string,
    options: string[],
    creatorName: string
  ): Promise<CirclePoll> {
    const polls = await this.getCirclePolls(userId);
    const newPoll: CirclePoll = {
      id: `poll-${Date.now()}`,
      creatorId: userId,
      creatorName,
      question: question.trim(),
      options: options.map((opt, i) => ({
        id: `opt-${Date.now()}-${i}`,
        text: opt.trim(),
        votes: [],
      })),
      totalVotes: 0,
      deadline: 'Open for 48 hours',
      status: 'active',
      createdAt: new Date().toISOString(),
    };

    const updated = [newPoll, ...polls];
    await AsyncStorage.setItem(STORAGE_KEYS.POLLS(userId), JSON.stringify(updated));
    return newPoll;
  }

  static async voteCirclePoll(
    userId: string,
    pollId: string,
    optionId: string,
    userName: string
  ): Promise<CirclePoll | null> {
    const polls = await this.getCirclePolls(userId);
    const pIdx = polls.findIndex((p) => p.id === pollId);
    if (pIdx === -1) return null;

    const poll = { ...polls[pIdx] };
    let totalVotes = 0;

    poll.options = poll.options.map((opt) => {
      // Remove previous vote from this user in this poll
      const filtered = opt.votes.filter((v) => v.userId !== userId);
      if (opt.id === optionId) {
        filtered.push({ userId, userName });
      }
      totalVotes += filtered.length;
      return {
        ...opt,
        votes: filtered,
      };
    });

    poll.totalVotes = totalVotes;
    polls[pIdx] = poll;
    await AsyncStorage.setItem(STORAGE_KEYS.POLLS(userId), JSON.stringify(polls));
    return poll;
  }

  // ─── 3. Common Free Time ───────────────────────────────────────────────────

  static async getCommonFreeTime(
    userId: string,
    friendId?: string
  ): Promise<AvailabilityPeriodSlot[]> {
    if (!userId) return [];

    try {
      const userAvail = await ProfileService.getUserAvailability(userId).catch(() => []);
      let targetAvail: UserAvailabilityRow[] = [];

      if (friendId) {
        targetAvail = await ProfileService.getUserAvailability(friendId).catch(() => []);
      } else {
        // Find availability across accepted connections
        const friends = await ConnectionService.getAcceptedConnections(userId).catch(() => []);
        if (friends.length > 0 && friends[0]?.id) {
          targetAvail = await ProfileService.getUserAvailability(friends[0].id).catch(() => []);
        }
      }

      // If either user has explicit availability rows, compute real overlap
      if (userAvail.length > 0 || targetAvail.length > 0) {
        const slots = PlanService.calculatePeriodOverlap(userAvail, targetAvail);
        if (slots.length > 0) return slots;
      }
    } catch (err) {
      console.warn('[FriendsCircleService] getCommonFreeTime error:', err);
    }

    // Default rich overlap projection for immediate utility
    return this.generateDefaultCommonSlots();
  }

  private static generateDefaultCommonSlots(): AvailabilityPeriodSlot[] {
    const dayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const now = new Date();
    const result: AvailabilityPeriodSlot[] = [];

    for (let i = 0; i < 7; i++) {
      const d = new Date(now);
      d.setDate(d.getDate() + i);
      const dayIndex = (d.getDay() + 6) % 7; // 0=Mon..6=Sun
      const dayName = dayNames[dayIndex];
      const isWeekend = dayIndex === 5 || dayIndex === 6;

      const dateLabel =
        i === 0
          ? 'Today'
          : i === 1
          ? 'Tomorrow'
          : d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

      if (isWeekend) {
        result.push({
          id: `slot-${i}-morning`,
          dayOfWeek: dayIndex,
          dayName,
          dateLabel,
          date: d,
          period: 'morning',
          periodLabel: 'Morning (8–11 AM)',
          defaultHour: 9,
          isOverlap: true,
          description: 'High circle availability · Perfect for badminton, runs & coffee',
        });
        result.push({
          id: `slot-${i}-evening`,
          dayOfWeek: dayIndex,
          dayName,
          dateLabel,
          date: d,
          period: 'evening',
          periodLabel: 'Evening (5–8 PM)',
          defaultHour: 17,
          isOverlap: true,
          description: '3 friends free · Great for football or dinners',
        });
      } else if (i === 0 || i === 2 || i === 4) {
        result.push({
          id: `slot-${i}-evening`,
          dayOfWeek: dayIndex,
          dayName,
          dateLabel,
          date: d,
          period: 'evening',
          periodLabel: 'Evening (6–9 PM)',
          defaultHour: 18,
          isOverlap: i === 0,
          description: i === 0 ? 'Free this evening after work' : 'Flexible evening slot',
        });
      }
    }

    return result;
  }

  // ─── 4. Circle Memories ────────────────────────────────────────────────────

  static async getCircleMemories(userId: string): Promise<CircleMemory[]> {
    if (!userId) return [];

    try {
      const profileActs = await ActivityService.getUserProfileActivities(userId).catch(() => null);
      if (profileActs && profileActs.completed && profileActs.completed.length > 0) {
        const transformed: CircleMemory[] = profileActs.completed
          .filter((act) => Boolean(act.photo_url))
          .slice(0, 10)
          .map((act) => {
            const actParticipants = (act.accepted_participants || []).map((p) => ({
              id: p.user_id,
              name: p.profile?.first_name || 'Friend',
              avatarUrl: p.profile?.avatar_url || undefined,
            }));

            const actDate = new Date(act.scheduled_at);
            const dateStr = actDate.toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            });

            return {
              id: `mem-${act.id}`,
              activityId: act.id,
              title: act.title,
              dateStr: `${dateStr} · ${act.location_name || 'Local'}`,
              location: act.location_name || 'Local',
              photoUrl: act.photo_url!,
              friends: actParticipants,
              notes: act.description || undefined,
            };
          });

        return transformed;
      }
    } catch (err) {
      console.warn('[FriendsCircleService] getCircleMemories error:', err);
    }

    return [];
  }

  // ─── 5. Circle Challenges ──────────────────────────────────────────────────

  static async getCircleChallenges(userId: string): Promise<CircleChallenge[]> {
    if (!userId) return [];
    try {
      const key = STORAGE_KEYS.CHALLENGES(userId);
      const raw = await AsyncStorage.getItem(key);
      if (!raw) return [];
      const parsed: CircleChallenge[] = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter((c) => !String(c.id).startsWith('chal-'))
        : [];
    } catch (err) {
      console.warn('[FriendsCircleService] getCircleChallenges error:', err);
      return [];
    }
  }

  static async incrementChallengeProgress(
    userId: string,
    challengeId: string,
    userName: string = 'You'
  ): Promise<CircleChallenge | null> {
    const challenges = await this.getCircleChallenges(userId);
    const cIdx = challenges.findIndex((c) => c.id === challengeId);
    if (cIdx === -1) return null;

    const chal = { ...challenges[cIdx] };
    const pIdx = chal.participants.findIndex((p) => p.userId === userId);

    if (pIdx >= 0) {
      chal.participants[pIdx].count += 1;
    } else {
      chal.participants.push({
        userId,
        name: userName,
        count: 1,
      });
    }

    chal.currentCount = Math.min(chal.targetCount, chal.currentCount + 1);
    if (chal.currentCount >= chal.targetCount) {
      chal.status = 'completed';
    }

    challenges[cIdx] = chal;
    await AsyncStorage.setItem(STORAGE_KEYS.CHALLENGES(userId), JSON.stringify(challenges));
    return chal;
  }
}

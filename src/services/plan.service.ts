// Plan Service — Orchestrates "Plan Something" flow between connected users
// Handles shared hobby resolution, availability period overlap, invite dispatch,
// and activity creation without schema mutations.

import { supabase } from '../lib/supabase';
import { ConnectionService } from './connection.service';
import { ActivityService } from './activity.service';
import { ProfileService } from './profile.service';
import { RewardsService } from './rewards.service';
import { ChatService } from './chat.service';
import type {
  HobbyRow,
  UserHobbyRow,
  UserAvailabilityRow,
  ProfileRow,
  TimePeriod,
  ActivityWithDetails,
} from '../types/database';
import type { RewardPartner } from '../types/rewards';

export interface AvailabilityPeriodSlot {
  id: string;
  dayOfWeek: number; // 0 = Mon .. 6 = Sun
  dayName: string; // 'Monday', 'Saturday'
  dateLabel: string; // 'Today', 'Tomorrow', 'Sat, Oct 3'
  date: Date;
  period: TimePeriod; // 'morning' | 'afternoon' | 'evening'
  periodLabel: string; // 'Morning (7-11 AM)', 'Evening (5-9 PM)'
  defaultHour: number; // e.g. 18 for evening
  isOverlap: boolean; // Both users explicitly available
  description: string; // 'Everyone is available' | 'Flexible'
}

export interface PlanningContext {
  currentUser: ProfileRow;
  targetUser: ProfileRow;
  sharedHobbies: HobbyRow[];
  allHostHobbies: HobbyRow[];
  availabilitySlots: AvailabilityPeriodSlot[];
  turfVenues: RewardPartner[];
  eligibleConnections: ProfileRow[];
}

export interface PlanCreationResult {
  activity: ActivityWithDetails;
  /** Invitees whose server-side invitation could not be confirmed. */
  failedInviteeIds: string[];
}

export type ActivityInvitationStatus = 'pending' | 'accepted' | 'declined' | 'missing';

export interface CreatePlanParams {
  hostId: string;
  creationRequestId: string;
  targetUser: ProfileRow;
  additionalParticipants?: ProfileRow[];
  hobbyId: string;
  hobbyName: string;
  scheduledAt: Date;
  durationHours: number;
  locationName: string;
  venuePartnerId?: string | null;
  customNotes?: string;
  connectionId?: string | null;
}

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const PERIOD_LABELS: Record<TimePeriod, { label: string; defaultHour: number }> = {
  morning: { label: 'Morning (7–11 AM)', defaultHour: 8 },
  afternoon: { label: 'Afternoon (12–4 PM)', defaultHour: 15 },
  evening: { label: 'Evening (5–9 PM)', defaultHour: 18 },
};

export class PlanService {
  /**
   * Compute coarse period-level availability overlap for the upcoming 7 days
   */
  static calculatePeriodOverlap(
    hostAvail: UserAvailabilityRow[],
    targetAvail: UserAvailabilityRow[]
  ): AvailabilityPeriodSlot[] {
    const slots: AvailabilityPeriodSlot[] = [];
    const now = new Date();

    // Map target availability by day_of_week and time_period
    const targetSet = new Set(
      targetAvail.map((a) => `${a.day_of_week}_${a.time_period}`)
    );
    const hostSet = new Set(
      hostAvail.map((a) => `${a.day_of_week}_${a.time_period}`)
    );

    // Generate upcoming 7 days
    for (let i = 0; i < 7; i++) {
      const d = new Date(now);
      d.setDate(d.getDate() + i);

      // JavaScript getDay(): 0=Sun, 1=Mon .. 6=Sat
      // Supabase user_availability: 0=Mon .. 6=Sun
      const jsDay = d.getDay();
      const dbDay = jsDay === 0 ? 6 : jsDay - 1;

      const isToday = i === 0;
      const isTomorrow = i === 1;
      const dateLabel = isToday
        ? 'Today'
        : isTomorrow
        ? 'Tomorrow'
        : d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });

      const periods: TimePeriod[] = ['morning', 'afternoon', 'evening'];

      for (const period of periods) {
        // Skip past periods for today
        if (isToday) {
          const currentHour = now.getHours();
          if (period === 'morning' && currentHour >= 11) continue;
          if (period === 'afternoon' && currentHour >= 16) continue;
          if (period === 'evening' && currentHour >= 21) continue;
        }

        const isMutual =
          targetSet.has(`${dbDay}_${period}`) && hostSet.has(`${dbDay}_${period}`);
        const isHostAvail = hostSet.has(`${dbDay}_${period}`);

        if (isMutual || isHostAvail) {
          const slotDate = new Date(d);
          slotDate.setHours(PERIOD_LABELS[period].defaultHour, 0, 0, 0);

          slots.push({
            id: `${d.toISOString().slice(0, 10)}_${period}`,
            dayOfWeek: dbDay,
            dayName: DAY_NAMES[dbDay],
            dateLabel,
            date: slotDate,
            period,
            periodLabel: PERIOD_LABELS[period].label,
            defaultHour: PERIOD_LABELS[period].defaultHour,
            isOverlap: isMutual,
            description: isMutual ? 'Everyone is available' : 'You are available',
          });
        }
      }
    }

    // Sort mutual overlap slots to the top, then chronological
    return slots.sort((a, b) => {
      if (a.isOverlap && !b.isOverlap) return -1;
      if (!a.isOverlap && b.isOverlap) return 1;
      return a.date.getTime() - b.date.getTime();
    });
  }

  /**
   * Fetch complete planning context for two connected users
   */
  static async getPlanningContext(
    currentUserId: string,
    targetUserId: string
  ): Promise<PlanningContext> {
    const [
      currentUser,
      targetUser,
      hostHobbiesData,
      targetHobbiesData,
      hostAvailData,
      targetAvailData,
      turfVenues,
      acceptedConnections,
    ] = await Promise.all([
      ProfileService.getProfile(currentUserId),
      ProfileService.getPublicProfile(targetUserId),
      ProfileService.getUserHobbies(currentUserId),
      ProfileService.getUserHobbies(targetUserId),
      ProfileService.getUserAvailability(currentUserId),
      ProfileService.getUserAvailability(targetUserId),
      RewardsService.getPartners({ includeDemo: false }),
      ConnectionService.getAcceptedConnections(currentUserId),
    ]);

    if (!currentUser || !targetUser) {
      throw new Error('Could not load user profiles for planning.');
    }

    // 1. Resolve Shared Hobbies
    const targetHobbyIds = new Set(targetHobbiesData.map((th) => th.hobby_id));
    const sharedHobbies: HobbyRow[] = [];
    const allHostHobbies: HobbyRow[] = [];

    for (const uh of hostHobbiesData) {
      if (!uh.hobby) continue;
      allHostHobbies.push(uh.hobby);
      if (targetHobbyIds.has(uh.hobby_id)) {
        sharedHobbies.push(uh.hobby);
      }
    }

    // 2. Resolve Coarse Availability Slots
    const availabilitySlots = this.calculatePeriodOverlap(hostAvailData, targetAvailData);

    // 3. Filter other eligible connections for small-group expansion
    const eligibleConnections = acceptedConnections.filter(
      (c) => c.id !== currentUserId && c.id !== targetUserId
    );

    return {
      currentUser,
      targetUser,
      sharedHobbies,
      allHostHobbies,
      availabilitySlots,
      turfVenues: turfVenues || [],
      eligibleConnections,
    };
  }

  /**
   * Execute Plan Creation & Send Invitation
   * Respects:
   * - Participant is treated as invited (NOT accepted until they confirm)
   * - No upfront turf payment before acceptance
   * - Notification and direct chat invite dispatch
   */
  static async createPlan(params: CreatePlanParams): Promise<PlanCreationResult> {
    const {
      hostId,
      targetUser,
      additionalParticipants = [],
      hobbyId,
      hobbyName,
      scheduledAt,
      durationHours,
      locationName,
      venuePartnerId,
      customNotes,
      connectionId,
      creationRequestId,
    } = params;

    const endDate = new Date(scheduledAt.getTime() + durationHours * 60 * 60 * 1000);
    const totalParticipantCount = 2 + additionalParticipants.length;

    // 1. Create activity with who_can_join: 'invite_only'
    const activityTitle = `${hobbyName} with ${targetUser.first_name}${
      additionalParticipants.length > 0 ? ` +${additionalParticipants.length}` : ''
    }`;

    const activity = await ActivityService.createActivity(hostId, {
      hobby_id: hobbyId,
      title: activityTitle,
      description: customNotes || `Planned session between ${targetUser.first_name} and friends.`,
      scheduled_at: scheduledAt.toISOString(),
      end_at: endDate.toISOString(),
      location_name: locationName.trim(),
      max_participants: totalParticipantCount,
      skill_level: 'all_levels',
      who_can_join: 'invite_only',
      creation_request_id: creationRequestId,
    });

    // 2. Dispatch In-App Notification to Invited Target User & Additional Participants
    const allInvitees = [...new Map([targetUser, ...additionalParticipants].map((user) => [user.id, user])).values()];
    const failedInviteeIds: string[] = [];
    for (const invitee of allInvitees) {
      let inviteResult: {
        created: boolean;
        invitationId: string | null;
        invitationCreatedAt: string | null;
      };

      try {
        inviteResult = await this.createActivityInvitation(activity.id, invitee.id);
      } catch (notifErr) {
        console.warn('[PlanService] activity invitation warning:', notifErr);
        failedInviteeIds.push(invitee.id);
        continue;
      }

      // 3. Dispatch Plan Invitation Message to 1-to-1 Direct Chat if connection exists.
      // Use an idempotent clientMessageId tied to the invitation issuance so retrying
      // an uncertain attempt resolves cleanly without duplicating messages or dropping them.
      try {
        let activeConnectionId = invitee.id === targetUser.id ? connectionId : null;
        if (!activeConnectionId) {
          const conn = await ConnectionService.getConnectionBetween(hostId, invitee.id);
          activeConnectionId = conn?.id || null;
        }

        if (activeConnectionId) {
          const dateStr = scheduledAt.toLocaleDateString([], {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
          });
          const timeStr = scheduledAt.toLocaleTimeString([], {
            hour: 'numeric',
            minute: '2-digit',
          });
          const locText = locationName.toLowerCase() !== 'decide later' ? ` at ${locationName.trim()}` : '';

          const clientMessageId =
            inviteResult.invitationId && inviteResult.invitationCreatedAt
              ? `plan-invite:${inviteResult.invitationId}:${inviteResult.invitationCreatedAt}`
              : undefined;

          await ChatService.sendMessage(
            activeConnectionId,
            hostId,
            invitee.id,
            `🏸 I planned a ${hobbyName} session for us: ${dateStr} at ${timeStr}${locText}.\nTap to view and accept!`,
            undefined,
            clientMessageId
          );
        }
      } catch (chatErr) {
        console.warn('[PlanService] chat invite message warning:', chatErr);
      }
    }

    // Activity creation succeeded. Return partial invitation failures instead
    // of throwing and encouraging the caller to create a duplicate activity.
    return { activity, failedInviteeIds };
  }

  /** Retry only confirmations of existing pending invitations; cannot create or reopen rows. */
  static async retryActivityInvitations(
    activityId: string,
    inviteeIds: string[]
  ): Promise<string[]> {
    const stillFailed: string[] = [];
    for (const inviteeId of [...new Set(inviteeIds)]) {
      try {
        const { error } = await supabase.rpc('retry_activity_invitation', {
          p_activity_id: activityId,
          p_invitee_user_id: inviteeId,
        });
        if (error) throw new Error(error.message);
      } catch (error) {
        console.warn('[PlanService] retry invitation warning:', error);
        stillFailed.push(inviteeId);
      }
    }
    return stillFailed;
  }

  static async getActivityInvitationStatus(
    activityId: string
  ): Promise<ActivityInvitationStatus> {
    const { data, error } = await supabase.rpc('get_my_activity_invitation_status', {
      p_activity_id: activityId,
    });
    if (error) throw new Error(error.message);
    if (data === 'pending' || data === 'accepted' || data === 'declined' || data === 'missing') {
      return data;
    }
    throw new Error('The invitation status could not be verified.');
  }

  /**
   * Invite an eligible connection to an existing plan/activity session
   * Both creator and joined participants can use this.
   */
  static async inviteToPlan(params: {
    activityId: string;
    activityTitle: string;
    hobbyName: string;
    scheduledAt: Date | string;
    locationName: string;
    inviterId: string;
    inviterName: string;
    invitee: ProfileRow;
  }): Promise<void> {
    const {
      activityId,
      activityTitle,
      hobbyName,
      scheduledAt,
      locationName,
      inviterId,
      inviterName,
      invitee,
    } = params;

    const scheduledDate = typeof scheduledAt === 'string' ? new Date(scheduledAt) : scheduledAt;
    const dateStr = scheduledDate.toLocaleDateString([], {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
    const timeStr = scheduledDate.toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
    });
    const locText = locationName && locationName.toLowerCase() !== 'decide later'
      ? ` at ${locationName}`
      : '';

    // The server validates inviter authority and creates the pending invitation
    // and recipient notification atomically.
    const inviteResult = await this.createActivityInvitation(activityId, invitee.id);

    // 2. Dispatch 1-to-1 direct chat invite with idempotent message key
    try {
      const conn = await ConnectionService.getConnectionBetween(inviterId, invitee.id);
      if (conn?.id) {
        const clientMessageId =
          inviteResult.invitationId && inviteResult.invitationCreatedAt
            ? `plan-invite:${inviteResult.invitationId}:${inviteResult.invitationCreatedAt}`
            : undefined;

        await ChatService.sendMessage(
          conn.id,
          inviterId,
          invitee.id,
          `🏸 I invited you to a ${hobbyName} session: "${activityTitle}" on ${dateStr} at ${timeStr}${locText}.\nTap to view and accept!`,
          undefined,
          clientMessageId
        );
      }
    } catch (chatErr) {
      console.warn('[PlanService] inviteToPlan chat warning:', chatErr);
    }
  }

  /**
   * Extract attached booking metadata from activity description
   */
  static extractBookingMetadata(description?: string | null): {
    bookingId: string;
    bookingReference: string;
    venueName: string;
    courtName: string;
    slotDate: string;
    startTime: string;
    endTime: string;
    finalAmount: number;
  } | null {
    if (!description) return null;
    const match = description.match(/\[HC_BOOKING:(\{.*?\})\]/);
    if (!match || !match[1]) return null;
    try {
      return JSON.parse(match[1]);
    } catch {
      return null;
    }
  }

  /**
   * Attach a confirmed turf booking to an activity/plan.
   * Updates venue/location, slot time, and stores booking metadata permanently.
   */
  static async attachBookingToPlan(
    activityId: string,
    booking: {
      id?: string;
      booking_id?: string;
      booking_reference: string;
      venue_name: string;
      court_name: string;
      slot_date: string;
      start_time: string;
      end_time: string;
      final_amount: number;
    }
  ): Promise<boolean> {
    try {
      const bookingMeta = {
        bookingId: booking.id || booking.booking_id || '',
        bookingReference: booking.booking_reference,
        venueName: booking.venue_name,
        courtName: booking.court_name,
        slotDate: booking.slot_date,
        startTime: booking.start_time,
        endTime: booking.end_time,
        finalAmount: booking.final_amount,
      };

      const { data: act } = await supabase
        .from('activities')
        .select('description, scheduled_at, end_at, title')
        .eq('id', activityId)
        .maybeSingle();

      if (!act) return false;

      // Remove any existing booking tag and append latest
      const cleanDesc = (act.description || '').replace(/\s*\[HC_BOOKING:\{.*?\}\]\s*/g, '').trim();
      const newDesc = `${cleanDesc}\n\n[HC_BOOKING:${JSON.stringify(bookingMeta)}]`.trim();

      const slotStartIso = `${booking.slot_date}T${booking.start_time}`;
      const slotEndIso = `${booking.slot_date}T${booking.end_time}`;

      const { error } = await supabase
        .from('activities')
        .update({
          location_name: `${booking.venue_name} (${booking.court_name})`,
          scheduled_at: slotStartIso,
          end_at: slotEndIso,
          description: newDesc,
          updated_at: new Date().toISOString(),
        })
        .eq('id', activityId);

      if (error) {
        console.warn('[PlanService] attachBookingToPlan update warning:', error.message);
        return false;
      }

      return true;
    } catch (err: any) {
      console.warn('[PlanService] attachBookingToPlan error:', err?.message);
      return false;
    }
  }

  /**
   * Participant accepts a plan invitation:
   * Sets status = 'accepted' in activity_participants, and notifies the host.
   */
  static async acceptPlanInvitation(
    activityId: string
  ): Promise<void> {
    const { error } = await supabase.rpc('accept_activity_invitation', {
      p_activity_id: activityId,
    });

    if (error) {
      console.warn('[PlanService] acceptPlanInvitation error:', error.message);
      throw new Error(error.message);
    }
  }

  /**
   * Participant declines a plan invitation:
   * Sets status = 'declined' in activity_participants.
   */
  static async declinePlanInvitation(activityId: string): Promise<void> {
    const { error } = await supabase.rpc('decline_activity_invitation', {
      p_activity_id: activityId,
    });

    if (error) {
      console.warn('[PlanService] declinePlanInvitation error:', error.message);
      throw new Error(error.message);
    }
  }

  private static async createActivityInvitation(
    activityId: string,
    inviteeUserId: string
  ): Promise<{
    created: boolean;
    invitationId: string | null;
    invitationCreatedAt: string | null;
  }> {
    const { data, error } = await supabase.rpc('create_activity_invitation', {
      p_activity_id: activityId,
      p_invitee_user_id: inviteeUserId,
    });
    if (error) {
      throw new Error(error.message);
    }
    return {
      created: Boolean(data?.created),
      invitationId: (data?.invitation_id as string) || null,
      invitationCreatedAt: (data?.invitation_created_at as string) || null,
    };
  }
}


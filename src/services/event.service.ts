// src/services/event.service.ts
// FORAY — General Event & QR Ticketing Service
// Handles General Events (Hackathons, Fests, Conferences, Workshops, Exhibitions, Parties, Seminars)
// Custom registration forms, dual-storage (Supabase + local cache), QR ticket issuance & check-in validation

import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../lib/supabase';
import { SyncService } from './sync.service';
import { HobbyMappingService } from './hobby-mapping.service';
import { ProfessionalService } from './professional.service';
import { ProfileService } from './profile.service';
import {
  serializeActivityInstructions,
  parseActivityInstructions,
} from '../utils/activityInstructions';

export type EventCategory =
  | 'hackathon'
  | 'college_fest'
  | 'conference'
  | 'workshop'
  | 'exhibition'
  | 'competition'
  | 'seminar'
  | 'party'
  | 'gathering'
  | 'other';

export type EventVisibility = 'public' | 'private' | 'invite_only';
export type EventLocationType = 'venue' | 'search' | 'custom' | 'map' | 'online' | 'tbd';

export interface EventRegistrationQuestion {
  id: string;
  label: string;
  helperText?: string;
  fieldType:
    | 'short_text'
    | 'long_text'
    | 'email'
    | 'phone'
    | 'number'
    | 'single_choice'
    | 'multiple_choice'
    | 'yes_no'
    | 'dropdown'
    | 'date';
  isRequired: boolean;
  options?: string[];
  sortOrder: number;
}

export interface ForayEvent {
  id: string;
  creatorId: string;
  title: string;
  description: string;
  category: EventCategory;
  coverUrl?: string | null;
  organizerName: string;
  contactEmail?: string;
  contactPhone?: string;
  websiteUrl?: string;
  tags: string[];

  // Schedule
  startDate?: string | null;
  endDate?: string | null;
  isUndecidedSchedule: boolean;
  timezone: string;
  registrationDeadline?: string | null;

  // Location
  locationType: EventLocationType;
  locationName?: string;
  locationAddress?: string;
  latitude?: number | null;
  longitude?: number | null;
  onlineMeetingUrl?: string;
  onlineInstructions?: string;
  isLocationHidden: boolean; // Reveal location later to registered attendees

  // Registration & Capacity
  visibility: EventVisibility;
  requiresApproval: boolean;
  capacityLimit?: number | null; // null = No Limit
  isPaid: boolean;
  ticketPriceInr?: number;
  rules?: string;

  status: 'published' | 'draft' | 'cancelled' | 'completed';
  registrationCount: number;
  checkedInCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface EventRegistration {
  id: string;
  eventId: string;
  userId: string;
  userName: string;
  userAvatar?: string | null;
  status: 'pending_approval' | 'confirmed' | 'rejected' | 'cancelled' | 'waitlisted';
  answers: Record<string, any>;
  ticketId?: string;
  ticketCode?: string;
  createdAt: string;
}

export interface EventDigitalTicket {
  id: string;
  ticketCode: string; // e.g. FORAY-EVT-7K2X-9P4M
  eventId: string;
  eventTitle: string;
  eventCategory: string;
  eventStartDate?: string | null;
  eventLocationName?: string;
  eventCoverUrl?: string | null;
  registrationId: string;
  userId: string;
  userName: string;
  userAvatar?: string | null;
  qrPayload: string;
  status: 'valid' | 'checked_in' | 'cancelled' | 'revoked';
  checkedInAt?: string | null;
  checkedInBy?: string | null;
  createdAt: string;
}

const STORAGE_EVENTS_KEY = '@foray:general_events:v1';
const STORAGE_TICKETS_KEY = '@foray:event_tickets:v1';
const STORAGE_REGISTRATIONS_KEY = '@foray:event_registrations:v1';
const STORAGE_QUESTIONS_KEY = '@foray:event_questions:v1';

export class EventService {
  /**
   * Helper to generate unique crypto-style ticket codes (e.g. FORAY-EVT-9A2F-8C1B)
   */
  static generateTicketCode(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const rand = (len: number) =>
      Array.from({ length: len }, () => chars.charAt(Math.floor(Math.random() * chars.length))).join('');
    return `FORAY-EVT-${rand(4)}-${rand(4)}`;
  }

  /**
   * Resolve an appropriate canonical hobby ID for an event category.
   * Ensures activities.hobby_id foreign key constraint is satisfied.
   */
  static getHobbyIdForEventCategory(category: EventCategory): string {
    switch (category) {
      case 'hackathon':
      case 'competition':
        return HobbyMappingService.toDatabaseUuid('Gaming') || '3fe14020-e62a-4026-85f9-f46d2a3bc4fd';
      case 'party':
      case 'gathering':
      case 'college_fest':
        return HobbyMappingService.toDatabaseUuid('Music') || '8c2d970f-7e8e-4e37-b6a8-de7c60a748e8';
      case 'workshop':
      case 'seminar':
      case 'conference':
      case 'exhibition':
      default:
        return HobbyMappingService.toDatabaseUuid('Board Games') || '4c4f047c-24f1-4d2f-a2bf-2140dd96fbf9';
    }
  }

  /**
   * Convert an activity row from Supabase into a typed ForayEvent
   */
  static activityToForayEvent(act: any): ForayEvent {
    const { meetingDirections, rulesAndGuidelines } = parseActivityInstructions(act.instructions);
    const acceptedParticipants = (act.participants ?? []).filter(
      (p: any) => p.status === 'accepted' || p.status === 'joined'
    );
    const hostName = act.creator?.first_name || 'Organizer';

    return {
      id: act.id,
      creatorId: act.creator_id,
      title: act.title,
      description: act.description || '',
      category: (act.event_type as EventCategory) || 'other',
      coverUrl: act.photo_url || null,
      organizerName: hostName,
      tags: [act.event_type || 'Event'],
      startDate: act.scheduled_at,
      endDate: act.end_at,
      isUndecidedSchedule: false,
      timezone: 'Asia/Kolkata',
      registrationDeadline: act.registration_closes_at,
      locationType: 'custom',
      locationName: act.location_name,
      locationAddress: undefined,
      latitude: act.latitude,
      longitude: act.longitude,
      onlineInstructions: meetingDirections || undefined,
      isLocationHidden: false,
      visibility: act.who_can_join === 'invite_only' ? 'private' : 'public',
      requiresApproval: act.registration_mode === 'application',
      capacityLimit: act.max_participants,
      isPaid: false,
      ticketPriceInr: 0,
      rules: rulesAndGuidelines || undefined,
      status: act.status === 'cancelled' ? 'cancelled' : 'published',
      registrationCount: Math.max(1, acceptedParticipants.length),
      checkedInCount: 0,
      createdAt: act.created_at,
      updatedAt: act.updated_at || act.created_at,
    };
  }

  /**
   * Create a new General Event backed by the production activities table
   */
  static async createEvent(
    userId: string,
    payload: Omit<ForayEvent, 'id' | 'creatorId' | 'registrationCount' | 'checkedInCount' | 'createdAt' | 'updatedAt'> & {
      creationRequestId?: string | null;
    },
    questions?: EventRegistrationQuestion[]
  ): Promise<ForayEvent> {
    const resolvedHobbyId =
      this.getHobbyIdForEventCategory(payload.category) ||
      HobbyMappingService.toDatabaseUuid('Board Games') ||
      '4c4f047c-24f1-4d2f-a2bf-2140dd96fbf9';

    const serializedInstructions = serializeActivityInstructions({
      rules: payload.rules,
      meetingDirections: payload.onlineInstructions,
      onlinePlatform: payload.locationType === 'online' ? (payload.onlineMeetingUrl ? 'Online' : undefined) : undefined,
      onlineMeetingUrl: payload.onlineMeetingUrl,
      isTbd: payload.locationType === 'tbd',
    });

    const locationName = payload.locationName?.trim() || 'Event Location';
    const resolvedLocation =
      payload.locationAddress && payload.locationAddress !== locationName
        ? `${locationName}, ${payload.locationAddress.trim()}`
        : locationName;

    // 1. Persist directly into production public.activities
    const insertPayload: any = {
      creator_id: userId,
      hobby_id: resolvedHobbyId,
      title: payload.title.trim(),
      description: payload.description?.trim() || null,
      scheduled_at: payload.startDate || new Date().toISOString(),
      end_at: payload.endDate || new Date(Date.now() + 4 * 3600000).toISOString(),
      location_name: resolvedLocation,
      latitude: payload.latitude ?? null,
      longitude: payload.longitude ?? null,
      max_participants: payload.capacityLimit || null,
      skill_level: 'all_levels',
      who_can_join: payload.requiresApproval ? 'invite_only' : 'everyone',
      status: 'open',
      approval_status: 'published',
      event_type: payload.category,
      registration_mode: payload.requiresApproval ? 'application' : 'instant',
      instructions: serializedInstructions || null,
      photo_url: payload.coverUrl || null,
      ...(payload.creationRequestId ? { creation_request_id: payload.creationRequestId } : {}),
    };

    if (payload.registrationDeadline) {
      insertPayload.registration_closes_at = payload.registrationDeadline;
    }

    let { data: newActivity, error: actError } = await supabase
      .from('activities')
      .insert(insertPayload)
      .select(`
        *,
        hobby:hobbies(*)
      `)
      .single();

    // Recover an existing activity if a retry with the same creationRequestId occurs
    if (actError?.code === '23505' && payload.creationRequestId) {
      const recovered = await supabase
        .from('activities')
        .select(`
          *,
          hobby:hobbies(*)
        `)
        .eq('creator_id', userId)
        .eq('creation_request_id', payload.creationRequestId)
        .maybeSingle();

      if (recovered.data) {
        newActivity = recovered.data as any;
        actError = null;
      }
    }

    if (actError || !newActivity) {
      console.error('[EventService] Failed to publish event to production activities:', actError);
      throw new Error(actError?.message || 'Could not publish event. Please verify details and retry.');
    }

    const creatorMap = await ProfileService.getPublicProfilesMap([userId]);
    (newActivity as any).creator = creatorMap[userId] || null;

    // 2. Creator automatically joins as first accepted participant
    await supabase
      .from('activity_participants')
      .insert({
        activity_id: newActivity.id,
        user_id: userId,
        status: 'accepted',
      });

    // Explicitly verify that the host's participation row exists and has status 'accepted' or 'joined'
    const { data: creatorParticipant, error: participantLookupError } = await supabase
      .from('activity_participants')
      .select('id, activity_id, user_id, status, created_at')
      .eq('activity_id', newActivity.id)
      .eq('user_id', userId)
      .maybeSingle();

    if (participantLookupError || !creatorParticipant) {
      console.warn(
        '[EventService] creator participation could not be verified:',
        participantLookupError?.message || 'Participant row not found.'
      );
      throw new Error(
        'The event was created, but your host registration could not be confirmed. Please tap Publish Event again to complete registration.'
      );
    }

    if (creatorParticipant.status !== 'accepted' && creatorParticipant.status !== 'joined') {
      throw new Error(
        'The event exists, but your host status is not confirmed. Please tap Publish Event again to retry host setup.'
      );
    }

    // 3. Save questions if provided and application mode selected
    if (questions && questions.length > 0 && payload.requiresApproval) {
      try {
        await ProfessionalService.saveApplicationForm(
          newActivity.id,
          questions.map((q, idx) => ({
            label: q.label.trim() || `Question ${idx + 1}`,
            helper_text: q.helperText || null,
            field_type:
              q.fieldType === 'short_text' ||
              q.fieldType === 'long_text' ||
              q.fieldType === 'single_choice' ||
              q.fieldType === 'multiple_choice' ||
              q.fieldType === 'yes_no'
                ? q.fieldType
                : 'short_text',
            is_required: Boolean(q.isRequired),
            options: q.options || [],
            sort_order: idx + 1,
            validation_rules: {},
          }))
        );
      } catch (formErr: any) {
        console.error('[EventService] save application questions error:', formErr);
        throw new Error(
          'The event was created, but its application questions could not be saved. Please tap Publish Event again to retry saving the application form.'
        );
      }
    }

    // 4. Emit synchronization event so all activity/event screens refresh immediately
    SyncService.emitActivitiesChanged({ action: 'create', activityId: newActivity.id });

    // 5. Construct return object and update local cache
    const forayEvent: ForayEvent = {
      id: newActivity.id,
      creatorId: userId,
      title: newActivity.title,
      description: newActivity.description || '',
      category: (newActivity.event_type as EventCategory) || payload.category,
      coverUrl: newActivity.photo_url || null,
      organizerName: payload.organizerName || 'Organizer',
      contactEmail: payload.contactEmail,
      contactPhone: payload.contactPhone,
      websiteUrl: payload.websiteUrl,
      tags: payload.tags || [payload.category, 'Event'],
      startDate: newActivity.scheduled_at,
      endDate: newActivity.end_at,
      isUndecidedSchedule: false,
      timezone: 'Asia/Kolkata',
      registrationDeadline: newActivity.registration_closes_at,
      locationType: payload.locationType,
      locationName: newActivity.location_name,
      locationAddress: payload.locationAddress,
      latitude: newActivity.latitude,
      longitude: newActivity.longitude,
      onlineMeetingUrl: payload.onlineMeetingUrl,
      onlineInstructions: payload.onlineInstructions,
      isLocationHidden: false,
      visibility: 'public',
      requiresApproval: newActivity.registration_mode === 'application',
      capacityLimit: newActivity.max_participants,
      isPaid: false,
      ticketPriceInr: 0,
      rules: payload.rules,
      status: 'published',
      registrationCount: 1,
      checkedInCount: 0,
      createdAt: newActivity.created_at,
      updatedAt: newActivity.updated_at || newActivity.created_at,
    };

    try {
      const localEvents = await this.getLocalEvents();
      localEvents.unshift(forayEvent);
      await AsyncStorage.setItem(STORAGE_EVENTS_KEY, JSON.stringify(localEvents));
    } catch {
      // Local cache non-critical
    }

    return forayEvent;
  }

  /**
   * Save registration questions for an event
   */
  static async saveRegistrationQuestions(
    eventId: string,
    questions: EventRegistrationQuestion[]
  ): Promise<void> {
    try {
      const allQuestions = await this.getAllStoredQuestions();
      allQuestions[eventId] = questions;
      await AsyncStorage.setItem(STORAGE_QUESTIONS_KEY, JSON.stringify(allQuestions));

      // Try Supabase if table exists
      try {
        await supabase.from('event_custom_form_questions').delete().eq('event_id', eventId);
        await supabase.from('event_custom_form_questions').insert(
          questions.map((q, idx) => ({
            id: q.id,
            event_id: eventId,
            label: q.label,
            helper_text: q.helperText || null,
            field_type: q.fieldType,
            is_required: q.isRequired,
            options: q.options || [],
            sort_order: idx,
          }))
        );
      } catch {
        // Table pending migration
      }
    } catch (err) {
      console.warn('[EventService] saveRegistrationQuestions error:', err);
    }
  }

  /**
   * Get registration questions for an event
   */
  static async getRegistrationQuestions(eventId: string): Promise<EventRegistrationQuestion[]> {
    try {
      const allQuestions = await this.getAllStoredQuestions();
      return allQuestions[eventId] || [];
    } catch {
      return [];
    }
  }

  /**
   * Register a user for an event & issue ticket if confirmed
   */
  static async registerForEvent(
    eventId: string,
    user: { id: string; name: string; avatarUrl?: string | null },
    answers: Record<string, any> = {}
  ): Promise<{ registration: EventRegistration; ticket?: EventDigitalTicket }> {
    const event = await this.getEventById(eventId);
    if (!event) throw new Error('Event not found');

    const regId = `reg_${Date.now()}_${Math.random().toString(36).substring(4)}`;
    const status: EventRegistration['status'] = event.requiresApproval ? 'pending_approval' : 'confirmed';

    let ticket: EventDigitalTicket | undefined = undefined;

    if (status === 'confirmed') {
      const ticketCode = this.generateTicketCode();
      const qrPayload = JSON.stringify({
        code: ticketCode,
        eventId: event.id,
        userId: user.id,
        iat: Date.now(),
      });

      ticket = {
        id: `tkt_${Date.now()}_${Math.random().toString(36).substring(4)}`,
        ticketCode,
        eventId: event.id,
        eventTitle: event.title,
        eventCategory: event.category,
        eventStartDate: event.startDate,
        eventLocationName: event.isLocationHidden ? 'Revealed in Ticket' : event.locationName,
        eventCoverUrl: event.coverUrl,
        registrationId: regId,
        userId: user.id,
        userName: user.name,
        userAvatar: user.avatarUrl,
        qrPayload,
        status: 'valid',
        createdAt: new Date().toISOString(),
      };

      const tickets = await this.getLocalTickets();
      tickets.unshift(ticket);
      await AsyncStorage.setItem(STORAGE_TICKETS_KEY, JSON.stringify(tickets));
    }

    const registration: EventRegistration = {
      id: regId,
      eventId: event.id,
      userId: user.id,
      userName: user.name,
      userAvatar: user.avatarUrl,
      status,
      answers,
      ticketId: ticket?.id,
      ticketCode: ticket?.ticketCode,
      createdAt: new Date().toISOString(),
    };

    const registrations = await this.getLocalRegistrations();
    registrations.unshift(registration);
    await AsyncStorage.setItem(STORAGE_REGISTRATIONS_KEY, JSON.stringify(registrations));

    // Update event registration count
    await this.incrementEventRegistrations(eventId);

    return { registration, ticket };
  }

  /**
   * Check in a ticket via QR code or ticket code
   * Enforces duplicate scan prevention and validation!
   */
  static async checkInTicket(
    ticketCodeOrQrPayload: string,
    eventId: string,
    scannerId: string
  ): Promise<{ success: boolean; error?: string; ticket?: EventDigitalTicket; status?: string }> {
    try {
      let codeToFind = ticketCodeOrQrPayload.trim();

      // Check if QR payload was passed as JSON
      if (codeToFind.startsWith('{')) {
        try {
          const parsed = JSON.parse(codeToFind);
          if (parsed.code) codeToFind = parsed.code;
        } catch {
          // ignore
        }
      }

      const tickets = await this.getLocalTickets();
      const ticket = tickets.find(
        (t) => t.ticketCode.toUpperCase() === codeToFind.toUpperCase() && t.eventId === eventId
      );

      if (!ticket) {
        return {
          success: false,
          error: 'Invalid ticket or ticket belongs to a different event.',
          status: 'not_found',
        };
      }

      if (ticket.status === 'checked_in') {
        return {
          success: false,
          error: `Ticket already checked in at ${new Date(ticket.checkedInAt || '').toLocaleTimeString()}.`,
          status: 'already_checked_in',
          ticket,
        };
      }

      if (ticket.status === 'cancelled' || ticket.status === 'revoked') {
        return {
          success: false,
          error: `This ticket has been ${ticket.status}. Entry denied.`,
          status: ticket.status,
          ticket,
        };
      }

      // Check-in confirmed!
      ticket.status = 'checked_in';
      ticket.checkedInAt = new Date().toISOString();
      ticket.checkedInBy = scannerId;

      await AsyncStorage.setItem(STORAGE_TICKETS_KEY, JSON.stringify(tickets));

      // Update event checked-in count
      await this.incrementEventCheckIns(eventId);

      return {
        success: true,
        ticket,
        status: 'checked_in',
      };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Check-in validation failed.' };
    }
  }

  /**
   * Get all tickets for a user
   */
  static async getUserTickets(userId: string): Promise<EventDigitalTicket[]> {
    const tickets = await this.getLocalTickets();
    return tickets.filter((t) => t.userId === userId);
  }

  /**
   * Get all registrations for an event (Organizer view)
   * Merges remote activity_participants with locally cached form submissions
   */
  static async getEventRegistrations(eventId: string): Promise<EventRegistration[]> {
    try {
      const { data, error } = await supabase
        .from('activity_participants')
        .select('id, activity_id, user_id, status, created_at')
        .eq('activity_id', eventId);

      const localRegs = await this.getLocalRegistrations();
      const localForEvent = localRegs.filter((r) => r.eventId === eventId);

      if (error || !data || data.length === 0) {
        return localForEvent;
      }

      const profileMap = await ProfileService.getPublicProfilesMap(
        data.map((p: any) => p.user_id)
      );
      data.forEach((p: any) => {
        p.profile = profileMap[p.user_id] || null;
      });

      const remoteRegs: EventRegistration[] = data.map((p: any) => {
        const localMatch = localForEvent.find((l) => l.userId === p.user_id);
        const pStatus: EventRegistration['status'] =
          p.status === 'accepted' || p.status === 'joined'
            ? 'confirmed'
            : p.status === 'requested' || p.status === 'pending_approval'
            ? 'pending_approval'
            : p.status === 'rejected'
            ? 'rejected'
            : 'confirmed';

        return {
          id: p.id,
          eventId: p.activity_id,
          userId: p.user_id,
          userName: p.profile?.first_name || localMatch?.userName || 'Member',
          userAvatar: p.profile?.avatar_url || localMatch?.userAvatar || null,
          status: pStatus,
          answers: localMatch?.answers || {},
          ticketId: localMatch?.ticketId,
          ticketCode:
            localMatch?.ticketCode ||
            `FORAY-EVT-${p.activity_id.slice(0, 4).toUpperCase()}-${p.user_id.slice(0, 4).toUpperCase()}`,
          createdAt: p.created_at,
        };
      });

      return remoteRegs;
    } catch {
      const regs = await this.getLocalRegistrations();
      return regs.filter((r) => r.eventId === eventId);
    }
  }

  /**
   * Review application (Approve or Reject)
   */
  static async reviewRegistration(
    registrationId: string,
    newStatus: 'confirmed' | 'rejected'
  ): Promise<EventRegistration | null> {
    try {
      const partStatus = newStatus === 'confirmed' ? 'accepted' : 'rejected';
      await supabase
        .from('activity_participants')
        .update({ status: partStatus })
        .eq('id', registrationId);
    } catch (err) {
      console.warn('[EventService] remote reviewRegistration error:', err);
    }

    const regs = await this.getLocalRegistrations();
    const reg = regs.find((r) => r.id === registrationId);
    if (!reg) return null;

    reg.status = newStatus;

    if (newStatus === 'confirmed' && !reg.ticketId) {
      // Issue ticket
      const event = await this.getEventById(reg.eventId);
      const ticketCode = this.generateTicketCode();
      const qrPayload = JSON.stringify({
        code: ticketCode,
        eventId: reg.eventId,
        userId: reg.userId,
        iat: Date.now(),
      });

      const newTicket: EventDigitalTicket = {
        id: `tkt_${Date.now()}_${Math.random().toString(36).substring(4)}`,
        ticketCode,
        eventId: reg.eventId,
        eventTitle: event?.title || 'FORAY Event',
        eventCategory: event?.category || 'other',
        eventStartDate: event?.startDate,
        eventLocationName: event?.locationName,
        eventCoverUrl: event?.coverUrl,
        registrationId: reg.id,
        userId: reg.userId,
        userName: reg.userName,
        userAvatar: reg.userAvatar,
        qrPayload,
        status: 'valid',
        createdAt: new Date().toISOString(),
      };

      reg.ticketId = newTicket.id;
      reg.ticketCode = newTicket.ticketCode;

      const tickets = await this.getLocalTickets();
      tickets.unshift(newTicket);
      await AsyncStorage.setItem(STORAGE_TICKETS_KEY, JSON.stringify(tickets));
    }

    await AsyncStorage.setItem(STORAGE_REGISTRATIONS_KEY, JSON.stringify(regs));
    return reg;
  }

  /**
   * Get event by ID (reads from Supabase activities first, with local fallback)
   */
  static async getEventById(eventId: string): Promise<ForayEvent | null> {
    try {
      const { data, error } = await supabase
        .from('activities')
        .select(`
          *,
          hobby:hobbies(*),
          participants:activity_participants(*)
        `)
        .eq('id', eventId)
        .maybeSingle();

      if (!error && data) {
        const profileMap = await ProfileService.getPublicProfilesMap([
          data.creator_id,
          ...((data as any).participants || []).map((p: any) => p.user_id),
        ]);
        (data as any).creator = profileMap[data.creator_id] || null;
        (data as any).participants = ((data as any).participants || []).map((p: any) => ({
          ...p,
          profile: profileMap[p.user_id] || null,
        }));
        return this.activityToForayEvent(data);
      }

      const events = await this.getLocalEvents();
      return events.find((e) => e.id === eventId) || null;
    } catch {
      const events = await this.getLocalEvents();
      return events.find((e) => e.id === eventId) || null;
    }
  }

  /**
   * Get all events (reads from Supabase activities where event_type is present)
   */
  static async getEvents(): Promise<ForayEvent[]> {
    try {
      const { data, error } = await supabase
        .from('activities')
        .select(`
          *,
          hobby:hobbies(*),
          participants:activity_participants(*)
        `)
        .not('event_type', 'is', null)
        .order('scheduled_at', { ascending: true });

      if (!error && data && data.length > 0) {
        const profileMap = await ProfileService.getPublicProfilesMap([
          ...data.map((row: any) => row.creator_id),
          ...data.flatMap((row: any) => (row.participants || []).map((p: any) => p.user_id)),
        ]);
        return data.map((row: any) => {
          row.creator = profileMap[row.creator_id] || null;
          row.participants = (row.participants || []).map((p: any) => ({
            ...p,
            profile: profileMap[p.user_id] || null,
          }));
          return this.activityToForayEvent(row);
        });
      }

      return this.getLocalEvents();
    } catch {
      return this.getLocalEvents();
    }
  }

  // Private storage helpers
  private static async getLocalEvents(): Promise<ForayEvent[]> {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_EVENTS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  private static async getLocalTickets(): Promise<EventDigitalTicket[]> {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_TICKETS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  private static async getLocalRegistrations(): Promise<EventRegistration[]> {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_REGISTRATIONS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  private static async getAllStoredQuestions(): Promise<Record<string, EventRegistrationQuestion[]>> {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_QUESTIONS_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  private static async incrementEventRegistrations(eventId: string) {
    const events = await this.getLocalEvents();
    const ev = events.find((e) => e.id === eventId);
    if (ev) {
      ev.registrationCount = (ev.registrationCount || 0) + 1;
      await AsyncStorage.setItem(STORAGE_EVENTS_KEY, JSON.stringify(events));
    }
  }

  private static async incrementEventCheckIns(eventId: string) {
    const events = await this.getLocalEvents();
    const ev = events.find((e) => e.id === eventId);
    if (ev) {
      ev.checkedInCount = (ev.checkedInCount || 0) + 1;
      await AsyncStorage.setItem(STORAGE_EVENTS_KEY, JSON.stringify(events));
    }
  }
}

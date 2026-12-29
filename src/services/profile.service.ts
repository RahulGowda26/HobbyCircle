import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import { supabase } from '../lib/supabase';
import { AppCacheService } from './cache.service';
import { HobbyMappingService } from './hobby-mapping.service';
import { SyncService } from './sync.service';
import type {
  ProfileRow,
  ProfileInsert,
  ProfileUpdate,
  HobbyRow,
  UserHobbyRow,
  UserHobbyPlaystyleRow,
  UserAvailabilityRow,
  UserMotivationRow,
  UserLocationRow,
  SkillLevel,
  Playstyle,
  TimePeriod,
  OnboardingStep,
} from '../types/database';

export class ProfileService {
  static readonly PUBLIC_PROFILE_COLUMNS =
    'id, first_name, username, avatar_url, bio, college, occupation, languages, is_verified, preferred_group_size, open_to_new_people, preferred_environment, created_at, updated_at, age';

  /**
   * Batch-fetch public profiles from `public_profiles` (safe under owner-only `public.profiles` RLS).
   */
  static async getPublicProfilesMap(
    userIds: Array<string | null | undefined>
  ): Promise<Record<string, ProfileRow>> {
    const uniqueIds = Array.from(
      new Set(
        userIds.filter(
          (id): id is string =>
            typeof id === 'string' &&
            /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
        )
      )
    );
    if (uniqueIds.length === 0) return {};

    try {
      const { data, error } = await supabase
        .from('public_profiles')
        .select(ProfileService.PUBLIC_PROFILE_COLUMNS)
        .in('id', uniqueIds);

      if (error || !data) {
        if (error) {
          console.warn('[ProfileService] getPublicProfilesMap error:', error.message);
        }
        return {};
      }

      const map: Record<string, ProfileRow> = {};
      for (const row of data as ProfileRow[]) {
        if (row?.id) {
          map[row.id] = row;
        }
      }
      return map;
    } catch (err: any) {
      console.warn('[ProfileService] getPublicProfilesMap exception:', err?.message);
      return {};
    }
  }

  /** Read only the server-owned field needed to select the authenticated startup route. */
  static async getOnboardingStatus(userId: string): Promise<boolean | null> {
    if (!userId) return null;

    const { data, error } = await supabase
      .from('profiles')
      .select('onboarding_completed')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      console.warn('[ProfileService] getOnboardingStatus error:', error.message);
      throw new Error(error.message);
    }

    return data?.onboarding_completed === true;
  }

  /**
   * Fetch the current authenticated user's profile
   */
  static async getProfile(userId: string, forceRefresh: boolean = false): Promise<ProfileRow | null> {
    return AppCacheService.fetch(
      `profile:${userId}`,
      async () => {
        const { data, error } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', userId)
          .maybeSingle();

        if (error) {
          console.warn('[ProfileService] getProfile error:', error.message);
          throw new Error(error.message);
        }

        let profile = data as ProfileRow | null;
        if (profile) {
          try {
            const { data: sensitive } = await supabase
              .from('profile_sensitive_data')
              .select('date_of_birth, discovery_radius_km, onboarding_step')
              .eq('user_id', userId)
              .maybeSingle();
            if (sensitive) {
              profile = {
                ...profile,
                date_of_birth: sensitive.date_of_birth ?? profile.date_of_birth,
                discovery_radius_km: sensitive.discovery_radius_km ?? profile.discovery_radius_km,
                onboarding_step: sensitive.onboarding_step ?? profile.onboarding_step,
              };
            }
          } catch {
            // profile_sensitive_data may not exist prior to Stage 01 migration
          }
          try {
            const raw = await AsyncStorage.getItem(`@hobbicircle:profile_extra:${userId}`);
            if (raw) {
              const extra = JSON.parse(raw);
              profile = { ...extra, ...profile };
            }
          } catch {}
          try {
            if (profile && !profile.cover_image_url) {
              const { data: authData } = await supabase.auth.getUser();
              const metaCover = authData?.user?.user_metadata?.cover_image_url;
              if (metaCover && typeof metaCover === 'string') {
                profile = { ...profile, cover_image_url: metaCover } as ProfileRow;
              }
            }
          } catch {}
        }
        return profile;
      },
      { ttlMs: AppCacheService.TTL.PROFILE, forceRefresh }
    );
  }

  /** Fetch a cross-user profile through the explicit non-private projection. */
  static async getPublicProfile(userId: string, forceRefresh: boolean = false): Promise<ProfileRow | null> {
    if (!userId) return null;
    return AppCacheService.fetch(
      `public-profile:${userId}`,
      async () => {
        try {
          const isFullUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId);
          const cleanHandle = userId.trim().replace(/^@/, '');
          const isSafeHandle = /^[a-z0-9_]{1,40}$/i.test(cleanHandle);

          if (!isFullUuid && !isSafeHandle) {
            return null;
          }

          const PUBLIC_COLUMNS =
            'id, first_name, username, avatar_url, bio, college, occupation, languages, is_verified, preferred_group_size, open_to_new_people, preferred_environment, created_at, updated_at';

          let query = supabase.from('public_profiles').select(PUBLIC_COLUMNS);
          if (isFullUuid) {
            query = query.eq('id', userId);
          } else {
            query = query.eq('username', cleanHandle);
          }
          const { data } = await query.maybeSingle();
          if (data) return data as ProfileRow;
        } catch {
          // Ignore
        }

        return null;
      },
      { ttlMs: AppCacheService.TTL.PROFILE, forceRefresh }
    );
  }

  /**
   * Validate username rules:
   * - 3 to 30 characters
   * - Alphanumeric and underscores only
   */
  static validateUsername(raw: string): { valid: boolean; normalized: string; error?: string } {
    const normalized = (raw || '').trim().replace(/^@/, '').toLowerCase();
    if (!normalized) {
      return { valid: false, normalized, error: 'Username cannot be empty.' };
    }
    if (normalized.length < 3) {
      return { valid: false, normalized, error: 'Username must be at least 3 characters.' };
    }
    if (normalized.length > 30) {
      return { valid: false, normalized, error: 'Username cannot exceed 30 characters.' };
    }
    if (!/^[a-z0-9_]+$/.test(normalized)) {
      return {
        valid: false,
        normalized,
        error: 'Username can only contain letters, numbers, and underscores.',
      };
    }
    return { valid: true, normalized };
  }

  /**
   * Check whether a username is available across the application (case-insensitive)
   */
  static async checkUsernameAvailability(
    raw: string,
    excludeUserId?: string
  ): Promise<{
    available: boolean;
    normalized: string;
    error?: string;
    status?: 'available' | 'taken' | 'invalid' | 'network_error' | 'error';
  }> {
    const val = this.validateUsername(raw);
    if (!val.valid) {
      return { available: false, normalized: val.normalized, error: val.error, status: 'invalid' };
    }

    try {
      // 1. Try secure RPC first (works with anon and authenticated roles)
      const { data: isAvailable, error: rpcError } = await supabase.rpc('check_username_available', {
        p_username: val.normalized,
        p_exclude_user_id: excludeUserId || null,
      });

      if (!rpcError && typeof isAvailable === 'boolean') {
        if (!isAvailable) {
          return {
            available: false,
            normalized: val.normalized,
            error: `@${val.normalized} is already taken. Try another.`,
            status: 'taken',
          };
        }
        return { available: true, normalized: val.normalized, status: 'available' };
      }

      if (rpcError) {
        console.warn('[ProfileService] checkUsernameAvailability RPC error:', rpcError.message);
        const isNetwork =
          rpcError.message?.includes('fetch') ||
          rpcError.message?.includes('Network') ||
          rpcError.message?.includes('UnknownHost') ||
          rpcError.message?.includes('network') ||
          (rpcError as any).status === 0;

        if (isNetwork) {
          return {
            available: false,
            normalized: val.normalized,
            error: "You're having trouble connecting. Check your internet connection and try again.",
            status: 'network_error',
          };
        }
      }

      // 2. Fallback to safe public view query if RPC failed for non-network reasons
      const { data, error } = await supabase
        .from('public_profiles')
        .select('id, username')
        .ilike('username', val.normalized)
        .limit(2);

      if (error) {
        console.warn('[ProfileService] checkUsernameAvailability query error:', error.message);
        const isNetwork =
          error.message?.includes('fetch') ||
          error.message?.includes('Network') ||
          error.message?.includes('UnknownHost') ||
          (error as any).status === 0;

        return {
          available: false,
          normalized: val.normalized,
          error: isNetwork
            ? "You're having trouble connecting. Check your internet connection and try again."
            : 'Could not verify username. Please try again.',
          status: isNetwork ? 'network_error' : 'error',
        };
      }

      if (data && data.length > 0) {
        const conflict = data.find((row) => row.id !== excludeUserId);
        if (conflict) {
          return {
            available: false,
            normalized: val.normalized,
            error: `@${val.normalized} is already taken. Try another.`,
            status: 'taken',
          };
        }
      }

      return { available: true, normalized: val.normalized, status: 'available' };
    } catch (err: any) {
      console.warn('[ProfileService] checkUsernameAvailability exception:', err?.message);
      return {
        available: false,
        normalized: val.normalized,
        error: "You're having trouble connecting. Check your internet connection and try again.",
        status: 'network_error',
      };
    }
  }

  /**
   * Format display handle consistently as @username or fallback
   */
  static formatHandle(profile?: { username?: string | null; first_name?: string; id?: string } | null): string {
    if (!profile) return '@member';
    if (profile.username && profile.username.trim()) {
      return `@${profile.username.trim().replace(/^@/, '').toLowerCase()}`;
    }
    if (profile.first_name && profile.first_name.trim()) {
      const sanitized = profile.first_name.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
      return sanitized ? `@${sanitized}` : '@member';
    }
    if (profile.id) {
      return `@user_${profile.id.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6).toLowerCase()}`;
    }
    return '@member';
  }

  /**
   * Dedicated update profile method for existing users.
   * Uses .update().eq('id', userId) rather than .upsert() to avoid INSERT RLS policy rejections.
   * Strips server-protected administrative fields.
   * Sanitizes date_of_birth to prevent invalid date syntax errors and trigger conflicts.
   * Synchronizes city and location.
   * Invalidates caches and emits sync events.
   */
  private static readonly NON_DB_PROFILE_COLUMNS = [
    'location',
    'city',
    'branch',
    'year',
    'gender',
    'category',
    'phone_number',
    'cover_image_url',
    'last_name',
  ] as const;

  private static detectImageFormat(imageUri: string): { ext: string; contentType: string } {
    const clean = imageUri.split('?')[0].toLowerCase();
    if (clean.endsWith('.png')) return { ext: 'png', contentType: 'image/png' };
    if (clean.endsWith('.webp')) return { ext: 'webp', contentType: 'image/webp' };
    if (clean.endsWith('.heic') || clean.endsWith('.heif')) {
      return { ext: 'heic', contentType: 'image/heic' };
    }
    return { ext: 'jpg', contentType: 'image/jpeg' };
  }

  private static base64ToArrayBuffer(base64Data: string): ArrayBuffer {
    const cleanBase64 = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
    const binaryString = atob(cleanBase64.replace(/[\r\n\s]/g, ''));
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes.buffer;
  }

  private static async readImageAsArrayBuffer(
    imageUri: string,
    base64Data?: string | null
  ): Promise<ArrayBuffer> {
    if (base64Data) {
      try {
        return ProfileService.base64ToArrayBuffer(base64Data);
      } catch (e) {
        console.warn('[ProfileService] atob decode fallback:', e);
      }
    }

    if (imageUri.startsWith('file://') || imageUri.startsWith('content://')) {
      try {
        const fsBase64 = await FileSystem.readAsStringAsync(imageUri, {
          encoding: 'base64',
        });
        if (fsBase64) {
          return ProfileService.base64ToArrayBuffer(fsBase64);
        }
      } catch (e) {
        console.warn('[ProfileService] FileSystem base64 fallback to fetch:', e);
      }
    }

    const response = await fetch(imageUri);
    if (!response.ok) {
      throw new Error('Failed to read local media file.');
    }
    return response.arrayBuffer();
  }

  static async updateProfile(userId: string, fields: ProfileUpdate): Promise<ProfileRow> {
    const {
      is_verified: _ignoredVerified,
      is_suspended: _ignoredSuspended,
      suspension_reason: _ignoredReason,
      suspended_until: _ignoredUntil,
      id: _ignoredId,
      ...safeFields
    } = fields as Record<string, any>;

    const originalFields: Record<string, any> = { ...safeFields };

    if (originalFields.username) {
      originalFields.username = originalFields.username.trim().replace(/^@/, '').toLowerCase();
    }

    // Sanitize date_of_birth: omit if empty, blank, or invalid to prevent Postgres DATE syntax errors
    if ('date_of_birth' in originalFields) {
      if (
        !originalFields.date_of_birth ||
        typeof originalFields.date_of_birth !== 'string' ||
        !originalFields.date_of_birth.trim()
      ) {
        delete originalFields.date_of_birth;
      } else {
        originalFields.date_of_birth = originalFields.date_of_birth.trim();
      }
    }

    // Synchronize city and location fields
    if (originalFields.location && !originalFields.city) {
      originalFields.city = originalFields.location;
    } else if (originalFields.city && !originalFields.location) {
      originalFields.location = originalFields.city;
    }

    const updatePayload: Record<string, any> = { ...originalFields };
    for (const col of ProfileService.NON_DB_PROFILE_COLUMNS) {
      delete updatePayload[col];
    }

    // Best-effort sync city to user_locations without blocking profile update
    if (originalFields.city && typeof originalFields.city === 'string' && originalFields.city.trim()) {
      void supabase
        .from('user_locations')
        .update({ city: originalFields.city.trim(), updated_at: new Date().toISOString() })
        .eq('user_id', userId);
    }

    // Sync cover_image_url to Supabase Auth metadata so it persists across devices without schema changes
    if (typeof originalFields.cover_image_url === 'string' && originalFields.cover_image_url.trim()) {
      void supabase.auth.updateUser({
        data: { cover_image_url: originalFields.cover_image_url.trim() },
      });
    }

    let attempts = 0;
    while (attempts < 15) {
      attempts++;
      const hasDbFields = Object.keys(updatePayload).length > 0;
      const { data, error } = hasDbFields
        ? await supabase
            .from('profiles')
            .update(updatePayload)
            .eq('id', userId)
            .select()
            .single()
        : await supabase
            .from('profiles')
            .select()
            .eq('id', userId)
            .single();

      if (!error && data) {
        const fullResult = { ...originalFields, ...(data as ProfileRow) };
        try {
          const raw = await AsyncStorage.getItem(`@hobbicircle:profile_extra:${userId}`);
          const current = raw ? JSON.parse(raw) : {};
          await AsyncStorage.setItem(
            `@hobbicircle:profile_extra:${userId}`,
            JSON.stringify({ ...current, ...originalFields })
          );
        } catch {}

        AppCacheService.invalidate(`profile:${userId}`);
        AppCacheService.invalidate(`public-profile:${userId}`);
        AppCacheService.set(`profile:${userId}`, fullResult, AppCacheService.TTL.PROFILE);
        SyncService.emit('profile_updated', fullResult);
        return fullResult as ProfileRow;
      }

      if (error) {
        if (
          error.code === '23505' ||
          error.message.includes('unique') ||
          error.message.includes('idx_profiles_username_lower')
        ) {
          throw new Error('This username is already taken by another member.');
        }

        if (
          error.code === '42703' ||
          error.code === 'PGRST204' ||
          error.message.includes('column') ||
          error.message.includes('does not exist')
        ) {
          const match =
            error.message.match(/column [^.]*\.?([a-zA-Z0-9_]+) does not exist/i) ||
            error.message.match(/Could not find the '([a-zA-Z0-9_]+)' column/i);
          if (match && match[1] && updatePayload[match[1]] !== undefined) {
            delete updatePayload[match[1]];
            continue;
          }
          const optionalCols = [
            'location',
            'phone_number',
            'category',
            'year',
            'branch',
            'gender',
            'cover_image_url',
            'username',
            'college',
            'occupation',
            'languages',
            'city',
          ];
          const foundKey = optionalCols.find((k) => updatePayload[k] !== undefined);
          if (foundKey) {
            delete updatePayload[foundKey];
            continue;
          }
        }

        console.warn('[ProfileService] updateProfile error:', error.message);
        throw new Error(error.message);
      }
    }
    throw new Error('Could not update profile.');
  }

  /**
   * Create or update the user's profile
   */
  static async upsertProfile(userId: string, fields: ProfileUpdate): Promise<ProfileRow> {
    const {
      is_verified: _ignoredVerified,
      is_suspended: _ignoredSuspended,
      suspension_reason: _ignoredReason,
      suspended_until: _ignoredUntil,
      ...safeFields
    } = fields as Record<string, any>;

    // Partial updates without required insert columns should update rather than insert empty strings
    if (safeFields.first_name === undefined && safeFields.date_of_birth === undefined) {
      return ProfileService.updateProfile(userId, fields);
    }

    const originalFields: Record<string, any> = {
      id: userId,
      ...safeFields,
    };

    if (originalFields.username) {
      originalFields.username = originalFields.username.trim().replace(/^@/, '').toLowerCase();
    }
    if ('date_of_birth' in originalFields) {
      if (
        !originalFields.date_of_birth ||
        typeof originalFields.date_of_birth !== 'string' ||
        !originalFields.date_of_birth.trim()
      ) {
        delete originalFields.date_of_birth;
      } else {
        originalFields.date_of_birth = originalFields.date_of_birth.trim();
      }
    }

    const payload: Record<string, any> = { ...originalFields };
    for (const col of ProfileService.NON_DB_PROFILE_COLUMNS) {
      delete payload[col];
    }

    try {
      let currentPayload: any = { ...payload };
      let attempts = 0;
      while (attempts < 15) {
        attempts++;
        const { data, error } = await supabase
          .from('profiles')
          .upsert(currentPayload, { onConflict: 'id' })
          .select()
          .single();

        if (!error) {
          const fullResult = { ...originalFields, ...(data as ProfileRow) };
          try {
            const raw = await AsyncStorage.getItem(`@hobbicircle:profile_extra:${userId}`);
            const current = raw ? JSON.parse(raw) : {};
            await AsyncStorage.setItem(
              `@hobbicircle:profile_extra:${userId}`,
              JSON.stringify({ ...current, ...originalFields })
            );
          } catch {}
          AppCacheService.invalidate(`profile:${userId}`);
          AppCacheService.invalidate(`public-profile:${userId}`);
          AppCacheService.set(`profile:${userId}`, fullResult, AppCacheService.TTL.PROFILE);
          SyncService.emit('profile_updated', fullResult);
          return fullResult as ProfileRow;
        }

        if (
          error.code === '23505' ||
          error.message.includes('unique') ||
          error.message.includes('idx_profiles_username_lower')
        ) {
          throw new Error('This username is already taken by another member.');
        }

        if (
          error.code === '42703' ||
          error.code === 'PGRST204' ||
          error.message.includes('column') ||
          error.message.includes('does not exist')
        ) {
          const match =
            error.message.match(/column [^.]*\.?([a-zA-Z0-9_]+) does not exist/i) ||
            error.message.match(/Could not find the '([a-zA-Z0-9_]+)' column/i);
          if (match && match[1] && currentPayload[match[1]] !== undefined) {
            delete currentPayload[match[1]];
            continue;
          }
          const optionalCols = [
            'location',
            'phone_number',
            'category',
            'year',
            'branch',
            'gender',
            'cover_image_url',
            'username',
            'college',
            'occupation',
            'languages',
            'city',
          ];
          const foundKey = optionalCols.find((k) => currentPayload[k] !== undefined);
          if (foundKey) {
            delete currentPayload[foundKey];
            continue;
          }
        }

        console.warn('[ProfileService] upsertProfile error:', error.message);
        throw new Error(error.message);
      }
      throw new Error('Could not save profile.');
    } catch (err: any) {
      console.warn('[ProfileService] upsertProfile exception:', err.message);
      throw err;
    }
  }

  /**
   * Update the onboarding step position in the database
   */
  static async updateStep(userId: string, step: OnboardingStep): Promise<void> {
    const { error } = await supabase
      .from('profiles')
      .update({ onboarding_step: step })
      .eq('id', userId);

    if (error) {
      console.warn('[ProfileService] updateStep error:', error.message);
    }
  }

  /**
   * Upload profile photo to real Supabase Storage under avatars/{userId}/profile_{ts}.{ext}
   */
  static async uploadAvatar(userId: string, imageUri: string, base64Data?: string | null): Promise<string> {
    if (!userId || !imageUri) {
      throw new Error('User ID and image URI are required.');
    }

    const { ext, contentType } = ProfileService.detectImageFormat(imageUri);
    const filePath = `${userId}/profile_${Date.now()}.${ext}`;
    const fileBody = await ProfileService.readImageAsArrayBuffer(imageUri, base64Data);

    const { error: uploadError } = await supabase.storage
      .from('avatars')
      .upload(filePath, fileBody, {
        contentType,
        upsert: true,
      });

    if (uploadError) {
      console.warn('[ProfileService] uploadAvatar storage upload error:', uploadError.message);
      throw new Error(uploadError.message || 'Could not upload avatar photo. Please try again.');
    }

    const { data: publicData } = supabase.storage
      .from('avatars')
      .getPublicUrl(filePath);

    if (!publicData?.publicUrl) {
      throw new Error('Could not retrieve public URL for uploaded avatar.');
    }

    const avatarUrl = `${publicData.publicUrl}?t=${Date.now()}`;

    // Update avatar_url in profiles table only after storage upload succeeds
    const { error: profileError } = await supabase
      .from('profiles')
      .update({ avatar_url: avatarUrl })
      .eq('id', userId);

    if (profileError) {
      console.warn('[ProfileService] uploadAvatar profile update error:', profileError.message);
      throw new Error(profileError.message || 'Could not update profile with avatar URL.');
    }

    try {
      const raw = await AsyncStorage.getItem(`@hobbicircle:profile_extra:${userId}`);
      const current = raw ? JSON.parse(raw) : {};
      await AsyncStorage.setItem(
        `@hobbicircle:profile_extra:${userId}`,
        JSON.stringify({ ...current, avatar_url: avatarUrl })
      );
    } catch {}

    AppCacheService.invalidate(`profile:${userId}`);
    AppCacheService.invalidate(`public-profile:${userId}`);
    SyncService.emit('profile_updated', { id: userId, avatar_url: avatarUrl } as any);
    return avatarUrl;
  }

  /**
   * Remove avatar from storage and profile
   */
  static async removeAvatar(userId: string): Promise<void> {
    const filePath = `${userId}/profile.jpg`;
    await supabase.storage.from('avatars').remove([filePath]);

    const { error } = await supabase
      .from('profiles')
      .update({ avatar_url: null })
      .eq('id', userId);

    if (error) {
      throw new Error(error.message);
    }
    try {
      const raw = await AsyncStorage.getItem(`@hobbicircle:profile_extra:${userId}`);
      if (raw) {
        const current = JSON.parse(raw);
        delete current.avatar_url;
        await AsyncStorage.setItem(`@hobbicircle:profile_extra:${userId}`, JSON.stringify(current));
      }
    } catch {}
    AppCacheService.invalidate(`profile:${userId}`);
    AppCacheService.invalidate(`public-profile:${userId}`);
    SyncService.emit('profile_updated', { id: userId, avatar_url: null } as any);
  }

  /**
   * Upload cover photo to storage and persist reference
   */
  static async uploadCoverPhoto(
    userId: string,
    imageUri: string,
    base64Data?: string | null
  ): Promise<string> {
    if (!userId || !imageUri) {
      throw new Error('User ID and image URI are required.');
    }

    const { ext, contentType } = ProfileService.detectImageFormat(imageUri);
    const filePath = `${userId}/cover_${Date.now()}.${ext}`;
    const fileBody = await ProfileService.readImageAsArrayBuffer(imageUri, base64Data);

    let bucket: 'avatars' | 'posts' = 'avatars';
    const { error: err1 } = await supabase.storage
      .from('avatars')
      .upload(filePath, fileBody, { contentType, upsert: true });

    if (err1) {
      const { error: err2 } = await supabase.storage
        .from('posts')
        .upload(filePath, fileBody, { contentType, upsert: true });
      if (err2) {
        throw new Error(err1.message || err2.message || 'Could not upload cover photo.');
      }
      bucket = 'posts';
    }

    const { data: publicData } = supabase.storage.from(bucket).getPublicUrl(filePath);
    if (!publicData?.publicUrl) {
      throw new Error('Could not retrieve public URL for uploaded cover photo.');
    }
    const coverUrl = `${publicData.publicUrl}?t=${Date.now()}`;

    // Attempt DB column update if present; otherwise persist via Supabase Auth user metadata + AsyncStorage
    const { error: dbErr } = await supabase
      .from('profiles')
      .update({ cover_image_url: coverUrl } as any)
      .eq('id', userId);

    if (
      dbErr &&
      dbErr.code !== 'PGRST204' &&
      dbErr.code !== '42703' &&
      !dbErr.message.includes('column')
    ) {
      throw new Error(dbErr.message || 'Could not save cover photo to profile.');
    }

    const { error: authMetaErr } = await supabase.auth.updateUser({
      data: { cover_image_url: coverUrl },
    });
    if (authMetaErr && dbErr) {
      throw new Error(authMetaErr.message || 'Could not save cover photo metadata.');
    }

    try {
      const raw = await AsyncStorage.getItem(`@hobbicircle:profile_extra:${userId}`);
      const current = raw ? JSON.parse(raw) : {};
      await AsyncStorage.setItem(
        `@hobbicircle:profile_extra:${userId}`,
        JSON.stringify({ ...current, cover_image_url: coverUrl })
      );
    } catch {}

    AppCacheService.invalidate(`profile:${userId}`);
    AppCacheService.invalidate(`public-profile:${userId}`);
    SyncService.emit('profile_updated', { id: userId, cover_image_url: coverUrl } as any);
    return coverUrl;
  }

  /**
   * Remove cover photo from profile
   */
  static async removeCoverPhoto(userId: string): Promise<void> {
    const { error } = await supabase
      .from('profiles')
      .update({ cover_image_url: null } as any)
      .eq('id', userId);

    if (
      error &&
      error.code !== 'PGRST204' &&
      error.code !== '42703' &&
      !error.message.includes('column')
    ) {
      throw new Error(error.message);
    }

    await supabase.auth.updateUser({ data: { cover_image_url: null } }).catch(() => {});
    try {
      const raw = await AsyncStorage.getItem(`@hobbicircle:profile_extra:${userId}`);
      if (raw) {
        const current = JSON.parse(raw);
        delete current.cover_image_url;
        await AsyncStorage.setItem(`@hobbicircle:profile_extra:${userId}`, JSON.stringify(current));
      }
    } catch {}
    AppCacheService.invalidate(`profile:${userId}`);
    AppCacheService.invalidate(`public-profile:${userId}`);
    SyncService.emit('profile_updated', { id: userId, cover_image_url: null } as any);
  }

  /**
   * Query the real active hobby catalog from Supabase
   */
  static async getActiveHobbies(): Promise<HobbyRow[]> {
    return AppCacheService.fetch(
      'hobbies:active',
      async () => {
        const list = await HobbyMappingService.loadCatalog();
        const excluded = new Set(['sports', 'food']);
        return list.filter((h) => {
          const n = (h.name || '').trim().toLowerCase();
          const c = (h.category || '').trim().toLowerCase();
          if (excluded.has(n)) return false;
          if (c === 'sports' && n === 'sports') return false;
          if (c === 'food' && n === 'food') return false;
          return true;
        });
      },
      { ttlMs: AppCacheService.TTL.STATIC }
    );
  }

  /**
   * Fetch all hobbies selected by this user with details (Cached)
   */
  static async getUserHobbies(userId: string): Promise<(UserHobbyRow & { hobby: HobbyRow })[]> {
    if (!userId) return [];
    return AppCacheService.fetch(
      `user_hobbies:${userId}`,
      async () => {
        const { data, error } = await supabase
          .from('user_hobbies')
          .select('*, hobby:hobbies(*)')
          .eq('user_id', userId);

        if (error) {
          console.warn('[ProfileService] getUserHobbies error:', error.message);
          throw new Error(error.message);
        }
        return (data ?? []) as (UserHobbyRow & { hobby: HobbyRow })[];
      },
      { ttlMs: AppCacheService.TTL.STATIC }
    );
  }

  /**
   * Synchronize selected hobbies for the user
   */
  static async syncUserHobbies(
    userId: string,
    hobbyIds: string[],
    defaultSkillLevel: SkillLevel = 'beginner'
  ): Promise<void> {
    const { validUuids } = HobbyMappingService.resolveUuids(hobbyIds);

    // 1. Fetch current user hobbies
    const { data: current } = await supabase
      .from('user_hobbies')
      .select('hobby_id')
      .eq('user_id', userId);

    const currentIds = (current ?? []).map((c) => c.hobby_id);

    // 2. Identify additions and removals
    const toAdd = validUuids.filter((id) => !currentIds.includes(id));
    const toRemove = currentIds.filter((id) => !validUuids.includes(id));

    if (toRemove.length > 0) {
      const { error: delError } = await supabase
        .from('user_hobbies')
        .delete()
        .eq('user_id', userId)
        .in('hobby_id', toRemove);

      if (delError) throw new Error(delError.message);

      // Clean up playstyles for removed hobbies
      await supabase
        .from('user_hobby_playstyles')
        .delete()
        .eq('user_id', userId)
        .in('hobby_id', toRemove);
    }

    if (toAdd.length > 0) {
      const rows = toAdd.map((hobbyId) => ({
        user_id: userId,
        hobby_id: hobbyId,
        skill_level: defaultSkillLevel,
      }));

      const { error: insError } = await supabase
        .from('user_hobbies')
        .insert(rows);

      if (insError) throw new Error(insError.message);
    }
    AppCacheService.invalidate(`user_hobbies:${userId}`);
  }

  /**
   * Alias for getActiveHobbies
   */
  static async getHobbies(): Promise<HobbyRow[]> {
    return this.getActiveHobbies();
  }

  /**
   * Save user hobbies with specific skill levels
   */
  static async saveUserHobbies(
    userId: string,
    hobbies: { hobbyId: string; skillLevel: SkillLevel }[]
  ): Promise<void> {
    const hobbyIds = hobbies.map((h) => h.hobbyId);
    await this.syncUserHobbies(userId, hobbyIds);
    await Promise.all(
      hobbies.map((h) => this.updateHobbySkillLevel(userId, h.hobbyId, h.skillLevel))
    );
  }

  /**
   * Update skill level for a specific hobby
   */
  static async updateHobbySkillLevel(
    userId: string,
    hobbyId: string,
    skillLevel: SkillLevel
  ): Promise<void> {
    const resolvedHobbyId = HobbyMappingService.toDatabaseUuid(hobbyId) || hobbyId;
    const { error } = await supabase
      .from('user_hobbies')
      .update({ skill_level: skillLevel })
      .eq('user_id', userId)
      .eq('hobby_id', resolvedHobbyId);

    if (error) {
      throw new Error(error.message);
    }
    AppCacheService.invalidate(`user_hobbies:${userId}`);
  }

  /**
   * Get playstyles selected by user
   */
  static async getUserPlaystyles(userId: string): Promise<UserHobbyPlaystyleRow[]> {
    const { data, error } = await supabase
      .from('user_hobby_playstyles')
      .select('*')
      .eq('user_id', userId);

    if (error) {
      console.warn('[ProfileService] getUserPlaystyles error:', error.message);
      throw new Error(error.message);
    }
    return (data ?? []) as UserHobbyPlaystyleRow[];
  }

  /**
   * Synchronize playstyles per hobby
   */
  static async syncPlaystyles(
    userId: string,
    playstylesByHobby: Record<string, Playstyle[]>
  ): Promise<void> {
    // Delete existing playstyles for the user
    const { error: delError } = await supabase
      .from('user_hobby_playstyles')
      .delete()
      .eq('user_id', userId);

    if (delError) throw new Error(delError.message);

    const rows: { user_id: string; hobby_id: string; playstyle: Playstyle }[] = [];
    Object.entries(playstylesByHobby).forEach(([hobbyId, styles]) => {
      const resolvedId = HobbyMappingService.toDatabaseUuid(hobbyId) || hobbyId;
      styles.forEach((style) => {
        rows.push({
          user_id: userId,
          hobby_id: resolvedId,
          playstyle: style,
        });
      });
    });

    if (rows.length > 0) {
      const { error: insError } = await supabase
        .from('user_hobby_playstyles')
        .insert(rows);

      if (insError) throw new Error(insError.message);
    }
    AppCacheService.invalidate(`user_hobbies:${userId}`);
  }

  /**
   * Get user availability
   */
  static async getUserAvailability(userId: string): Promise<UserAvailabilityRow[]> {
    const { data, error } = await supabase
      .from('user_availability')
      .select('*')
      .eq('user_id', userId);

    if (error) {
      console.warn('[ProfileService] getUserAvailability error:', error.message);
      throw new Error(error.message);
    }
    return (data ?? []) as UserAvailabilityRow[];
  }

  /**
   * Synchronize user availability
   */
  static async syncUserAvailability(
    userId: string,
    slots: { day_of_week: number; time_period: TimePeriod }[]
  ): Promise<void> {
    // Delete existing
    const { error: delError } = await supabase
      .from('user_availability')
      .delete()
      .eq('user_id', userId);

    if (delError) throw new Error(delError.message);

    if (slots.length > 0) {
      const rows = slots.map((s) => ({
        user_id: userId,
        day_of_week: s.day_of_week,
        time_period: s.time_period,
      }));

      const { error: insError } = await supabase
        .from('user_availability')
        .insert(rows);

      if (insError) throw new Error(insError.message);
    }
    AppCacheService.invalidate(`user_hobbies:${userId}`);
  }

  /**
   * Update discovery radius in profiles table
   */
  static async updateDiscoveryRadius(userId: string, radiusKm: number): Promise<void> {
    // Database constraint allows ARRAY[2, 5, 10, 25, 50, 100]. Map 20km to 25km safely.
    const validRadius = radiusKm === 20 ? 25 : [2, 5, 10, 25, 50, 100].includes(radiusKm) ? radiusKm : 10;
    const { error } = await supabase
      .from('profiles')
      .update({ discovery_radius_km: validRadius })
      .eq('id', userId);

    if (error) {
      throw new Error(error.message);
    }
    AppCacheService.invalidate(`user_hobbies:${userId}`);
  }

  /**
   * Get user motivations
   */
  static async getUserMotivations(userId: string): Promise<UserMotivationRow[]> {
    const { data, error } = await supabase
      .from('user_motivations')
      .select('*')
      .eq('user_id', userId);

    if (error) {
      console.warn('[ProfileService] getUserMotivations error:', error.message);
      throw new Error(error.message);
    }
    return (data ?? []) as UserMotivationRow[];
  }

  /**
   * Synchronize motivations
   */
  static async syncUserMotivations(userId: string, motivations: string[]): Promise<void> {
    const { error: delError } = await supabase
      .from('user_motivations')
      .delete()
      .eq('user_id', userId);

    if (delError) throw new Error(delError.message);

    if (motivations.length > 0) {
      const rows = motivations.map((motivation) => ({
        user_id: userId,
        motivation,
      }));

      const { error: insError } = await supabase
        .from('user_motivations')
        .insert(rows);

      if (insError) throw new Error(insError.message);
    }
    AppCacheService.invalidate(`user_hobbies:${userId}`);
  }

  /**
   * Get user location
   */
  static async getUserLocation(userId: string, forceRefresh: boolean = false): Promise<UserLocationRow | null> {
    return AppCacheService.fetch(
      `location:${userId}`,
      async () => {
        const { data, error } = await supabase
          .from('user_locations')
          .select('*')
          .eq('user_id', userId)
          .maybeSingle();

        if (error) {
          console.warn('[ProfileService] getUserLocation error:', error.message);
          throw new Error(error.message);
        }
        return data as UserLocationRow | null;
      },
      { ttlMs: AppCacheService.TTL.PROFILE, forceRefresh }
    );
  }

  /**
   * Save user location (coordinates protected in private table)
   */
  static async saveUserLocation(
    userId: string,
    location: {
      latitude: number;
      longitude: number;
      city?: string | null;
      country?: string | null;
    }
  ): Promise<UserLocationRow> {
    const { data, error } = await supabase
      .from('user_locations')
      .upsert(
        {
          user_id: userId,
          latitude: location.latitude,
          longitude: location.longitude,
          city: location.city ?? null,
          country: location.country ?? null,
          location_updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' }
      )
      .select()
      .single();

    if (error) {
      throw new Error(error.message);
    }
    AppCacheService.invalidate(`location:${userId}`);
    return data as UserLocationRow;
  }

  /**
   * Validate and complete onboarding
   */
  static async completeOnboarding(userId: string): Promise<ProfileRow> {
    // 1. Verify required data exists in the database
    const profile = await this.getProfile(userId);
    if (!profile?.first_name || !profile?.date_of_birth) {
      throw new Error('Profile name and birth date are required.');
    }

    const hobbies = await this.getUserHobbies(userId);
    if (hobbies.length === 0) {
      throw new Error('At least one hobby is required.');
    }

    const playstyles = await this.getUserPlaystyles(userId);
    if (playstyles.length === 0) {
      throw new Error('Please select at least one playstyle.');
    }

    const availability = await this.getUserAvailability(userId);
    if (availability.length === 0) {
      throw new Error('Please select your availability.');
    }

    const motivations = await this.getUserMotivations(userId);
    if (motivations.length === 0) {
      throw new Error('Please select at least one motivation.');
    }

    const location = await this.getUserLocation(userId);
    if (!location) {
      throw new Error('Location is required to complete onboarding.');
    }

    // 2. Mark onboarding completed in profiles table
    const { data, error } = await supabase
      .from('profiles')
      .update({
        onboarding_completed: true,
        onboarding_step: 'completed',
      })
      .eq('id', userId)
      .select()
      .single();

    if (error) {
      throw new Error(error.message);
    }

    return data as ProfileRow;
  }

  /**
   * Get user gallery photos
   */
  static async getUserPhotos(userId: string): Promise<any[]> {
    if (!userId) return [];
    try {
      const { data, error } = await supabase
        .from('user_photos')
        .select('*')
        .eq('user_id', userId)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: false });

      if (error) {
        if (error.code === '42P01' || error.message?.includes('user_photos')) {
          return [];
        }
        console.warn('[ProfileService] getUserPhotos error:', error.message);
        return [];
      }
      return data ?? [];
    } catch {
      return [];
    }
  }
}

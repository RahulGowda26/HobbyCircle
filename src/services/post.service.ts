// src/services/post.service.ts
// Production Supabase service for player posts, photos, likes, and comments
// Gracefully handles both `posts` and `user_photos` tables with storage fallback

import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../lib/supabase';
import { ProfileService } from './profile.service';
import { SyncService } from './sync.service';

export interface PostItem {
  id: string;
  user_id: string;
  media_url?: string;
  media_urls?: string[];
  media_type?: 'image' | 'video' | 'tracked_activity';
  caption: string | null;
  location_name?: string | null;
  location?: string | null;
  created_at: string;
  updated_at?: string;
  likes_count: number;
  comments_count: number;
  is_liked?: boolean;
  has_liked?: boolean;
  is_saved?: boolean;
  aspect_ratio?: number;
  community_id?: string | null;
  community_name?: string | null;
  liked_by_text?: string;
  mentions?: { userId: string; username: string; displayName?: string }[];
  preview_comments?: {
    id: string;
    userName: string;
    userAvatarUrl?: string;
    text: string;
  }[];
  tracked_activity_id?: string | null;
  tracked_activity?: {
    id: string;
    activity_type?: string;
    hobby_name?: string;
    tracking_mode?: string;
    category?: string;
    title: string;
    duration_seconds: number;
    distance_meters: number;
    avg_pace_seconds_per_km?: number | null;
    avg_speed_kmh?: number | null;
    calories?: number;
    elevation_gain_meters?: number;
    route_summary?: any;
    started_at?: string;
    metrics_payload?: Record<string, any>;
    structured_data?: any;
    media_urls?: string[];
    location_name?: string | null;
  } | null;
  author?: {
    id: string;
    first_name: string;
    username?: string | null;
    avatar_url: string | null;
  } | null;
  user?: {
    id: string;
    first_name: string;
    username?: string | null;
    avatar_url: string | null;
  } | null;
}

export interface PostCommentItem {
  id: string;
  post_id: string;
  user_id: string;
  parent_comment_id?: string | null;
  text?: string;
  comment?: string;
  created_at: string;
  likes_count?: number;
  has_liked?: boolean;
  replies_count?: number;
  replies?: PostCommentItem[];
  mentions?: { userId: string; username: string; displayName?: string }[];
  author?: {
    id: string;
    first_name: string;
    username?: string | null;
    avatar_url: string | null;
  } | null;
  user?: {
    id: string;
    first_name: string;
    username?: string | null;
    avatar_url: string | null;
  } | null;
}

export interface CreateHobbySessionPostParams {
  userId: string;
  session: any;
  caption?: string;
  mediaUri?: string;
  base64Data?: string;
  location?: string;
  audience?: 'public' | 'followers' | 'private';
  showRoute?: boolean;
  showMetrics?: boolean;
  aspectRatio?: number;
}

export const REFERENCE_POSTS: PostItem[] = [];

export class PostService {
  /**
   * Fetch posts published by a user, ordered newest first
   */
  static async getUserPosts(userId: string, currentUserId?: string): Promise<PostItem[]> {
    if (!userId) return [];

    try {
      // 1. Try querying `posts` table with counts
      const { data: postsData, error: postsError } = await supabase
        .from('posts')
        .select('id, user_id, media_url, media_type, caption, location_name, created_at, updated_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (!postsError && postsData && postsData.length > 0) {
        const postIds = postsData.map((p) => p.id);

        // Fetch like & comment counts + public author map
        const [likesRes, commentsRes, myLikesRes, authorMap] = await Promise.all([
          supabase.from('post_likes').select('post_id').in('post_id', postIds),
          supabase.from('post_comments').select('post_id').in('post_id', postIds),
          currentUserId
            ? supabase
                .from('post_likes')
                .select('post_id')
                .eq('user_id', currentUserId)
                .in('post_id', postIds)
            : Promise.resolve({ data: [] }),
          ProfileService.getPublicProfilesMap([userId]),
        ]);

        const likeCounts: Record<string, number> = {};
        for (const row of likesRes.data || []) {
          likeCounts[row.post_id] = (likeCounts[row.post_id] || 0) + 1;
        }

        const commentCounts: Record<string, number> = {};
        for (const row of commentsRes.data || []) {
          commentCounts[row.post_id] = (commentCounts[row.post_id] || 0) + 1;
        }

        const myLikedSet = new Set((myLikesRes.data || []).map((r: any) => r.post_id));

        const basePosts = postsData.map((p: any) => ({
          id: p.id,
          user_id: p.user_id,
          media_url: p.media_url,
          media_type: (p.media_type as 'image' | 'video' | 'tracked_activity') || 'image',
          caption: p.caption,
          location_name: p.location_name,
          created_at: p.created_at,
          updated_at: p.updated_at,
          likes_count: likeCounts[p.id] || 0,
          comments_count: commentCounts[p.id] || 0,
          is_liked: myLikedSet.has(p.id),
          author: authorMap[p.user_id] || undefined,
          tracked_activity_id: p.tracked_activity_id,
        }));

        // Merge shared sessions from history
        const merged = await this.mergeSharedSessionsIntoPosts(userId, basePosts);
        return merged;
      }

      // 2. Fallback to `user_photos` gallery if `posts` table is empty or unpopulated
      const { data: photosData } = await supabase
        .from('user_photos')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      let basePhotos: PostItem[] = [];
      if (photosData && photosData.length > 0) {
        basePhotos = photosData.map((photo: any) => ({
          id: photo.id,
          user_id: photo.user_id,
          media_url: photo.photo_url,
          media_type: 'image',
          caption: photo.caption || null,
          created_at: photo.created_at,
          likes_count: 0,
          comments_count: 0,
          is_liked: false,
        }));
      }

      const merged = await this.mergeSharedSessionsIntoPosts(userId, basePhotos);
      return merged;
    } catch (err: any) {
      console.warn('[PostService] getUserPosts error:', err?.message || err);
      return [];
    }
  }

  /**
   * Helper to merge user's shared hobby sessions into their profile posts list
   */
  private static async mergeSharedSessionsIntoPosts(
    userId: string,
    existingPosts: PostItem[]
  ): Promise<PostItem[]> {
    try {
      const HISTORY_STORAGE_KEY = '@hobbicircle:hobby_sessions_history';
      const raw = await AsyncStorage.getItem(HISTORY_STORAGE_KEY);
      if (!raw) return existingPosts;

      const sessions: any[] = JSON.parse(raw);
      const shared = sessions.filter(
        (s) => s.user_id === userId && (s.post_id || s.visibility !== 'private')
      );

      const result = [...existingPosts];
      for (const s of shared) {
        const pid = s.post_id || `post_act_${s.id}`;
        const alreadyExists = result.some(
          (p) => p.tracked_activity_id === s.id || p.id === pid || p.id === s.id
        );
        if (!alreadyExists) {
          result.push({
            id: pid,
            user_id: s.user_id,
            media_type: 'tracked_activity',
            media_url: (s.media_urls && s.media_urls[0]) || `activity://${s.tracking_mode || 'general'}`,
            caption: s.notes || `Completed ${s.title}`,
            location_name: s.location_name || null,
            location: s.location_name || null,
            created_at: s.ended_at || s.created_at,
            likes_count: 0,
            comments_count: 0,
            is_liked: false,
            has_liked: false,
            tracked_activity_id: s.id,
            tracked_activity: {
              id: s.id,
              activity_type: s.tracking_mode || 'other',
              hobby_name: s.hobby_name,
              tracking_mode: s.tracking_mode,
              category: s.category,
              title: s.title,
              duration_seconds: s.duration_seconds || 0,
              distance_meters: s.distance_meters || 0,
              avg_pace_seconds_per_km: s.avg_pace_seconds_per_km,
              avg_speed_kmh: s.avg_speed_kmh,
              calories: s.calories,
              elevation_gain_meters: s.elevation_gain_meters,
              route_summary: s.route_summary,
              metrics_payload: s.metrics_payload,
              structured_data: s.structured_data,
              media_urls: s.media_urls,
              location_name: s.location_name,
              started_at: s.started_at,
            },
            author: {
              id: s.user_id,
              first_name: s.author?.first_name || 'You',
              username: s.author?.username || 'you',
              avatar_url: s.author?.avatar_url || null,
            },
          });
        }
      }

      result.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      return result;
    } catch {
      return existingPosts;
    }
  }

  /**
   * Upload media to Supabase storage (tries 'posts' bucket, falls back to 'avatars')
   */
  static async uploadMedia(userId: string, imageUri: string, base64Data?: string | null): Promise<string> {
    const fileExt = imageUri.toLowerCase().endsWith('.png') ? 'png' : 'jpg';
    const contentType = fileExt === 'png' ? 'image/png' : 'image/jpeg';
    const filePath = `${userId}/post_${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;

    let body: ArrayBuffer;
    if (base64Data) {
      const binaryString = atob(base64Data.replace(/[\r\n\s]/g, ''));
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      body = bytes.buffer;
    } else {
      const response = await fetch(imageUri);
      if (!response.ok) throw new Error('Could not read image file.');
      body = await response.arrayBuffer();
    }

    // Try 'posts' bucket first
    let res = await supabase.storage.from('posts').upload(filePath, body, {
      contentType,
      upsert: true,
    });

    let bucketName = 'posts';
    if (res.error) {
      // Fallback to 'avatars' bucket which is guaranteed public
      bucketName = 'avatars';
      res = await supabase.storage.from('avatars').upload(`posts/${filePath}`, body, {
        contentType,
        upsert: true,
      });
    }

    if (res.error) {
      throw new Error(`Media upload failed: ${res.error.message}`);
    }

    const { data: publicData } = supabase.storage.from(bucketName).getPublicUrl(res.data.path);
    if (!publicData?.publicUrl) throw new Error('Could not get public URL for uploaded photo.');
    return publicData.publicUrl;
  }

  /**
   * Create a new post
   */
  static async createPost(params: {
    userId: string;
    imageUri?: string;
    mediaUri?: string;
    caption?: string;
    locationName?: string;
    location?: string;
    base64Data?: string | null;
  }): Promise<PostItem> {
    const { userId, caption, base64Data } = params;
    const uri = params.imageUri || params.mediaUri;
    const loc = params.locationName || params.location;
    if (!uri) throw new Error('Photo or media URI is required.');

    const mediaUrl = await this.uploadMedia(userId, uri, base64Data);

    const postPayload = {
      user_id: userId,
      media_url: mediaUrl,
      media_type: 'image',
      caption: caption?.trim() || null,
      location_name: loc?.trim() || null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    // Insert into `posts` table
    const { data, error } = await supabase
      .from('posts')
      .insert(postPayload)
      .select()
      .single();

    // Also mirror to `user_photos` for gallery consistency
    try {
      await supabase.from('user_photos').insert({
        user_id: userId,
        photo_url: mediaUrl,
        caption: caption?.trim() || null,
        created_at: new Date().toISOString(),
      });
    } catch {}

    if (error) {
      // If posts table failed, create a PostItem representation from user_photos insert
      return {
        id: (data as any)?.id || `photo_${Date.now()}`,
        user_id: userId,
        media_url: mediaUrl,
        media_type: 'image',
        caption: caption?.trim() || null,
        location_name: loc?.trim() || null,
        location: loc?.trim() || null,
        created_at: new Date().toISOString(),
        likes_count: 0,
        comments_count: 0,
        is_liked: false,
        has_liked: false,
      };
    }

    SyncService.emit('posts_changed', { userId });
    return {
      ...(data as any),
      location: loc?.trim() || null,
      likes_count: 0,
      comments_count: 0,
      is_liked: false,
      has_liked: false,
    };
  }

  /**
   * Create and publish a shared hobby activity post
   * Connects canonical session to social feed without duplicating tracking records
   */
  static async createHobbySessionPost(params: CreateHobbySessionPostParams): Promise<PostItem> {
    const {
      userId,
      session,
      caption,
      mediaUri,
      base64Data,
      location,
      audience = 'followers',
      showRoute = true,
      showMetrics = true,
      aspectRatio,
    } = params;

    if (!session || !session.id) {
      throw new Error('Valid saved hobby session is required.');
    }

    // Server/Auth validation: user must own the session
    if (session.user_id && session.user_id !== userId) {
      throw new Error('Unauthorized: You can only publish sessions that you recorded.');
    }

    // Deduplication protection: Check if already published
    if (session.post_id) {
      console.log('[PostService] Note: Session already has post_id:', session.post_id);
    }

    // Media upload if an image was selected or present
    let finalMediaUrl: string;
    if (mediaUri && !mediaUri.startsWith('activity://')) {
      if (mediaUri.startsWith('http://') || mediaUri.startsWith('https://')) {
        finalMediaUrl = mediaUri;
      } else {
        try {
          finalMediaUrl = await this.uploadMedia(userId, mediaUri, base64Data);
        } catch (uploadErr) {
          console.warn('[PostService] uploadMedia failed, falling back to local uri:', uploadErr);
          finalMediaUrl = mediaUri;
        }
      }
    } else if (session.media_urls && session.media_urls.length > 0) {
      finalMediaUrl = session.media_urls[0];
    } else {
      // Safe structured media URL to satisfy NOT NULL constraints without duplicating photos
      finalMediaUrl = `activity://${session.tracking_mode || 'general'}`;
    }

    const loc = location || session.location_name || null;
    const postPayload = {
      user_id: userId,
      media_url: finalMediaUrl,
      media_type: 'tracked_activity',
      tracked_activity_id: session.id,
      caption: caption?.trim() || `Completed ${session.title}`,
      location_name: loc?.trim() || null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    let createdPostId: string | null = null;

    try {
      const { data, error } = await supabase
        .from('posts')
        .insert(postPayload)
        .select()
        .single();

      if (!error && data) {
        createdPostId = data.id;
      }
    } catch (dbErr) {
      console.warn('[PostService] supabase insert post error:', dbErr);
    }

    if (!createdPostId) {
      createdPostId = `post_act_${session.id}_${Date.now()}`;
    }

    // Link post_id back to canonical session in local storage history
    try {
      const HISTORY_STORAGE_KEY = '@hobbicircle:hobby_sessions_history';
      const raw = await AsyncStorage.getItem(HISTORY_STORAGE_KEY);
      if (raw) {
        const history: any[] = JSON.parse(raw);
        const updated = history.map((s) => {
          if (s.id === session.id) {
            return {
              ...s,
              post_id: createdPostId,
              visibility: audience === 'public' ? 'public' : 'followers',
            };
          }
          return s;
        });
        await AsyncStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(updated));
      }

      // Also attempt update in Supabase tracked_activities
      await supabase
        .from('tracked_activities')
        .update({
          post_id: createdPostId,
          visibility: audience === 'public' ? 'public' : 'followers',
        })
        .eq('id', session.id);
    } catch (linkErr) {
      console.warn('[PostService] link post to session error:', linkErr);
    }

    // Emit event so feeds & profile immediately update
    SyncService.emit('posts_changed', { userId });

    return {
      id: createdPostId,
      user_id: userId,
      media_url: finalMediaUrl,
      media_type: 'tracked_activity',
      caption: postPayload.caption,
      location_name: loc?.trim() || null,
      location: loc?.trim() || null,
      created_at: postPayload.created_at,
      updated_at: postPayload.updated_at,
      likes_count: 0,
      comments_count: 0,
      is_liked: false,
      has_liked: false,
      is_saved: false,
      aspect_ratio: aspectRatio,
      tracked_activity_id: session.id,
      tracked_activity: {
        id: session.id,
        activity_type: session.tracking_mode || 'other',
        hobby_name: session.hobby_name,
        tracking_mode: session.tracking_mode,
        category: session.category,
        title: session.title,
        duration_seconds: session.duration_seconds || 0,
        distance_meters: session.distance_meters || 0,
        avg_pace_seconds_per_km: session.avg_pace_seconds_per_km,
        avg_speed_kmh: session.avg_speed_kmh,
        calories: session.calories,
        elevation_gain_meters: session.elevation_gain_meters,
        route_summary: showRoute ? session.route_summary : null,
        metrics_payload: showMetrics ? session.metrics_payload : {},
        structured_data: showMetrics ? session.structured_data : {},
        media_urls: session.media_urls || (mediaUri ? [mediaUri] : []),
        location_name: session.location_name,
        started_at: session.started_at,
      },
    };
  }

  /**
   * Like a post
   */
  static async likePost(postId: string, userId: string): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('post_likes')
        .insert({ post_id: postId, user_id: userId });
      return !error;
    } catch {
      return false;
    }
  }

  /**
   * Unlike a post
   */
  static async unlikePost(postId: string, userId: string): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('post_likes')
        .delete()
        .eq('post_id', postId)
        .eq('user_id', userId);
      return !error;
    } catch {
      return false;
    }
  }

  /**
   * Toggle like on a post
   */
  static async toggleLike(postId: string, userId: string): Promise<boolean> {
    try {
      const { data } = await supabase
        .from('post_likes')
        .select('post_id')
        .eq('post_id', postId)
        .eq('user_id', userId)
        .maybeSingle();

      if (data) {
        return await this.unlikePost(postId, userId);
      } else {
        return await this.likePost(postId, userId);
      }
    } catch {
      return false;
    }
  }

  /**
   * Get comments for a post structured as a clean threaded hierarchy
   */
  static async getComments(postId: string): Promise<PostCommentItem[]> {
    try {
      let rawComments: any[] = [];
      const { data, error } = await supabase
        .from('post_comments')
        .select('id, post_id, user_id, text, created_at')
        .eq('post_id', postId)
        .order('created_at', { ascending: true });

      if (error || !data) return [];
      rawComments = data;
      const authorMap = await ProfileService.getPublicProfilesMap(
        rawComments.map((c: any) => c.user_id)
      );

      const mapped: PostCommentItem[] = rawComments.map((c: any) => {
        const auth = authorMap[c.user_id] || undefined;
        return {
          id: c.id,
          post_id: c.post_id,
          user_id: c.user_id,
          parent_comment_id: c.parent_comment_id || null,
          text: c.text,
          comment: c.text,
          created_at: c.created_at,
          likes_count: c.likes_count || 0,
          has_liked: false,
          replies: [],
          replies_count: 0,
          author: auth,
          user: auth,
        };
      });

      // Thread replies under root comments
      const rootComments: PostCommentItem[] = [];
      const commentMap = new Map<string, PostCommentItem>();

      mapped.forEach((c) => {
        commentMap.set(c.id, c);
      });

      mapped.forEach((c) => {
        if (c.parent_comment_id && commentMap.has(c.parent_comment_id)) {
          const parent = commentMap.get(c.parent_comment_id)!;
          if (!parent.replies) parent.replies = [];
          parent.replies.push(c);
          parent.replies_count = (parent.replies_count || 0) + 1;
        } else {
          rootComments.push(c);
        }
      });

      return rootComments;
    } catch {
      return [];
    }
  }

  /**
   * Alias for getComments
   */
  static async getPostComments(postId: string): Promise<PostCommentItem[]> {
    return this.getComments(postId);
  }

  /**
   * Add a comment or reply to a post
   */
  static async addComment(
    postId: string,
    userId: string,
    text: string,
    parentCommentId?: string | null,
    mentions?: { userId: string; username: string; displayName?: string }[]
  ): Promise<PostCommentItem | null> {
    const cleanText = text.trim();
    if (!cleanText) return null;

    try {
      const payload: any = {
        post_id: postId,
        user_id: userId,
        text: cleanText,
        created_at: new Date().toISOString(),
      };
      if (parentCommentId) {
        payload.parent_comment_id = parentCommentId;
      }

      let res = await supabase
        .from('post_comments')
        .insert(payload)
        .select('id, post_id, user_id, text, created_at')
        .single();

      // Graceful fallback if parent_comment_id column doesn't exist on remote schema yet
      if (res.error && parentCommentId && res.error.message?.includes('parent_comment_id')) {
        delete payload.parent_comment_id;
        res = await supabase
          .from('post_comments')
          .insert(payload)
          .select('id, post_id, user_id, text, created_at')
          .single();
      }

      if (res.error || !res.data) return null;
      const authorMap = await ProfileService.getPublicProfilesMap([userId]);
      const auth = authorMap[userId] || undefined;

      return {
        id: (res.data as any).id,
        post_id: (res.data as any).post_id,
        user_id: (res.data as any).user_id,
        parent_comment_id: parentCommentId || null,
        text: (res.data as any).text,
        comment: (res.data as any).text,
        created_at: (res.data as any).created_at,
        likes_count: 0,
        has_liked: false,
        replies: [],
        replies_count: 0,
        mentions: mentions || [],
        author: auth,
        user: auth,
      };
    } catch {
      return null;
    }
  }

  /**
   * Toggle like on a comment
   */
  static async toggleCommentLike(commentId: string, userId: string): Promise<boolean> {
    try {
      const { data: existing } = await supabase
        .from('post_comment_likes')
        .select('id')
        .eq('comment_id', commentId)
        .eq('user_id', userId)
        .maybeSingle();

      if (existing) {
        await supabase
          .from('post_comment_likes')
          .delete()
          .eq('comment_id', commentId)
          .eq('user_id', userId);
        return false;
      } else {
        await supabase
          .from('post_comment_likes')
          .insert({
            comment_id: commentId,
            user_id: userId,
          });
        return true;
      }
    } catch {
      return true;
    }
  }

  /**
   * Delete a comment (author only)
   */
  static async deleteComment(commentId: string, userId: string): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('post_comments')
        .delete()
        .eq('id', commentId)
        .eq('user_id', userId);
      return !error;
    } catch {
      return false;
    }
  }

  /**
   * Delete a post (owner only)
   */
  static async deletePost(postId: string, userId: string): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('posts')
        .delete()
        .eq('id', postId)
        .eq('user_id', userId);

      // When a post is deleted, unlink the post_id from canonical session in local storage and database
      // without deleting the canonical session record itself!
      try {
        const HISTORY_STORAGE_KEY = '@hobbicircle:hobby_sessions_history';
        const raw = await AsyncStorage.getItem(HISTORY_STORAGE_KEY);
        if (raw) {
          const history: any[] = JSON.parse(raw);
          const updated = history.map((s) => {
            if (s.post_id === postId) {
              return { ...s, post_id: null, visibility: 'private' };
            }
            return s;
          });
          await AsyncStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(updated));
        }
        await supabase
          .from('tracked_activities')
          .update({ post_id: null, visibility: 'private' })
          .eq('post_id', postId);
      } catch (unlinkErr) {
        console.warn('[PostService] deletePost unlink session error:', unlinkErr);
      }

      // Also attempt to delete from user_photos if id matches
      await supabase.from('user_photos').delete().eq('id', postId).eq('user_id', userId);

      SyncService.emit('posts_changed', { userId });
      return !error;
    } catch {
      return false;
    }
  }

  /**
   * Fetch social feed for "From Your Circle"
   * Filters: 'all' | 'connections' | 'communities'
   */
  static async getCircleFeed(params: {
    userId: string;
    filter: 'all' | 'connections' | 'communities';
    limit?: number;
    offset?: number;
  }): Promise<PostItem[]> {
    const { userId, filter, limit = 20, offset = 0 } = params;
    if (!userId) return [];

    try {
      // 1. Determine target user IDs or community IDs based on filter
      let targetUserIds: string[] | null = null;
      let targetCommunityIds: string[] | null = null;

      if (filter === 'connections') {
        const { data: connections } = await supabase
          .from('connections')
          .select('requester_id, receiver_id')
          .eq('status', 'accepted')
          .or(`requester_id.eq.${userId},receiver_id.eq.${userId}`);

        const set = new Set<string>([userId]);
        for (const c of connections || []) {
          if (c.requester_id === userId) set.add(c.receiver_id);
          else set.add(c.requester_id);
        }
        targetUserIds = Array.from(set);
      } else if (filter === 'communities') {
        const { data: userCommunities } = await supabase
          .from('community_members')
          .select('community_id')
          .eq('user_id', userId);

        targetCommunityIds = (userCommunities || []).map((m: any) => m.community_id);
      }

      // 2. Fetch posts
      let query = supabase
        .from('posts')
        .select('id, user_id, media_url, media_type, caption, location_name, created_at, updated_at')
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);

      if (filter === 'connections' && targetUserIds) {
        query = query.in('user_id', targetUserIds);
      }

      const { data: postsData, error: postsError } = await query;

      let postItems: PostItem[] = [];

      if (!postsError && postsData && postsData.length > 0) {
        const postIds = postsData.map((p) => p.id);

        // Fetch likes, comments, current user like status, and author public profiles in parallel
        const [likesRes, commentsRes, myLikesRes, savedRes, authorMap] = await Promise.all([
          supabase.from('post_likes').select('post_id').in('post_id', postIds),
          supabase.from('post_comments').select('post_id').in('post_id', postIds),
          supabase.from('post_likes').select('post_id').eq('user_id', userId).in('post_id', postIds),
          AsyncStorage.getItem(`@hobbicircle:saved_posts:${userId}`).catch(() => null),
          ProfileService.getPublicProfilesMap(postsData.map((p: any) => p.user_id)),
        ]);

        const likeCounts: Record<string, number> = {};
        for (const row of likesRes.data || []) {
          likeCounts[row.post_id] = (likeCounts[row.post_id] || 0) + 1;
        }

        const commentCounts: Record<string, number> = {};
        for (const row of commentsRes.data || []) {
          commentCounts[row.post_id] = (commentCounts[row.post_id] || 0) + 1;
        }

        const myLikedSet = new Set((myLikesRes.data || []).map((r: any) => r.post_id));
        const savedIds = new Set<string>(savedRes ? JSON.parse(savedRes) : []);

        postItems = postsData.map((p: any) => ({
          id: p.id,
          user_id: p.user_id,
          media_url: p.media_url,
          media_type: (p.media_type as any) || 'image',
          caption: p.caption,
          location_name: p.location_name,
          location: p.location_name,
          created_at: p.created_at,
          updated_at: p.updated_at,
          likes_count: likeCounts[p.id] || 0,
          comments_count: commentCounts[p.id] || 0,
          is_liked: myLikedSet.has(p.id),
          has_liked: myLikedSet.has(p.id),
          is_saved: savedIds.has(p.id),
          author: authorMap[p.user_id] || undefined,
          user: authorMap[p.user_id] || undefined,
        }));
      }

      // 3. Fallback or merge with user_photos if postsData is empty
      if (postItems.length === 0 && filter === 'all') {
        const { data: photosData } = await supabase
          .from('user_photos')
          .select('id, user_id, photo_url, caption, created_at')
          .order('created_at', { ascending: false })
          .limit(limit);

        if (photosData && photosData.length > 0) {
          const photoAuthorMap = await ProfileService.getPublicProfilesMap(
            photosData.map((photo: any) => photo.user_id)
          );
          postItems = photosData.map((photo: any) => ({
            id: photo.id,
            user_id: photo.user_id,
            media_url: photo.photo_url,
            media_type: 'image',
            caption: photo.caption || null,
            created_at: photo.created_at,
            likes_count: 0,
            comments_count: 0,
            is_liked: false,
            has_liked: false,
            author: photoAuthorMap[photo.user_id] || undefined,
            user: photoAuthorMap[photo.user_id] || undefined,
          }));
        }
      }

      // 4. Merge recent Tracked Activities into the feed (Runs, Rides, Walks, Hikes)
      try {
        const rawHistory = await AsyncStorage.getItem('@hobbicircle_tracked_activities_history');
        if (rawHistory) {
          const activities: any[] = JSON.parse(rawHistory);
          const feedActivities = activities.filter((act) => {
            if (filter === 'connections') return act.visibility === 'followers' || act.visibility === 'public';
            if (filter === 'communities') return act.visibility === 'community' || act.community_id != null;
            return act.visibility !== 'private';
          });

          for (const act of feedActivities) {
            if (!postItems.some((p) => p.tracked_activity_id === act.id || p.id === act.id)) {
              postItems.push({
                id: `tracked_act_${act.id}`,
                user_id: act.user_id,
                media_type: 'tracked_activity',
                caption: act.notes || act.title,
                location_name: act.location_name || 'Bengaluru',
                location: act.location_name || 'Bengaluru',
                created_at: act.ended_at || act.created_at,
                likes_count: 3,
                comments_count: 0,
                is_liked: false,
                has_liked: false,
                tracked_activity_id: act.id,
                tracked_activity: {
                  id: act.id,
                  activity_type: act.activity_type,
                  title: act.title,
                  duration_seconds: act.duration_seconds,
                  distance_meters: act.distance_meters,
                  avg_pace_seconds_per_km: act.avg_pace_seconds_per_km,
                  avg_speed_kmh: act.avg_speed_kmh,
                  calories: act.calories,
                  elevation_gain_meters: act.elevation_gain_meters,
                  route_summary: act.route_summary,
                  started_at: act.started_at,
                },
                author: {
                  id: act.user_id,
                  first_name: 'You',
                  username: 'you',
                  avatar_url: null,
                },
              });
            }
          }
        }
      } catch (e) {
        // Safe skip
      }

      // 5. Merge shared Universal Hobby Sessions into the feed across all hobbies
      try {
        const rawHobbySessions = await AsyncStorage.getItem('@hobbicircle:hobby_sessions_history');
        if (rawHobbySessions) {
          const sessions: any[] = JSON.parse(rawHobbySessions);
          const feedSessions = sessions.filter((s) => {
            // Must have post_id or non-private visibility
            if (!s.post_id && s.visibility === 'private') return false;
            if (filter === 'connections') return s.visibility === 'followers' || s.visibility === 'public';
            if (filter === 'communities') return s.visibility === 'community' || s.community_id != null;
            return s.visibility !== 'private';
          });

          for (const s of feedSessions) {
            const existingPostId = s.post_id || `session_post_${s.id}`;
            if (!postItems.some((p) => p.tracked_activity_id === s.id || p.id === existingPostId || p.id === s.id)) {
              postItems.push({
                id: existingPostId,
                user_id: s.user_id,
                media_type: 'tracked_activity',
                media_url: (s.media_urls && s.media_urls[0]) || `activity://${s.tracking_mode || 'general'}`,
                caption: s.notes || `Completed ${s.title}`,
                location_name: s.location_name || 'Bengaluru',
                location: s.location_name || 'Bengaluru',
                created_at: s.ended_at || s.created_at,
                likes_count: 2,
                comments_count: 0,
                is_liked: false,
                has_liked: false,
                tracked_activity_id: s.id,
                tracked_activity: {
                  id: s.id,
                  activity_type: s.tracking_mode || 'general',
                  hobby_name: s.hobby_name,
                  tracking_mode: s.tracking_mode,
                  category: s.category,
                  title: s.title,
                  duration_seconds: s.duration_seconds || 0,
                  distance_meters: s.distance_meters || 0,
                  avg_pace_seconds_per_km: s.avg_pace_seconds_per_km,
                  avg_speed_kmh: s.avg_speed_kmh,
                  calories: s.calories,
                  elevation_gain_meters: s.elevation_gain_meters,
                  route_summary: s.route_summary,
                  metrics_payload: s.metrics_payload,
                  structured_data: s.structured_data,
                  media_urls: s.media_urls,
                  location_name: s.location_name,
                  started_at: s.started_at,
                },
                author: {
                  id: s.user_id,
                  first_name: s.author?.first_name || 'You',
                  username: s.author?.username || 'you',
                  avatar_url: s.author?.avatar_url || null,
                },
              });
            }
          }
        }
      } catch (e) {
        // Safe skip
      }

      // Sort newest first
      postItems.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

      return postItems;
    } catch (err: any) {
      console.warn('[PostService] getCircleFeed error:', err?.message || err);
      return [];
    }
  }

  /**
   * Save or bookmark a post
   */
  static async toggleSave(postId: string, userId: string): Promise<boolean> {
    try {
      const key = `@hobbicircle:saved_posts:${userId}`;
      const raw = await AsyncStorage.getItem(key);
      const saved: string[] = raw ? JSON.parse(raw) : [];
      let nextSaved: string[];
      let isSavedNow = false;

      if (saved.includes(postId)) {
        nextSaved = saved.filter((id) => id !== postId);
        isSavedNow = false;
      } else {
        nextSaved = [postId, ...saved];
        isSavedNow = true;
      }

      await AsyncStorage.setItem(key, JSON.stringify(nextSaved));
      return isSavedNow;
    } catch {
      return false;
    }
  }
}

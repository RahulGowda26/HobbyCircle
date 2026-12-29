'use server';

import { revalidatePath } from 'next/cache';
import { assertAdminPermission } from '../../lib/auth/guards';
import { createClient } from '../../lib/supabase/server';

export interface ContentActionState {
  success: boolean;
  message?: string;
  error?: string;
}

/**
 * Server Action: Moderate a Post (approve, hide, remove, restore, feature, unfeature)
 */
export async function moderatePostAction(
  postId: string,
  action: 'approve' | 'hide' | 'remove' | 'restore' | 'feature' | 'unfeature',
  reason?: string,
  linkPenalty = false
): Promise<ContentActionState> {
  try {
    if (!postId) {
      return { success: false, error: 'Post ID is required.' };
    }

    // Permission check
    const requiredPermission =
      action === 'restore'
        ? 'content.restore'
        : action === 'remove'
        ? 'content.delete'
        : action === 'feature' || action === 'unfeature'
        ? 'content.publish'
        : 'content.moderate';

    await assertAdminPermission(requiredPermission);

    const supabase = await createClient();
    const { data, error } = await supabase.rpc('foray_admin_moderate_post', {
      p_post_id: postId,
      p_action: action,
      p_reason: reason?.trim() || null,
      p_link_penalty: Boolean(linkPenalty),
    });

    if (error) {
      console.error('[Action] Moderate Post error:', error);
      return { success: false, error: error.message };
    }

    revalidatePath('/content');
    revalidatePath(`/content/posts/${postId}`);
    revalidatePath('/');

    return {
      success: true,
      message: `Post successfully updated: ${action.toUpperCase()}`,
    };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to moderate post.' };
  }
}

/**
 * Server Action: Moderate a Comment (hide, restore, remove)
 */
export async function moderateCommentAction(
  commentId: string,
  action: 'hide' | 'restore' | 'remove',
  reason?: string
): Promise<ContentActionState> {
  try {
    if (!commentId) {
      return { success: false, error: 'Comment ID is required.' };
    }

    const requiredPermission =
      action === 'restore'
        ? 'content.restore'
        : action === 'remove'
        ? 'content.delete'
        : 'content.moderate';

    await assertAdminPermission(requiredPermission);

    const supabase = await createClient();
    const { data, error } = await supabase.rpc('foray_admin_moderate_comment', {
      p_comment_id: commentId,
      p_action: action,
      p_reason: reason?.trim() || null,
    });

    if (error) {
      console.error('[Action] Moderate Comment error:', error);
      return { success: false, error: error.message };
    }

    revalidatePath('/content');
    revalidatePath('/');

    return {
      success: true,
      message: `Comment successfully updated: ${action.toUpperCase()}`,
    };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to moderate comment.' };
  }
}

/**
 * Server Action: Moderate a Story (hide, restore, remove)
 */
export async function moderateStoryAction(
  storyId: string,
  action: 'hide' | 'restore' | 'remove',
  reason?: string
): Promise<ContentActionState> {
  try {
    if (!storyId) {
      return { success: false, error: 'Story ID is required.' };
    }

    const requiredPermission =
      action === 'restore'
        ? 'content.restore'
        : action === 'remove'
        ? 'content.delete'
        : 'content.moderate';

    await assertAdminPermission(requiredPermission);

    const supabase = await createClient();
    const { data, error } = await supabase.rpc('foray_admin_moderate_story', {
      p_story_id: storyId,
      p_action: action,
      p_reason: reason?.trim() || null,
    });

    if (error) {
      console.error('[Action] Moderate Story error:', error);
      return { success: false, error: error.message };
    }

    revalidatePath('/content');
    revalidatePath('/');

    return {
      success: true,
      message: `Story successfully updated: ${action.toUpperCase()}`,
    };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to moderate story.' };
  }
}

/**
 * Server Action: Resolve or Dismiss a Content Report
 */
export async function resolveContentReportAction(
  reportId: string,
  status: 'investigating' | 'resolved' | 'dismissed' | 'escalated',
  resolutionNotes?: string,
  actionTaken?: string
): Promise<ContentActionState> {
  try {
    if (!reportId) {
      return { success: false, error: 'Report ID is required.' };
    }

    await assertAdminPermission('content.moderate');

    const supabase = await createClient();
    const { data, error } = await supabase.rpc('foray_admin_resolve_content_report', {
      p_report_id: reportId,
      p_status: status,
      p_resolution_notes: resolutionNotes?.trim() || null,
      p_action_taken: actionTaken?.trim() || null,
    });

    if (error) {
      console.error('[Action] Resolve Content Report error:', error);
      return { success: false, error: error.message };
    }

    revalidatePath('/content');
    revalidatePath('/');

    return {
      success: true,
      message: `Report marked as ${status.toUpperCase()}.`,
    };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to update report status.' };
  }
}

/**
 * Server Action: Save Announcement (Create or Update)
 */
export async function saveAnnouncementAction(params: {
  id?: string;
  title: string;
  content: string;
  targetAudience?: string;
  isActive?: boolean;
  pinned?: boolean;
  sortOrder?: number;
}): Promise<ContentActionState> {
  try {
    if (!params.title?.trim() || !params.content?.trim()) {
      return { success: false, error: 'Title and content body are required.' };
    }

    await assertAdminPermission('announcements.manage');

    const supabase = await createClient();
    const { data, error } = await supabase.rpc('foray_admin_save_announcement', {
      p_id: params.id || null,
      p_title: params.title.trim(),
      p_description: params.content.trim(),
      p_target_audience: params.targetAudience || 'all',
      p_is_active: params.isActive !== undefined ? params.isActive : true,
      p_pinned: params.pinned !== undefined ? params.pinned : false,
      p_sort_order: params.sortOrder || 0,
    });

    if (error) {
      console.error('[Action] Save Announcement error:', error);
      return { success: false, error: error.message };
    }

    revalidatePath('/content');
    revalidatePath('/');

    return {
      success: true,
      message: params.id ? 'Announcement updated successfully.' : 'Announcement published successfully.',
    };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to save announcement.' };
  }
}

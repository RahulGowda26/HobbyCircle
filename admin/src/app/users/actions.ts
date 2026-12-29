'use server';

import { revalidatePath } from 'next/cache';
import { assertAdminPermission } from '../../lib/auth/guards';
import { createClient } from '../../lib/supabase/server';

export interface ActionState {
  success: boolean;
  message?: string;
  error?: string;
}

/**
 * Server Action: Suspend User Account
 */
export async function suspendUserAction(
  userId: string,
  reason: string,
  durationDays: number | null
): Promise<ActionState> {
  try {
    if (!userId || !reason?.trim()) {
      return { success: false, error: 'User ID and suspension reason are required.' };
    }

    // Server-side permission assertion
    await assertAdminPermission('users.suspend');

    const supabase = await createClient();
    const { data, error } = await supabase.rpc('foray_admin_suspend_user', {
      p_user_id: userId,
      p_reason: reason.trim(),
      p_duration_days: durationDays && durationDays > 0 ? durationDays : null,
    });

    if (error) {
      console.error('[Action] Suspend User error:', error.code || error.message);
      return { success: false, error: 'Unable to suspend account. Check permissions and try again.' };
    }

    revalidatePath(`/users/${userId}`);
    revalidatePath('/users');
    revalidatePath('/admin-settings');
    revalidatePath('/');

    return {
      success: true,
      message: `Account successfully suspended${
        durationDays ? ` for ${durationDays} days.` : ' indefinitely.'
      }`,
    };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to suspend account.' };
  }
}

/**
 * Server Action: Reactivate User Account
 */
export async function reactivateUserAction(
  userId: string,
  reason: string
): Promise<ActionState> {
  try {
    if (!userId || !reason?.trim()) {
      return { success: false, error: 'User ID and reactivation reason are required.' };
    }

    // Server-side permission assertion
    await assertAdminPermission('users.reactivate');

    const supabase = await createClient();
    const { data, error } = await supabase.rpc('foray_admin_reactivate_user', {
      p_user_id: userId,
      p_reason: reason.trim(),
    });

    if (error) {
      console.error('[Action] Reactivate User error:', error.code || error.message);
      return { success: false, error: 'Unable to reactivate account. Check permissions and try again.' };
    }

    revalidatePath(`/users/${userId}`);
    revalidatePath('/users');
    revalidatePath('/admin-settings');
    revalidatePath('/');

    return { success: true, message: 'Account successfully reactivated.' };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to reactivate account.' };
  }
}

/**
 * Server Action: Restrict User Account (Feature-level restriction)
 */
export async function restrictUserAction(
  userId: string,
  restrictionType: string,
  reason: string,
  durationDays: number = 7
): Promise<ActionState> {
  try {
    if (!userId || !restrictionType || !reason?.trim()) {
      return { success: false, error: 'All fields are required to apply restriction.' };
    }

    await assertAdminPermission('users.restrict');

    const supabase = await createClient();
    const { data, error } = await supabase.rpc('foray_admin_restrict_user', {
      p_user_id: userId,
      p_restriction_type: restrictionType,
      p_reason: reason.trim(),
      p_duration_days: durationDays || 7,
    });

    if (error) {
      console.error('[Action] Restrict User error:', error);
      return { success: false, error: error.message };
    }

    revalidatePath(`/users/${userId}`);
    revalidatePath('/users');
    revalidatePath('/');

    return {
      success: true,
      message: `Restriction '${restrictionType}' applied for ${durationDays} days.`,
    };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to restrict account.' };
  }
}

/**
 * Server Action: Lift Feature Restriction
 */
export async function liftRestrictionAction(
  restrictionId: string,
  reason: string,
  userId: string
): Promise<ActionState> {
  try {
    if (!restrictionId || !reason?.trim()) {
      return { success: false, error: 'Restriction ID and justification reason are required.' };
    }

    await assertAdminPermission('users.restrict');

    const supabase = await createClient();
    const { data, error } = await supabase.rpc('foray_admin_lift_restriction', {
      p_restriction_id: restrictionId,
      p_reason: reason.trim(),
    });

    if (error) {
      console.error('[Action] Lift Restriction error:', error);
      return { success: false, error: error.message };
    }

    revalidatePath(`/users/${userId}`);
    revalidatePath('/users');

    return { success: true, message: 'Restriction lifted successfully.' };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to lift restriction.' };
  }
}

/**
 * Server Action: Add Administrative Internal Note
 */
export async function addUserNoteAction(
  userId: string,
  noteText: string
): Promise<ActionState> {
  try {
    if (!userId || !noteText?.trim()) {
      return { success: false, error: 'User ID and note content are required.' };
    }

    await assertAdminPermission('users.read');

    const supabase = await createClient();
    const { data, error } = await supabase.rpc('foray_admin_add_user_note', {
      p_user_id: userId,
      p_note: noteText.trim(),
    });

    if (error) {
      console.error('[Action] Add Note error:', error);
      return { success: false, error: error.message };
    }

    revalidatePath(`/users/${userId}`);

    return { success: true, message: 'Internal administrator note saved.' };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to add note.' };
  }
}

/**
 * Server Action: Resolve Moderation Report
 */
export async function resolveReportAction(
  reportId: string,
  newStatus: string,
  resolutionNotes: string,
  actionTaken: string,
  userId: string
): Promise<ActionState> {
  try {
    if (!reportId || !newStatus) {
      return { success: false, error: 'Report ID and new status are required.' };
    }

    await assertAdminPermission('trust_safety.cases_manage');

    const supabase = await createClient();
    const { data, error } = await supabase.rpc('foray_admin_resolve_report', {
      p_report_id: reportId,
      p_new_status: newStatus,
      p_resolution_notes: resolutionNotes?.trim() || '',
      p_action_taken: actionTaken || null,
    });

    if (error) {
      console.error('[Action] Resolve Report error:', error);
      return { success: false, error: error.message };
    }

    revalidatePath(`/users/${userId}`);

    return { success: true, message: `Report marked as '${newStatus}'.` };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to resolve report.' };
  }
}


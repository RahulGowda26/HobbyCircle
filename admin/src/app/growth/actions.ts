'use server';

import { revalidatePath } from 'next/cache';
import { assertAdminPermission } from '../../lib/auth/guards';
import { createClient } from '../../lib/supabase/server';

export interface GrowthActionState {
  success: boolean;
  message?: string;
  error?: string;
  data?: any;
}

/**
 * Server Action: List app experience configurations
 */
export async function listAppConfigsAction(
  scope = 'all',
  environment = 'all',
  limit = 20,
  offset = 0
): Promise<GrowthActionState> {
  try {
    await assertAdminPermission('growth.read');
    const supabase = await createClient();

    const { data, error } = await supabase.rpc('foray_admin_list_app_configs', {
      p_scope: scope,
      p_environment: environment,
      p_limit: limit,
      p_offset: offset,
    });

    if (error) {
      console.error('[Action] listAppConfigsAction error:', error);
      return { success: false, error: error.message };
    }

    return {
      success: true,
      data,
    };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to list app configurations.' };
  }
}

/**
 * Server Action: Get single app experience configuration
 */
export async function getAppConfigAction(configId: string): Promise<GrowthActionState> {
  try {
    if (!configId) return { success: false, error: 'Config ID is required.' };
    await assertAdminPermission('growth.read');
    const supabase = await createClient();

    const { data, error } = await supabase.rpc('foray_admin_get_app_config', {
      p_config_id: configId,
    });

    if (error) {
      console.error('[Action] getAppConfigAction error:', error);
      return { success: false, error: error.message };
    }

    return {
      success: true,
      data,
    };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to fetch app configuration.' };
  }
}

/**
 * Server Action: Save configuration draft
 */
export async function saveConfigDraftAction(params: {
  id?: string;
  scope?: string;
  environment?: string;
  title: string;
  description?: string;
  configData: Record<string, any>;
}): Promise<GrowthActionState> {
  try {
    await assertAdminPermission('growth.draft');
    const supabase = await createClient();

    const { data, error } = await supabase.rpc('foray_admin_save_app_config_draft', {
      p_id: params.id || null,
      p_scope: params.scope || 'home_screen',
      p_environment: params.environment || 'dev',
      p_title: params.title || 'Experience Draft',
      p_description: params.description || null,
      p_config_data: params.configData,
    });

    if (error) {
      console.error('[Action] saveConfigDraftAction error:', error);
      return { success: false, error: error.message };
    }

    revalidatePath('/growth');
    return {
      success: true,
      message: `Draft v${data.version} saved successfully.`,
      data,
    };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to save configuration draft.' };
  }
}

/**
 * Server Action: Publish configuration to live environment
 */
export async function publishConfigAction(
  configId: string,
  reason?: string
): Promise<GrowthActionState> {
  try {
    if (!configId) return { success: false, error: 'Config ID is required.' };
    await assertAdminPermission('growth.publish');
    const supabase = await createClient();

    const { data, error } = await supabase.rpc('foray_admin_publish_app_config', {
      p_config_id: configId,
      p_reason: reason?.trim() || 'Admin published experience configuration',
    });

    if (error) {
      console.error('[Action] publishConfigAction error:', error);
      return { success: false, error: error.message };
    }

    revalidatePath('/growth');
    return {
      success: true,
      message: `Configuration v${data.version} published to ${data.environment.toUpperCase()} successfully.`,
      data,
    };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to publish configuration.' };
  }
}

/**
 * Server Action: Rollback configuration to historical version
 */
export async function rollbackConfigAction(
  scope: string,
  targetVersion: number,
  environment = 'dev',
  reason?: string
): Promise<GrowthActionState> {
  try {
    if (!scope || !targetVersion) {
      return { success: false, error: 'Scope and target version are required.' };
    }

    await assertAdminPermission('growth.rollback');
    const supabase = await createClient();

    const { data, error } = await supabase.rpc('foray_admin_rollback_app_config', {
      p_scope: scope,
      p_target_version: targetVersion,
      p_environment: environment,
      p_reason: reason?.trim() || `Admin rollback to v${targetVersion}`,
    });

    if (error) {
      console.error('[Action] rollbackConfigAction error:', error);
      return { success: false, error: error.message };
    }

    revalidatePath('/growth');
    return {
      success: true,
      message: `Rollback successful: v${data.rolled_back_from_version || data.restored_from_version} restored as new active v${data.new_version} in ${environment.toUpperCase()}.`,
      data,
    };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to rollback configuration.' };
  }
}


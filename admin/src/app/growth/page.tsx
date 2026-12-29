import React from 'react';
import { requireAdminPermission } from '../../lib/auth/guards';
import { createClient } from '../../lib/supabase/server';
import { VisualAppBuilder } from './components/VisualAppBuilder';
import type { VersionRecord } from './components/VersionHistoryDrawer';

export const metadata = {
  title: 'Growth & Experience | FORAY Control',
  description: 'Remotely configure mobile app screens, sections, banners, and spotlight features.',
};

export default async function GrowthPage() {
  await requireAdminPermission('growth.read');
  const supabase = await createClient();

  // 1. Fetch available configuration versions for home_screen scope
  const { data: listData, error: listError } = await supabase.rpc(
    'foray_admin_list_app_configs',
    {
      p_scope: 'home_screen',
      p_environment: 'all',
      p_limit: 30,
      p_offset: 0,
    }
  );

  const versions: VersionRecord[] = Array.isArray(listData?.configs)
    ? (listData.configs as VersionRecord[])
    : [];

  // Find latest active or draft config
  const activeOrLatest =
    versions.find((v) => v.status === 'published' && v.environment === 'dev') ||
    versions.find((v) => v.status === 'draft') ||
    versions[0];

  let initialConfig: any = null;

  if (activeOrLatest?.id) {
    const { data: detailData } = await supabase.rpc('foray_admin_get_app_config', {
      p_config_id: activeOrLatest.id,
    });

    if (detailData?.config) {
      const cfg = detailData.config;
      initialConfig = {
        id: cfg.id,
        scope: cfg.scope,
        environment: cfg.environment,
        version: cfg.version,
        title: cfg.title,
        description: cfg.description,
        status: cfg.status,
        sections: cfg.config_data?.sections || [],
        banners: cfg.config_data?.banners || [],
        theme_overrides: cfg.config_data?.theme_overrides || {},
      };
    }
  }

  // Safe fallback if database table has no records yet
  if (!initialConfig) {
    initialConfig = {
      scope: 'home_screen',
      environment: 'dev',
      version: 1,
      title: 'Canonical Home Experience',
      description: 'Default 11-section mobile layout',
      status: 'published',
      sections: [
        { id: 'sec_header', type: 'header', title: 'Header & Profile', enabled: true, order: 1 },
        { id: 'sec_search_bar', type: 'search_bar', title: 'Global Search', enabled: true, order: 2 },
        { id: 'sec_quick_access', type: 'quick_access', title: 'Quick Access', enabled: true, order: 3 },
        { id: 'sec_spotlight_carousel', type: 'spotlight_carousel', title: 'In the Spotlight', enabled: true, order: 4 },
        { id: 'sec_your_plans', type: 'your_plans', title: 'Your Plans', enabled: true, order: 5 },
        { id: 'sec_made_for_you', type: 'made_for_you', title: 'Made for You', enabled: true, order: 6 },
        { id: 'sec_map_preview', type: 'map_preview', title: 'Nearby Radar', enabled: true, order: 7 },
        { id: 'sec_people_cards', type: 'people_cards', title: 'People Suggestions', enabled: true, order: 8 },
        { id: 'sec_joined_communities', type: 'joined_communities', title: 'Communities', enabled: true, order: 9 },
        { id: 'sec_social_feed', type: 'social_feed', title: 'Circle Social Feed', enabled: true, order: 10 },
        { id: 'sec_closing_banner', type: 'closing_banner', title: 'Closing Banner', enabled: true, order: 11 },
      ],
      banners: [],
      theme_overrides: {},
    };
  }

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <VisualAppBuilder initialConfig={initialConfig} versionsList={versions} />
    </div>
  );
}

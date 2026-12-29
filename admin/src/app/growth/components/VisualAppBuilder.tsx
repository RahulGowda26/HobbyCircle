'use client';

import React, { useState, useTransition } from 'react';
import {
  Save,
  Send,
  History,
  Eye,
  EyeOff,
  ChevronUp,
  ChevronDown,
  Plus,
  Trash2,
  Sparkles,
  Sliders,
  Smartphone,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Layers,
  ArrowUpDown,
  RotateCcw,
} from 'lucide-react';
import { MobileDevicePreview, type MobileSectionItem } from './MobileDevicePreview';
import { VersionHistoryDrawer, type VersionRecord } from './VersionHistoryDrawer';
import { saveConfigDraftAction, publishConfigAction } from '../actions';

interface VisualAppBuilderProps {
  initialConfig: {
    id?: string;
    scope: string;
    environment: string;
    version: number;
    title: string;
    description?: string;
    status: 'draft' | 'published' | 'superseded' | 'archived';
    sections: MobileSectionItem[];
    banners?: any[];
    theme_overrides?: Record<string, any>;
  };
  versionsList: VersionRecord[];
}

export function VisualAppBuilder({ initialConfig, versionsList }: VisualAppBuilderProps) {
  const [configId, setConfigId] = useState<string | undefined>(initialConfig.id);
  const [scope, setScope] = useState(initialConfig.scope || 'home_screen');
  const [environment, setEnvironment] = useState<'dev' | 'staging' | 'production'>(
    (initialConfig.environment as any) || 'dev'
  );
  const [version, setVersion] = useState(initialConfig.version || 1);
  const [status, setStatus] = useState(initialConfig.status || 'published');
  const [title, setTitle] = useState(initialConfig.title || 'Dynamic Home Experience');
  const [description, setDescription] = useState(initialConfig.description || '');

  // Sections State
  const [sections, setSections] = useState<MobileSectionItem[]>(
    initialConfig.sections && initialConfig.sections.length > 0
      ? initialConfig.sections
      : []
  );

  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(
    sections[0]?.id || null
  );

  // Unsaved changes state
  const [isDirty, setIsDirty] = useState(false);

  // Version History Drawer
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);

  // Publish Modal State
  const [isPublishModalOpen, setIsPublishModalOpen] = useState(false);
  const [publishReason, setPublishReason] = useState('');

  // Async States
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const selectedSection = sections.find((s) => s.id === selectedSectionId) || null;

  // Move Section Up/Down
  const moveSection = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= sections.length) return;

    const newSections = [...sections];
    const temp = newSections[index];
    newSections[index] = newSections[targetIndex];
    newSections[targetIndex] = temp;

    // Recompute orders
    newSections.forEach((s, idx) => {
      s.order = idx + 1;
    });

    setSections(newSections);
    setIsDirty(true);
  };

  // Toggle Visibility
  const toggleVisibility = (id: string) => {
    setSections((prev) =>
      prev.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s))
    );
    setIsDirty(true);
  };

  // Update Selected Section Attributes
  const updateSelectedSection = (updates: Partial<MobileSectionItem>) => {
    if (!selectedSectionId) return;
    setSections((prev) =>
      prev.map((s) => (s.id === selectedSectionId ? { ...s, ...updates } : s))
    );
    setIsDirty(true);
  };

  // Update Section Config attributes
  const updateSelectedConfig = (key: string, value: any) => {
    if (!selectedSectionId) return;
    setSections((prev) =>
      prev.map((s) =>
        s.id === selectedSectionId
          ? {
              ...s,
              config: {
                ...(s.config || {}),
                [key]: value,
              },
            }
          : s
      )
    );
    setIsDirty(true);
  };

  // Update Section Targeting
  const updateSelectedTargeting = (key: string, value: any) => {
    if (!selectedSectionId) return;
    setSections((prev) =>
      prev.map((s) =>
        s.id === selectedSectionId
          ? {
              ...s,
              targeting: {
                ...(s.targeting || {}),
                [key]: value,
              },
            }
          : s
      )
    );
    setIsDirty(true);
  };

  // Add Custom Promotional Banner Section
  const handleAddCustomBanner = () => {
    const newId = `sec_custom_banner_${Date.now()}`;
    const newSection: MobileSectionItem = {
      id: newId,
      type: 'custom_banner',
      title: 'Weekend Tournament Promo',
      subtitle: 'Join the weekend open tournament and win exclusive club gear.',
      enabled: true,
      order: sections.length + 1,
      config: {
        action_label: 'Register Now',
        action_url: 'https://hobbicircle.com',
        background_color: '#1C2634',
      },
      targeting: {
        audience: 'all',
        min_app_version: '1.0.0',
      },
    };

    setSections([...sections, newSection]);
    setSelectedSectionId(newId);
    setIsDirty(true);
  };

  // Delete Section
  const handleDeleteSection = (id: string) => {
    const filtered = sections.filter((s) => s.id !== id);
    filtered.forEach((s, idx) => {
      s.order = idx + 1;
    });
    setSections(filtered);
    if (selectedSectionId === id) {
      setSelectedSectionId(filtered[0]?.id || null);
    }
    setIsDirty(true);
  };

  // Save Draft Action
  const handleSaveDraft = () => {
    setFeedback(null);
    startTransition(async () => {
      try {
        const payload = {
          sections,
          banners: initialConfig.banners || [],
          theme_overrides: initialConfig.theme_overrides || {},
        };

        const res = await saveConfigDraftAction({
          id: status === 'draft' ? configId : undefined,
          scope,
          environment,
          title,
          description,
          configData: payload,
        });

        if (!res.success) {
          setFeedback({ type: 'error', message: res.error || 'Failed to save draft.' });
        } else {
          setConfigId(res.data.config_id);
          setVersion(res.data.version);
          setStatus('draft');
          setIsDirty(false);
          setFeedback({
            type: 'success',
            message: `Draft v${res.data.version} saved successfully.`,
          });
        }
      } catch (err: any) {
        setFeedback({ type: 'error', message: err.message || 'Draft save failed.' });
      }
    });
  };

  // Publish Action
  const handlePublish = () => {
    setIsPublishModalOpen(true);
  };

  const handleConfirmPublish = () => {
    setFeedback(null);

    startTransition(async () => {
      try {
        let targetConfigId = configId;
        let publishedVersion = version;

        // If there are unsaved changes OR we are publishing from an already published/superseded configuration,
        // we MUST first save a draft with the exact current in-memory layout payload.
        if (isDirty || status !== 'draft' || !targetConfigId) {
          const payload = {
            sections,
            banners: initialConfig.banners || [],
            theme_overrides: initialConfig.theme_overrides || {},
          };

          const draftRes = await saveConfigDraftAction({
            id: status === 'draft' ? configId : undefined,
            scope,
            environment,
            title: title || 'Updated Experience Layout',
            description: publishReason.trim() || description || 'Draft created for publish',
            configData: payload,
          });

          if (!draftRes.success) {
            setFeedback({
              type: 'error',
              message: draftRes.error || 'Failed to save configuration draft before publishing.',
            });
            return;
          }

          targetConfigId = draftRes.data.config_id;
          publishedVersion = draftRes.data.version;
          setConfigId(targetConfigId);
          setVersion(publishedVersion);
        }

        if (!targetConfigId) {
          setFeedback({ type: 'error', message: 'Unable to identify configuration ID to publish.' });
          return;
        }

        const res = await publishConfigAction(targetConfigId, publishReason);
        if (!res.success) {
          setFeedback({ type: 'error', message: res.error || 'Publish failed.' });
        } else {
          const finalVersion = res.data?.version || publishedVersion;
          setStatus('published');
          setVersion(finalVersion);
          setIsDirty(false);
          setIsPublishModalOpen(false);
          setPublishReason('');
          setFeedback({
            type: 'success',
            message: `Configuration v${finalVersion} is now LIVE for all mobile clients in ${environment.toUpperCase()}!`,
          });
        }
      } catch (err: any) {
        setFeedback({ type: 'error', message: err.message || 'Publish failed unexpectedly.' });
      }
    });
  };

  return (
    <div className="flex flex-col h-full space-y-4">
      {/* Top Action & Governance Bar */}
      <div className="bg-[#141C25] p-4 rounded-2xl border border-[#25313D] flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#D7A75C]/15 flex items-center justify-center text-[#D7A75C] border border-[#D7A75C]/30 shadow-inner">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold text-white tracking-wide">
                Visual Experience Builder
              </h1>
              <span
                className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-full ${
                  status === 'published'
                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                    : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                }`}
              >
                {status === 'published' ? `LIVE v${version}` : `DRAFT v${version}`}
              </span>
              {isDirty && (
                <span className="text-[10px] font-medium text-amber-300 bg-amber-400/10 px-2 py-0.5 rounded border border-amber-400/20 animate-pulse">
                  Unsaved Changes
                </span>
              )}
            </div>
            <p className="text-xs text-gray-400">
              Directly orchestrate home screen sections, spotlights, and banners for HobbyCircle.
            </p>
          </div>
        </div>

        {/* Controls: Environment, Save Draft, Publish, History */}
        <div className="flex items-center gap-2.5">
          {/* Environment Switcher */}
          <div className="flex items-center bg-[#0E141C] p-1 rounded-xl border border-[#25313D]">
            {(['dev', 'staging', 'production'] as const).map((env) => (
              <button
                key={env}
                onClick={() => {
                  setEnvironment(env);
                  setIsDirty(true);
                }}
                className={`px-3 py-1 text-xs font-semibold uppercase rounded-lg transition ${
                  environment === env
                    ? 'bg-[#25313D] text-[#D7A75C] shadow-sm'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                {env}
              </button>
            ))}
          </div>

          {/* Version History Button */}
          <button
            onClick={() => setIsHistoryOpen(true)}
            className="px-3 py-1.5 text-xs font-semibold text-gray-300 hover:text-white bg-[#1A232E] hover:bg-[#222E3D] border border-[#2B3A4C] rounded-xl flex items-center gap-1.5 transition"
          >
            <History className="w-3.5 h-3.5 text-[#D7A75C]" />
            <span>History</span>
          </button>

          {/* Save Draft Button */}
          <button
            disabled={isPending}
            onClick={handleSaveDraft}
            className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#1E2938] hover:bg-[#28374B] border border-[#2E3F54] rounded-xl flex items-center gap-1.5 transition disabled:opacity-50"
          >
            {isPending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5 text-gray-300" />
            )}
            <span>Save Draft</span>
          </button>

          {/* Publish Live Button */}
          <button
            disabled={isPending}
            onClick={handlePublish}
            className="px-4 py-1.5 text-xs font-bold text-[#090D12] bg-[#D7A75C] hover:bg-[#E5C185] rounded-xl flex items-center gap-1.5 shadow-lg shadow-[#D7A75C]/20 transition disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Publish to {environment.toUpperCase()}</span>
          </button>
        </div>
      </div>

      {/* Feedback Toast */}
      {feedback && (
        <div
          className={`p-3 rounded-xl text-xs flex items-center justify-between transition-all ${
            feedback.type === 'success'
              ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-300'
              : 'bg-rose-500/10 border border-rose-500/30 text-rose-300'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button
            onClick={() => setFeedback(null)}
            className="text-gray-400 hover:text-white text-xs px-2"
          >
            ✕
          </button>
        </div>
      )}

      {/* 3-Column Studio Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 flex-1 min-h-[700px]">
        {/* Left Column: Section Hierarchy & Ordering (3 cols) */}
        <div className="lg:col-span-4 bg-[#141C25] rounded-2xl border border-[#25313D] flex flex-col overflow-hidden">
          <div className="p-4 border-b border-[#25313D] flex items-center justify-between">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-white">
                Experience Hierarchy
              </h2>
              <p className="text-[11px] text-gray-400">
                Reorder, hide, or add sections ({sections.length} total)
              </p>
            </div>
            <button
              onClick={handleAddCustomBanner}
              className="px-2.5 py-1 text-xs font-semibold text-[#D7A75C] hover:bg-[#D7A75C]/10 border border-[#D7A75C]/30 rounded-lg flex items-center gap-1 transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Banner</span>
            </button>
          </div>

          {/* Section Items */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2 scrollbar-thin scrollbar-thumb-[#25313D]">
            {sections.map((section, index) => {
              const isSelected = selectedSectionId === section.id;

              return (
                <div
                  key={section.id}
                  onClick={() => setSelectedSectionId(section.id)}
                  className={`p-3 rounded-xl border transition-all cursor-pointer flex items-center gap-2 group ${
                    isSelected
                      ? 'bg-[#1C2634] border-[#D7A75C] shadow-md ring-1 ring-[#D7A75C]/40'
                      : 'bg-[#121822] border-[#222E3D] hover:border-[#314256]'
                  }`}
                >
                  {/* Order Index Pill */}
                  <span className="w-5 h-5 rounded-md bg-[#18212C] border border-[#273648] text-[10px] font-mono text-gray-400 flex items-center justify-center shrink-0">
                    {index + 1}
                  </span>

                  {/* Section Details */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-white truncate">
                        {section.title || section.type}
                      </span>
                      {section.type === 'custom_banner' && (
                        <span className="text-[9px] px-1 py-0.2 rounded bg-[#D7A75C]/20 text-[#D7A75C] font-mono shrink-0">
                          PROMO
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] font-mono text-gray-500 truncate">
                      {section.type}
                    </div>
                  </div>

                  {/* Quick Controls: Move Up, Move Down, Toggle Visibility */}
                  <div className="flex items-center gap-1 shrink-0">
                    {/* Visibility */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleVisibility(section.id);
                      }}
                      title={section.enabled ? 'Section is visible' : 'Section is hidden'}
                      className={`p-1 rounded-lg transition ${
                        section.enabled
                          ? 'text-emerald-400 hover:bg-emerald-500/10'
                          : 'text-gray-500 hover:bg-gray-700/30'
                      }`}
                    >
                      {section.enabled ? (
                        <Eye className="w-3.5 h-3.5" />
                      ) : (
                        <EyeOff className="w-3.5 h-3.5" />
                      )}
                    </button>

                    {/* Move Up */}
                    <button
                      disabled={index === 0}
                      onClick={(e) => {
                        e.stopPropagation();
                        moveSection(index, 'up');
                      }}
                      className="p-1 rounded-lg text-gray-400 hover:text-white hover:bg-[#25313D] disabled:opacity-20 transition"
                    >
                      <ChevronUp className="w-3.5 h-3.5" />
                    </button>

                    {/* Move Down */}
                    <button
                      disabled={index === sections.length - 1}
                      onClick={(e) => {
                        e.stopPropagation();
                        moveSection(index, 'down');
                      }}
                      className="p-1 rounded-lg text-gray-400 hover:text-white hover:bg-[#25313D] disabled:opacity-20 transition"
                    >
                      <ChevronDown className="w-3.5 h-3.5" />
                    </button>

                    {/* Delete Custom Section */}
                    {section.type === 'custom_banner' && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteSection(section.id);
                        }}
                        className="p-1 rounded-lg text-rose-400 hover:bg-rose-500/10 transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Center Column: Live Responsive Mobile Simulation (4 cols) */}
        <div className="lg:col-span-4 bg-[#141C25] rounded-2xl border border-[#25313D] p-5 flex flex-col items-center justify-center overflow-hidden">
          <MobileDevicePreview
            sections={sections}
            selectedSectionId={selectedSectionId}
            onSelectSection={(id) => setSelectedSectionId(id)}
            environment={environment}
          />
        </div>

        {/* Right Column: Section Settings Drawer / Inspector (4 cols) */}
        <div className="lg:col-span-4 bg-[#141C25] rounded-2xl border border-[#25313D] flex flex-col overflow-hidden">
          <div className="p-4 border-b border-[#25313D] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[#D7A75C]" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-white">
                Section Settings
              </h2>
            </div>
            {selectedSection && (
              <span className="text-[10px] font-mono text-gray-400 bg-[#1E2836] px-2 py-0.5 rounded">
                {selectedSection.type}
              </span>
            )}
          </div>

          {/* Settings Form */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs scrollbar-thin scrollbar-thumb-[#25313D]">
            {selectedSection ? (
              <>
                {/* Title */}
                <div>
                  <label className="block text-gray-300 font-semibold mb-1">
                    Display Title
                  </label>
                  <input
                    type="text"
                    value={selectedSection.title || ''}
                    onChange={(e) => updateSelectedSection({ title: e.target.value })}
                    className="w-full bg-[#10161E] border border-[#243140] rounded-xl px-3 py-2 text-white focus:outline-none focus:border-[#D7A75C]"
                  />
                </div>

                {/* Subtitle */}
                <div>
                  <label className="block text-gray-300 font-semibold mb-1">
                    Subtitle / Description
                  </label>
                  <input
                    type="text"
                    value={selectedSection.subtitle || ''}
                    onChange={(e) => updateSelectedSection({ subtitle: e.target.value })}
                    placeholder="Brief explanatory label..."
                    className="w-full bg-[#10161E] border border-[#243140] rounded-xl px-3 py-2 text-white focus:outline-none focus:border-[#D7A75C]"
                  />
                </div>

                {/* Visibility Toggle */}
                <div className="flex items-center justify-between p-3 rounded-xl bg-[#10161E] border border-[#243140]">
                  <div>
                    <span className="font-semibold text-white block">Enable Section</span>
                    <span className="text-[11px] text-gray-400">
                      Renders this component on mobile app
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={selectedSection.enabled}
                    onChange={(e) => updateSelectedSection({ enabled: e.target.checked })}
                    className="w-4 h-4 accent-[#D7A75C] cursor-pointer"
                  />
                </div>

                {/* Audience Targeting */}
                <div className="p-3 rounded-xl bg-[#10161E] border border-[#243140] space-y-3">
                  <div className="flex items-center gap-1.5 text-gray-300 font-bold uppercase tracking-wider text-[10px]">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#D7A75C]" />
                    <span>Audience & Device Targeting</span>
                  </div>

                  <div>
                    <label className="block text-gray-400 mb-1">Audience Segment</label>
                    <select
                      value={selectedSection.targeting?.audience || 'all'}
                      onChange={(e) => updateSelectedTargeting('audience', e.target.value)}
                      className="w-full bg-[#17202B] border border-[#2C3B4D] rounded-lg px-2.5 py-1.5 text-white focus:outline-none focus:border-[#D7A75C]"
                    >
                      <option value="all">All App Users (Public)</option>
                      <option value="verified">Verified Members Only</option>
                      <option value="new_users">New Members (&lt; 14 Days)</option>
                      <option value="unverified">Unverified Only</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-gray-400 mb-1">Minimum App Version</label>
                    <input
                      type="text"
                      value={selectedSection.targeting?.min_app_version || '1.0.0'}
                      onChange={(e) => updateSelectedTargeting('min_app_version', e.target.value)}
                      className="w-full bg-[#17202B] border border-[#2C3B4D] rounded-lg px-2.5 py-1.5 text-white font-mono text-xs focus:outline-none focus:border-[#D7A75C]"
                    />
                  </div>
                </div>

                {/* Custom Banner Specific Parameters */}
                {selectedSection.type === 'custom_banner' && (
                  <div className="p-3 rounded-xl bg-[#10161E] border border-[#243140] space-y-3">
                    <span className="text-gray-300 font-bold uppercase tracking-wider text-[10px] block">
                      Promotional Card Options
                    </span>

                    <div>
                      <label className="block text-gray-400 mb-1">Action Button Label</label>
                      <input
                        type="text"
                        value={selectedSection.config?.action_label || 'Learn More'}
                        onChange={(e) => updateSelectedConfig('action_label', e.target.value)}
                        className="w-full bg-[#17202B] border border-[#2C3B4D] rounded-lg px-2.5 py-1.5 text-white"
                      />
                    </div>

                    <div>
                      <label className="block text-gray-400 mb-1">Action URL / Deep Link</label>
                      <input
                        type="text"
                        value={selectedSection.config?.action_url || ''}
                        onChange={(e) => updateSelectedConfig('action_url', e.target.value)}
                        placeholder="https://... or foray://activities/..."
                        className="w-full bg-[#17202B] border border-[#2C3B4D] rounded-lg px-2.5 py-1.5 text-white font-mono text-[11px]"
                      />
                    </div>

                    <div>
                      <label className="block text-gray-400 mb-1">Card Background Color</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={selectedSection.config?.background_color || '#1A222D'}
                          onChange={(e) =>
                            updateSelectedConfig('background_color', e.target.value)
                          }
                          className="w-8 h-8 rounded-lg bg-transparent border-0 cursor-pointer"
                        />
                        <input
                          type="text"
                          value={selectedSection.config?.background_color || '#1A222D'}
                          onChange={(e) =>
                            updateSelectedConfig('background_color', e.target.value)
                          }
                          className="flex-1 bg-[#17202B] border border-[#2C3B4D] rounded-lg px-2.5 py-1.5 text-white font-mono text-xs"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="text-center py-12 text-gray-500">
                Select a section from the hierarchy or mobile preview to configure its properties.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Version History Drawer Modal */}
      <VersionHistoryDrawer
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        versions={versionsList}
        scope={scope}
        environment={environment}
        onRollbackComplete={() => {
          setIsHistoryOpen(false);
          setFeedback({
            type: 'success',
            message: 'Rollback applied. Refreshing studio workspace...',
          });
          window.location.reload();
        }}
      />

      {/* Publish Confirmation Modal */}
      {isPublishModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#141C25] border border-[#25313D] rounded-2xl max-w-md w-full p-6 shadow-2xl animate-scaleUp">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-[#D7A75C]/15 flex items-center justify-center text-[#D7A75C]">
                <Send className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Publish Live Experience</h3>
                <p className="text-xs text-gray-400">
                  Target: <span className="font-mono text-emerald-400 uppercase">{environment}</span>
                </p>
              </div>
            </div>

            <p className="text-xs text-gray-300 mb-4 leading-relaxed">
              This action will publish this layout live to all active mobile clients immediately.
              Existing client sessions will hot-reload their configuration.
            </p>

            <div className="mb-4">
              <label className="block text-xs font-semibold text-gray-400 mb-1">
                Release Notes (Audit Record)
              </label>
              <textarea
                rows={3}
                value={publishReason}
                onChange={(e) => setPublishReason(e.target.value)}
                placeholder="e.g. Added weekend tournament campaign banner and spotlight reorder"
                className="w-full bg-[#0E141C] border border-[#25313D] rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-[#D7A75C]"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <button
                disabled={isPending}
                onClick={() => setIsPublishModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-gray-400 hover:text-white rounded-xl transition"
              >
                Cancel
              </button>
              <button
                disabled={isPending}
                onClick={handleConfirmPublish}
                className="px-5 py-2 text-xs font-bold bg-[#D7A75C] hover:bg-[#E5C185] text-[#090D12] rounded-xl flex items-center gap-1.5 shadow-lg shadow-[#D7A75C]/20 transition disabled:opacity-50"
              >
                {isPending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>Confirm & Publish</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


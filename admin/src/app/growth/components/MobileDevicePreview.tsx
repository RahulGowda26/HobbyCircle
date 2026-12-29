'use client';

import React from 'react';
import {
  Smartphone,
  Search,
  Bell,
  MapPin,
  Play,
  Calendar,
  Users,
  Compass,
  Heart,
  MessageCircle,
  Sparkles,
  ExternalLink,
} from 'lucide-react';

export interface MobileSectionItem {
  id: string;
  type: string;
  title: string;
  subtitle?: string;
  enabled: boolean;
  order: number;
  config?: Record<string, any>;
  targeting?: {
    audience?: string;
    min_app_version?: string;
    location_city?: string;
  };
}

interface MobileDevicePreviewProps {
  sections: MobileSectionItem[];
  selectedSectionId?: string | null;
  onSelectSection?: (id: string) => void;
  environment?: string;
}

export function MobileDevicePreview({
  sections,
  selectedSectionId,
  onSelectSection,
  environment = 'dev',
}: MobileDevicePreviewProps) {
  const visibleSections = [...sections]
    .filter((s) => s.enabled)
    .sort((a, b) => a.order - b.order);

  return (
    <div className="flex flex-col items-center">
      {/* Device Header Info */}
      <div className="flex items-center gap-2 mb-3 px-3 py-1 bg-[#141C25] rounded-full border border-[#25313D] text-xs text-gray-400">
        <Smartphone className="w-3.5 h-3.5 text-[#D7A75C]" />
        <span>Live Mobile Simulation</span>
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
        <span className="font-mono text-emerald-400 uppercase text-[10px]">{environment}</span>
      </div>

      {/* Device Outer Frame */}
      <div className="relative w-[340px] h-[680px] bg-[#0A0E14] rounded-[48px] border-[10px] border-[#1C2633] shadow-2xl overflow-hidden flex flex-col ring-1 ring-[#2D3D4E]">
        {/* Dynamic Island / Notch */}
        <div className="absolute top-2 left-1/2 -translate-x-1/2 w-28 h-5 bg-[#000000] rounded-full z-30 flex items-center justify-between px-3">
          <div className="w-2.5 h-2.5 rounded-full bg-[#111111]" />
          <div className="w-2 h-2 rounded-full bg-emerald-500/80" />
        </div>

        {/* Status Bar */}
        <div className="h-9 px-6 pt-2 flex items-center justify-between text-[11px] font-semibold text-gray-400 z-20 select-none">
          <span>9:41</span>
          <div className="flex items-center gap-1.5 text-[10px]">
            <span>5G</span>
            <div className="w-4 h-2 border border-gray-400 rounded-sm p-[1px]">
              <div className="h-full w-full bg-gray-300 rounded-[1px]" />
            </div>
          </div>
        </div>

        {/* Scrollable Screen Canvas */}
        <div className="flex-1 overflow-y-auto px-3.5 pb-8 space-y-3 scrollbar-thin scrollbar-thumb-[#25313D]">
          {visibleSections.length === 0 ? (
            <div className="h-96 flex flex-col items-center justify-center text-center p-4">
              <Compass className="w-8 h-8 text-gray-600 mb-2" />
              <p className="text-xs text-gray-400 font-medium">No sections are enabled.</p>
              <p className="text-[11px] text-gray-600 mt-1">Enable sections from the sidebar to preview the app layout.</p>
            </div>
          ) : (
            visibleSections.map((section) => {
              const isSelected = selectedSectionId === section.id;

              return (
                <div
                  key={section.id}
                  onClick={() => onSelectSection?.(section.id)}
                  className={`relative rounded-2xl transition-all cursor-pointer group ${
                    isSelected
                      ? 'ring-2 ring-[#D7A75C] ring-offset-2 ring-offset-[#0A0E14] shadow-lg'
                      : 'hover:ring-1 hover:ring-[#25313D]'
                  }`}
                >
                  {/* Selection Badge */}
                  {isSelected && (
                    <div className="absolute -top-2 -right-1 bg-[#D7A75C] text-[#090D12] font-bold text-[9px] px-1.5 py-0.5 rounded shadow z-30">
                      EDITING
                    </div>
                  )}

                  {/* Render Mock Component based on Section Type */}
                  <MockSectionRenderer section={section} />
                </div>
              );
            })
          )}
        </div>

        {/* Home Indicator Bar */}
        <div className="h-4 bg-[#0A0E14] flex items-center justify-center">
          <div className="w-32 h-1 bg-gray-500 rounded-full" />
        </div>
      </div>
    </div>
  );
}

function MockSectionRenderer({ section }: { section: MobileSectionItem }) {
  const { type, title, subtitle, config } = section;

  switch (type) {
    case 'header':
      return (
        <div className="bg-[#121822] p-3 rounded-2xl border border-[#1E2836]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-[#D7A75C] to-[#E5C185] flex items-center justify-center font-bold text-xs text-[#090D12]">
                H
              </div>
              <div>
                <div className="font-bold text-xs text-white">FORAY</div>
                <div className="text-[10px] text-gray-400 flex items-center gap-0.5">
                  <MapPin className="w-2.5 h-2.5 text-[#D7A75C]" />
                  <span>Bengaluru ▾</span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-full bg-[#1A2330] flex items-center justify-center text-gray-300">
                <Bell className="w-3 h-3" />
              </div>
              <div className="w-6 h-6 rounded-full bg-gray-700 border border-gray-600" />
            </div>
          </div>
        </div>
      );

    case 'search_bar':
      return (
        <div className="bg-[#121822] px-3 py-2 rounded-xl border border-[#1E2836] flex items-center justify-between text-xs text-gray-400">
          <div className="flex items-center gap-2">
            <Search className="w-3.5 h-3.5 text-gray-500" />
            <span className="text-[11px]">Search activities, clubs, people...</span>
          </div>
          <span className="text-[10px] px-1.5 py-0.5 bg-[#1A2330] rounded text-gray-400">Filter</span>
        </div>
      );

    case 'quick_access':
      return (
        <div className="bg-[#121822] p-2.5 rounded-2xl border border-[#1E2836]">
          <div className="text-[10px] uppercase font-bold text-gray-400 mb-2">Quick Access</div>
          <div className="grid grid-cols-4 gap-1.5 text-center">
            {['Track', 'Log', 'Goals', 'Friends'].map((action, i) => (
              <div key={i} className="bg-[#17202C] p-2 rounded-xl border border-[#212E3F]">
                <div className="w-5 h-5 mx-auto mb-1 rounded bg-[#D7A75C]/15 flex items-center justify-center text-[#D7A75C] text-[10px]">
                  {i === 0 ? '▶' : i === 1 ? '✎' : i === 2 ? '★' : '👥'}
                </div>
                <span className="text-[9px] font-medium text-gray-300 block truncate">{action}</span>
              </div>
            ))}
          </div>
        </div>
      );

    case 'spotlight_carousel':
      return (
        <div className="bg-[#121822] p-2.5 rounded-2xl border border-[#1E2836]">
          <div className="flex items-center justify-between mb-2">
            <div>
              <div className="font-bold text-xs text-white flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-[#D7A75C]" />
                <span>{title || 'In the Spotlight'}</span>
              </div>
              <div className="text-[9px] text-gray-400">{subtitle || 'Trending meetups & activities'}</div>
            </div>
            <span className="text-[10px] text-[#D7A75C]">See all</span>
          </div>
          <div className="flex gap-2 overflow-hidden">
            <div className="w-36 h-20 bg-gradient-to-br from-[#1C2634] to-[#121A24] rounded-xl border border-[#2A3748] p-2 flex flex-col justify-end shrink-0">
              <span className="text-[8px] px-1 py-0.2 bg-[#D7A75C] text-[#090D12] font-bold rounded w-fit mb-1">
                FEATURED
              </span>
              <span className="text-[10px] font-bold text-white truncate">Weekend Badminton Match</span>
              <span className="text-[8px] text-gray-400">Indiranagar · Today 6 PM</span>
            </div>
            <div className="w-36 h-20 bg-gradient-to-br from-[#1C2634] to-[#121A24] rounded-xl border border-[#2A3748] p-2 flex flex-col justify-end shrink-0 opacity-60">
              <span className="text-[10px] font-bold text-white truncate">Acoustic Jam Night</span>
              <span className="text-[8px] text-gray-400">Koramangala · Sat 5 PM</span>
            </div>
          </div>
        </div>
      );

    case 'your_plans':
      return (
        <div className="bg-[#121822] p-2.5 rounded-2xl border border-[#1E2836]">
          <div className="flex items-center justify-between mb-2">
            <div className="font-bold text-xs text-white flex items-center gap-1">
              <Calendar className="w-3 h-3 text-[#D7A75C]" />
              <span>{title || 'Your Plans'}</span>
            </div>
            <span className="text-[10px] text-[#D7A75C]">Schedule</span>
          </div>
          <div className="bg-[#18212D] p-2 rounded-xl border border-[#253344] flex items-center justify-between">
            <div>
              <div className="text-[10px] font-bold text-white">Sunday Running Club</div>
              <div className="text-[8px] text-gray-400">Cubbon Park · 7:00 AM</div>
            </div>
            <span className="text-[9px] px-2 py-0.5 bg-emerald-500/20 text-emerald-400 rounded-full font-medium">
              Confirmed
            </span>
          </div>
        </div>
      );

    case 'made_for_you':
      return (
        <div className="bg-[#121822] p-2.5 rounded-2xl border border-[#1E2836]">
          <div className="font-bold text-xs text-white mb-2">{title || 'Made for You'}</div>
          <div className="grid grid-cols-2 gap-1.5">
            <div className="bg-[#17202C] p-2 rounded-xl border border-[#223041]">
              <div className="text-[10px] font-bold text-white truncate">Football Kickoff</div>
              <div className="text-[8px] text-gray-400">4 spots left</div>
            </div>
            <div className="bg-[#17202C] p-2 rounded-xl border border-[#223041]">
              <div className="text-[10px] font-bold text-white truncate">Pottery Workshop</div>
              <div className="text-[8px] text-gray-400">2 spots left</div>
            </div>
          </div>
        </div>
      );

    case 'map_preview':
      return (
        <div className="bg-[#121822] p-2.5 rounded-2xl border border-[#1E2836]">
          <div className="flex items-center justify-between mb-1.5">
            <div className="font-bold text-xs text-white">{title || 'Nearby Radar'}</div>
            <span className="text-[9px] text-[#D7A75C]">Open Map</span>
          </div>
          <div className="h-16 bg-[#0E151E] rounded-xl border border-[#1F2B3B] relative overflow-hidden flex items-center justify-center">
            <div className="absolute inset-0 opacity-20 bg-[radial-gradient(#D7A75C_1px,transparent_1px)] [background-size:12px_12px]" />
            <div className="w-4 h-4 rounded-full bg-[#D7A75C]/30 flex items-center justify-center animate-ping" />
            <div className="absolute w-2 h-2 rounded-full bg-[#D7A75C]" />
            <span className="absolute bottom-1 right-2 text-[8px] text-gray-400 font-mono">12 Activities</span>
          </div>
        </div>
      );

    case 'people_cards':
      return (
        <div className="bg-[#121822] p-2.5 rounded-2xl border border-[#1E2836]">
          <div className="flex items-center justify-between mb-2">
            <div className="font-bold text-xs text-white flex items-center gap-1">
              <Users className="w-3 h-3 text-[#D7A75C]" />
              <span>{title || 'People You Might Click With'}</span>
            </div>
            <span className="text-[10px] text-[#D7A75C]">Explore</span>
          </div>
          <div className="flex gap-2">
            {['Ananya K.', 'Vikram S.'].map((name, i) => (
              <div key={i} className="flex-1 bg-[#17202C] p-2 rounded-xl border border-[#233142] text-center">
                <div className="w-7 h-7 mx-auto mb-1 rounded-full bg-gray-700" />
                <div className="text-[9px] font-bold text-white truncate">{name}</div>
                <div className="text-[8px] text-gray-400">Badminton · Chess</div>
                <button className="mt-1.5 w-full py-0.5 text-[8px] font-bold bg-[#D7A75C] text-[#090D12] rounded">
                  Connect
                </button>
              </div>
            ))}
          </div>
        </div>
      );

    case 'joined_communities':
      return (
        <div className="bg-[#121822] p-2.5 rounded-2xl border border-[#1E2836]">
          <div className="flex items-center justify-between mb-2">
            <div className="font-bold text-xs text-white">{title || 'Communities'}</div>
            <span className="text-[10px] text-[#D7A75C]">All Clubs</span>
          </div>
          <div className="bg-[#18212D] p-2 rounded-xl border border-[#253344] flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-[#D7A75C]/20 flex items-center justify-center text-[#D7A75C] font-bold text-xs">
              BC
            </div>
            <div className="flex-1">
              <div className="text-[10px] font-bold text-white">Bengaluru Cyclists</div>
              <div className="text-[8px] text-gray-400">1,420 members · 12 rides this week</div>
            </div>
          </div>
        </div>
      );

    case 'social_feed':
      return (
        <div className="bg-[#121822] p-2.5 rounded-2xl border border-[#1E2836]">
          <div className="font-bold text-xs text-white mb-2">{title || 'From Your Circle'}</div>
          <div className="bg-[#18212D] p-2.5 rounded-xl border border-[#253344] space-y-2">
            <div className="flex items-center gap-2">
              <div className="w-5 h-5 rounded-full bg-gray-600" />
              <div>
                <div className="text-[9px] font-bold text-white">Rohan M.</div>
                <div className="text-[7px] text-gray-400">2h ago · Indiranagar</div>
              </div>
            </div>
            <div className="text-[9px] text-gray-300">
              Completed 10km morning run around Ulsoor Lake! Personal best pace today.
            </div>
            <div className="flex items-center gap-3 text-[8px] text-gray-400 pt-1 border-t border-[#233041]">
              <span className="flex items-center gap-0.5">
                <Heart className="w-2.5 h-2.5 text-rose-400" /> 24
              </span>
              <span className="flex items-center gap-0.5">
                <MessageCircle className="w-2.5 h-2.5" /> 6
              </span>
            </div>
          </div>
        </div>
      );

    case 'custom_banner':
      return (
        <div
          className="p-3 rounded-2xl border border-[#2F3D4E] text-white"
          style={{ backgroundColor: config?.background_color || '#1A222D' }}
        >
          <div className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#D7A75C]/20 text-[#D7A75C] font-bold text-[8px] mb-1.5">
            <Sparkles className="w-2 h-2" />
            <span>FEATURED CAMPAIGN</span>
          </div>
          <div className="text-[11px] font-bold text-white">{title || 'Custom Campaign Banner'}</div>
          {subtitle && <div className="text-[8px] text-gray-300 mt-0.5">{subtitle}</div>}
          <div className="mt-2 flex items-center gap-1 text-[9px] font-bold text-[#D7A75C]">
            <span>{config?.action_label || 'Explore Now'}</span>
            <ExternalLink className="w-2.5 h-2.5" />
          </div>
        </div>
      );

    case 'closing_banner':
      return (
        <div className="bg-gradient-to-b from-[#121822] to-[#0A0E14] p-3 rounded-2xl border border-[#1E2836] text-center">
          <div className="w-5 h-5 mx-auto mb-1 rounded-full bg-[#D7A75C]/15 flex items-center justify-center text-[#D7A75C] text-[10px] font-bold">
            H
          </div>
          <div className="text-[10px] font-bold text-white">HOBBYCIRCLE</div>
          <div className="text-[8px] text-gray-500 mt-0.5">Pursue what you love · Connect with real people</div>
        </div>
      );

    default:
      return (
        <div className="bg-[#121822] p-2.5 rounded-2xl border border-[#1E2836] text-xs text-gray-400">
          <span className="font-mono text-[10px] text-gray-500">[{type}]</span> {title}
        </div>
      );
  }
}


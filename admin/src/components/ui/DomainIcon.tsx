'use client';

import React from 'react';
import {
  LayoutDashboard,
  Users,
  FileText,
  TrendingUp,
  Megaphone,
  Target,
  Calendar,
  Building2,
  DollarSign,
  ShieldCheck,
  Headphones,
  Activity,
  Sparkles,
  Settings,
  HelpCircle,
  LucideIcon,
} from 'lucide-react';

const ICON_MAP: Record<string, LucideIcon> = {
  LayoutDashboard,
  Users,
  FileText,
  TrendingUp,
  Megaphone,
  Target,
  Calendar,
  Building2,
  DollarSign,
  ShieldCheck,
  Headphones,
  Activity,
  Sparkles,
  Settings,
};

interface DomainIconProps {
  name: string;
  className?: string;
  size?: number;
}

export function DomainIcon({ name, className = '', size = 18 }: DomainIconProps) {
  const IconComponent = ICON_MAP[name] || HelpCircle;
  return <IconComponent className={className} size={size} />;
}


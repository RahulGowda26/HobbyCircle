export interface NavigationItem {
  id: string;
  name: string;
  href: string;
  iconName: string;
  domainNumber: number;
  description: string;
  requiredPermission?: string;
}

export const FORAY_CONTROL_DOMAINS: NavigationItem[] = [
  {
    id: 'overview',
    name: 'Executive Overview',
    href: '/',
    iconName: 'LayoutDashboard',
    domainNumber: 1,
    description: 'Live business overview, core KPIs, and operational health signals.',
    requiredPermission: 'overview.read',
  },
  {
    id: 'users',
    name: 'User Management',
    href: '/users',
    iconName: 'Users',
    domainNumber: 2,
    description: 'Searchable directory, User 360 profile, and authorized account actions.',
    requiredPermission: 'users.read',
  },
  {
    id: 'content',
    name: 'Content Management',
    href: '/content',
    iconName: 'FileText',
    domainNumber: 3,
    description: 'Moderation and publishing queues, activities, posts, and media review.',
    requiredPermission: 'content.read',
  },
  {
    id: 'growth',
    name: 'Growth & Experience',
    href: '/growth',
    iconName: 'TrendingUp',
    domainNumber: 4,
    description: 'Daily Spotlight rotation, home banners, feature flags, and remote config.',
    requiredPermission: 'growth.read',
  },
  {
    id: 'marketing',
    name: 'Marketing & Campaigns',
    href: '/marketing',
    iconName: 'Megaphone',
    domainNumber: 5,
    description: 'Push notifications, email journeys, referral programs, and automations.',
    requiredPermission: 'marketing.read',
  },
  {
    id: 'advertising',
    name: 'Advertising & Monetization',
    href: '/advertising',
    iconName: 'Target',
    domainNumber: 6,
    description: 'App-open ads, sponsored listings, campaigns, and advertiser accounts.',
    requiredPermission: 'advertising.read',
  },
  {
    id: 'activities',
    name: 'Activity Operations',
    href: '/activities',
    iconName: 'Calendar',
    domainNumber: 7,
    description: 'Activity approvals, live monitor, attendance verification, and disputes.',
    requiredPermission: 'activities.read',
  },
  {
    id: 'venues-bookings',
    name: 'Venue & Bookings',
    href: '/venues-bookings',
    iconName: 'Building2',
    domainNumber: 8,
    description: 'Booking Command Center, venue onboarding, cancellations, and refunds.',
    requiredPermission: 'venues_bookings.read',
  },
  {
    id: 'finance',
    name: 'Finance & Ledgers',
    href: '/finance',
    iconName: 'DollarSign',
    domainNumber: 9,
    description: 'Revenue overview, transaction ledgers, refund approvals, and reconciliation.',
    requiredPermission: 'finance.read',
  },
  {
    id: 'trust-safety',
    name: 'Trust & Safety',
    href: '/trust-safety',
    iconName: 'ShieldCheck',
    domainNumber: 10,
    description: 'Incident reports, moderation cases, trust signals, restrictions, and appeals.',
    requiredPermission: 'trust_safety.read',
  },
  {
    id: 'support',
    name: 'Customer Support',
    href: '/support',
    iconName: 'Headphones',
    domainNumber: 11,
    description: 'Support ticket inbox, priority queues, SLA analytics, and response history.',
    requiredPermission: 'support.read',
  },
  {
    id: 'pulse',
    name: 'FORAY Pulse',
    href: '/pulse',
    iconName: 'Activity',
    domainNumber: 12,
    description: 'Embedded telemetry, failure intelligence, data pipeline health, and incidents.',
    requiredPermission: 'pulse.read',
  },
  {
    id: 'intelligence',
    name: 'Intelligence & Automation',
    href: '/intelligence',
    iconName: 'Sparkles',
    domainNumber: 13,
    description: 'AI-assisted insights, command center queries, workflow builder, and A/B tests.',
    requiredPermission: 'intelligence.read',
  },
  {
    id: 'admin-settings',
    name: 'Administration',
    href: '/admin-settings',
    iconName: 'Settings',
    domainNumber: 14,
    description: 'Admin accounts, RBAC roles, permissions, immutable audit logs, and settings.',
    requiredPermission: 'admin.read',
  },
];


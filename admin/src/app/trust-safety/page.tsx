import React from 'react';
import { requireAdminContext } from '../../lib/auth/rbac';
import { DomainPlaceholder } from '../../components/ui/DomainPlaceholder';

export default async function TrustSafetyDomainPage() {
  await requireAdminContext();

  return (
    <DomainPlaceholder
      domainNumber={10}
      title="Trust & Safety"
      subtitle="User and content reports, incident investigation, harassment signals, moderation cases, warnings, and appeals."
      iconName="ShieldCheck"
      requiredPermission="trust_safety.read"
      tables={['public.user_reports', 'public.community_reports', 'public.user_restrictions', 'public.user_blocks', 'trust.cases']}
      plannedFeatures={[
        'Moderation case management: assignment, priority, evidence history, and resolution notes.',
        'Policy-governed enforcement: warnings, temporary restrictions, feature lockouts, and permanent suspensions.',
        'Explainable trust signals without unverified opaque black-box labeling.',
        'Appeals and reconsideration workflows with human-in-the-loop review.',
      ]}
      phase={7}
    />
  );
}


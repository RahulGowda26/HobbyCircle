import React from 'react';
import { requireAdminContext } from '../../lib/auth/rbac';
import { DomainPlaceholder } from '../../components/ui/DomainPlaceholder';

export default async function IntelligenceDomainPage() {
  await requireAdminContext();

  return (
    <DomainPlaceholder
      domainNumber={13}
      title="Intelligence & Automation"
      subtitle="AI-assisted insights, natural-language admin command queries, automated workflows, and A/B testing experimentation."
      iconName="Sparkles"
      requiredPermission="intelligence.read"
      tables={['automation.workflows', 'automation.runs', 'automation.actions', 'automation.ab_tests']}
      plannedFeatures={[
        'Global Admin Command Center: natural language translation into guarded, read-only SQL queries.',
        'Workflow Automation Builder: triggers, audience evaluation, frequency checks, and execution logs.',
        'A/B Testing Manager: variant splits, conversion goals, guardrails, and statistical outcomes.',
        'Grounded AI Output: real data grounding with explicit uncertainty disclosure and preview gates.',
      ]}
      phase={9}
    />
  );
}


import React from 'react';
import { requireAdminContext } from '../../lib/auth/rbac';
import { DomainPlaceholder } from '../../components/ui/DomainPlaceholder';

export default async function SupportDomainPage() {
  await requireAdminContext();

  return (
    <DomainPlaceholder
      domainNumber={11}
      title="Customer Support"
      subtitle="Support ticket inbox for accounts, bookings, activities, and venues, with SLA tracking and User 360 references."
      iconName="Headphones"
      requiredPermission="support.read"
      tables={['support.tickets', 'support.ticket_notes', 'support.templates', 'public.notifications']}
      plannedFeatures={[
        'Support ticket inbox with priority queues, category tags, and SLA resolution tracking.',
        'Seamless drilldown to User 360, activity records, and booking transaction references.',
        'Internal notes, response templates, and automated escalation triggers.',
        'Privacy boundaries: personal and sensitive message bodies protected from unauthorized view.',
      ]}
      phase={7}
    />
  );
}


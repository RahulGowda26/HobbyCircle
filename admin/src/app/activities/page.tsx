import React from 'react';
import { requireAdminContext } from '../../lib/auth/rbac';
import { DomainPlaceholder } from '../../components/ui/DomainPlaceholder';

export default async function ActivitiesDomainPage() {
  await requireAdminContext();

  return (
    <DomainPlaceholder
      domainNumber={7}
      title="Activity Operations"
      subtitle="Activity approvals, Live Activity Monitor, participant capacity, attendance verification, and organizer quality."
      iconName="Calendar"
      requiredPermission="activities.read"
      tables={['public.activities', 'public.activity_participants', 'public.activity_messages', 'public.activity_absences']}
      plannedFeatures={[
        'Live Activity Monitor: track running meetups, participant arrivals, and real-time operational status.',
        'Organizer verification, attendance dispute resolution, and no-show enforcement.',
        'Activity lifecycle actions: capacity adjustments, host reassignment, and policy-mandated cancellations.',
        'Organizer rating insights and community participation analytics.',
      ]}
      phase={5}
    />
  );
}


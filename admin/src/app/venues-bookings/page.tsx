import React from 'react';
import { requireAdminContext } from '../../lib/auth/rbac';
import { DomainPlaceholder } from '../../components/ui/DomainPlaceholder';

export default async function VenuesBookingsDomainPage() {
  await requireAdminContext();

  return (
    <DomainPlaceholder
      domainNumber={8}
      title="Venue & Booking Operations"
      subtitle="Booking Command Center, turf court inventory, partner onboarding, payment reconciliation, and cancellation refunds."
      iconName="Building2"
      requiredPermission="venues_bookings.read"
      tables={['public.turf_courts', 'public.turf_bookings', 'public.turf_holds', 'public.turf_inventory_slots', 'public.turf_payments']}
      plannedFeatures={[
        'Booking Command Center: monitor today and upcoming bookings, pending confirmations, and failed payments.',
        'Court availability management, slot holds, pricing rules, and partner admin verification.',
        'Traceable booking lifecycle: pending, confirmed, failed, cancelled, refunded, and disputed states.',
        'Automated refund workflows linked to backend payment transaction states.',
      ]}
      phase={5}
    />
  );
}


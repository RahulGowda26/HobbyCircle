import React from 'react';
import { requireAdminContext } from '../../lib/auth/rbac';
import { DomainPlaceholder } from '../../components/ui/DomainPlaceholder';

export default async function FinanceDomainPage() {
  await requireAdminContext();

  return (
    <DomainPlaceholder
      domainNumber={9}
      title="Finance & Ledgers"
      subtitle="Revenue overview across bookings and ads, commissions, refund authorization, transaction ledgers, and payouts."
      iconName="DollarSign"
      requiredPermission="finance.read"
      tables={['public.turf_payments', 'public.turf_payment_webhooks', 'finance.ledger_entries', 'finance.payouts', 'finance.invoices']}
      plannedFeatures={[
        'Immutable double-entry transaction ledger; corrections represented as separate linked auditable entries.',
        'Refund authorization thresholds with role-gated second-approver requirements.',
        'Partner commission calculations, settlement tracking, and invoice generation.',
        'Financial reconciliation against Razorpay/gateway transaction statements.',
      ]}
      phase={6}
    />
  );
}


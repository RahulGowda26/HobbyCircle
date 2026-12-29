import React from 'react';
import { requireAdminContext } from '../../lib/auth/rbac';
import { DomainPlaceholder } from '../../components/ui/DomainPlaceholder';

export default async function MarketingDomainPage() {
  await requireAdminContext();

  return (
    <DomainPlaceholder
      domainNumber={5}
      title="Marketing & Campaigns"
      subtitle="Push notifications, email journeys, referral programs, promo codes, audience segments, and campaign attribution."
      iconName="Megaphone"
      requiredPermission="marketing.read"
      tables={['public.notifications', 'public.user_push_tokens', 'growth.campaigns', 'growth.audience_segments']}
      plannedFeatures={[
        'Push notifications & email campaign builder with template reuse and mobile previews.',
        'Audience segmentation: new users, inactive users, high-frequency hobbyists, and location-based.',
        'Consent enforcement, quiet-hours suppression rules, and frequency capping.',
        'Delivery metrics: send volume, open rates, CTR, conversion attribution, and failure tracking.',
      ]}
      phase={4}
    />
  );
}


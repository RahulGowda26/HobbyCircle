import React from 'react';
import { requireAdminContext } from '../../lib/auth/rbac';
import { DomainPlaceholder } from '../../components/ui/DomainPlaceholder';

export default async function AdvertisingDomainPage() {
  await requireAdminContext();

  return (
    <DomainPlaceholder
      domainNumber={6}
      title="Advertising & Monetization"
      subtitle="App-open ads, native sponsored activities, advertiser accounts, placement governance, and billing reconciliation."
      iconName="Target"
      requiredPermission="advertising.read"
      tables={['ads.advertisers', 'ads.campaigns', 'ads.creatives', 'ads.impressions', 'ads.clicks']}
      plannedFeatures={[
        'Internal FORAY promotions alongside external sponsored campaigns.',
        'App-open ad manager: eligibility, creative preview, frequency capping, and close behavior.',
        'Advertiser account verification, budget controls, placement review, and invoice tracking.',
        'Fraud prevention, invalid-traffic detection, and auditable click/impression metrics.',
      ]}
      phase={4}
    />
  );
}


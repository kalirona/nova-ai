'use client';

import { Store } from 'lucide-react';
import { ComingSoonView } from '@/components/shared/coming-soon-view';

const FEATURES = [
  'Community-built AI agents and templates',
  'One-click install into your workspace',
  'Rating and review system',
  'Revenue sharing for creators',
  'Version management and updates',
  'Private marketplace for teams',
];

export function MarketplaceView() {
  return (
    <ComingSoonView
      title="Marketplace"
      description="Discover and install AI agents, templates, and integrations built by the community. Extend your workspace with powerful pre-built solutions."
      icon={Store}
      features={FEATURES}
      roadmapPhase="Phase 4"
      betaNote="Previously showing curated sample listings. A real marketplace backend is planned for a future release."
    />
  );
}

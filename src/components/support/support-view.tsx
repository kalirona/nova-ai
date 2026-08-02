'use client';

import { LifeBuoy } from 'lucide-react';
import { ComingSoonView } from '@/components/shared/coming-soon-view';

const FEATURES = [
  'Real-time AI-powered support chatbot',
  'Support ticket creation and tracking',
  'Knowledge base article management',
  'Live chat with human agents',
  'Community forums and discussion boards',
  'Integration with team workflows',
];

export function SupportView() {
  return (
    <ComingSoonView
      title="Help & Support"
      description="Get help with your account, explore documentation, and reach our support team. AI-assisted support chat and ticket system coming soon."
      icon={LifeBuoy}
      features={FEATURES}
      roadmapPhase="Phase 3"
      betaNote="FAQ section is functional. AI chat and ticket system are planned for a future release."
    />
  );
}

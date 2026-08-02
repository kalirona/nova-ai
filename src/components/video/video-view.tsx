'use client';

import { Video } from 'lucide-react';
import { ComingSoonView } from '@/components/shared/coming-soon-view';

const FEATURES = [
  'Text-to-video generation with AI',
  'Multiple video styles and durations',
  'Storyboard-based video creation',
  'Background music and voiceover generation',
  'Video editing and post-processing',
  'Brand kit integration for consistent output',
];

export function VideoView() {
  return (
    <ComingSoonView
      title="Video Studio"
      description="AI video generation and editing studio. Create professional videos from text prompts, storyboards, or existing content with automated production workflows."
      icon={Video}
      features={FEATURES}
      roadmapPhase="Phase 4"
      betaNote="Currently showing sample data. Real video generation requires dedicated GPU infrastructure."
    />
  );
}

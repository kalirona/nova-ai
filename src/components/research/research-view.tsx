'use client';

import { Search } from 'lucide-react';
import { ComingSoonView } from '@/components/shared/coming-soon-view';

const FEATURES = [
  'Deep web research with multiple sources',
  'Automated source citation and fact-checking',
  'Research report generation with AI',
  'Competitive analysis and market research',
  'Academic paper summarization',
  'Custom research templates and workflows',
];

export function ResearchView() {
  return (
    <ComingSoonView
      title="Deep Research"
      description="AI-powered deep research tool that analyzes multiple sources, synthesizes findings, and generates comprehensive research reports with automatic citations."
      icon={Search}
      features={FEATURES}
      roadmapPhase="Phase 3"
      betaNote="Currently showing sample data. Real research capabilities are planned for a future release."
    />
  );
}

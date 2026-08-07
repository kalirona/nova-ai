/**
 * AI Infrastructure — Capability Router & Taxonomy
 *
 * Defines the full capability category taxonomy, cost profile presets,
 * and bidirectional mappings between fine-grained capability IDs and
 * database useCase / AiDiscoveredModel boolean fields.
 *
 * This module is safe to import from both server and client code
 * (no DB or crypto dependencies).
 */

import { USE_CASES, type UseCaseId } from './providers';

// ---------------------------------------------------------------------------
// Capability Category Taxonomy
// ---------------------------------------------------------------------------

export interface CapabilityDef {
  /** Unique capability identifier, e.g. "reasoning" */
  id: string;
  /** Human-readable label, e.g. "Reasoning" */
  label: string;
  /** Maps to the database useCase string used in AiDefaultModel / AiRoutingRule */
  useCase: string;
}

export interface CapabilityCategoryDef {
  /** Category slug, e.g. "text-chat" */
  id: string;
  /** Human-readable category label */
  label: string;
  capabilities: readonly CapabilityDef[];
}

/**
 * 6 capability categories with 33 total capabilities.
 *
 *  - text-chat    : 9 items
 *  - image-ai     : 6 items
 *  - video-ai     : 5 items
 *  - audio-ai     : 5 items
 *  - embeddings   : 2 items
 *  - ai-employees : 6 items (note: last one maps to 'workflows' useCase)
 */
export const CAPABILITY_CATEGORIES: CapabilityCategoryDef[] = [
  {
    id: 'text-chat',
    label: 'Text & Chat',
    capabilities: [
      { id: 'chat', label: 'General Chat', useCase: 'chat' },
      { id: 'long-context', label: 'Long Context Chat', useCase: 'chat' },
      { id: 'fast-chat', label: 'Fast Chat', useCase: 'chat' },
      { id: 'reasoning', label: 'Reasoning', useCase: 'reasoning' },
      { id: 'coding', label: 'Coding', useCase: 'coding' },
      { id: 'writing', label: 'Writing', useCase: 'writing' },
      { id: 'research', label: 'Research', useCase: 'research' },
      { id: 'translation', label: 'Translation', useCase: 'chat' },
      { id: 'summarization', label: 'Summarization', useCase: 'chat' },
    ],
  },
  {
    id: 'image-ai',
    label: 'Image AI',
    capabilities: [
      { id: 'image-generation', label: 'Image Generation', useCase: 'image' },
      { id: 'image-editing', label: 'Image Editing', useCase: 'image' },
      { id: 'background-removal', label: 'Background Removal', useCase: 'image' },
      { id: 'upscaling', label: 'Upscaling', useCase: 'image' },
      { id: 'ocr', label: 'OCR', useCase: 'vision' },
      { id: 'vision-analysis', label: 'Vision Analysis', useCase: 'vision' },
    ],
  },
  {
    id: 'video-ai',
    label: 'Video AI',
    capabilities: [
      { id: 'text-to-video', label: 'Text to Video', useCase: 'video' },
      { id: 'image-to-video', label: 'Image to Video', useCase: 'video' },
      { id: 'video-editing', label: 'Video Editing', useCase: 'video' },
      { id: 'lip-sync', label: 'Lip Sync', useCase: 'video' },
      { id: 'subtitle-generation', label: 'Subtitle Generation', useCase: 'video' },
    ],
  },
  {
    id: 'audio-ai',
    label: 'Audio AI',
    capabilities: [
      { id: 'speech-to-text', label: 'Speech to Text', useCase: 'audio' },
      { id: 'text-to-speech', label: 'Text to Speech', useCase: 'audio' },
      { id: 'voice-cloning', label: 'Voice Cloning', useCase: 'audio' },
      { id: 'audio-enhancement', label: 'Audio Enhancement', useCase: 'audio' },
      { id: 'music-generation', label: 'Music Generation', useCase: 'audio' },
    ],
  },
  {
    id: 'embeddings',
    label: 'Embeddings',
    capabilities: [
      { id: 'embeddings', label: 'Embeddings', useCase: 'embeddings' },
      { id: 'reranking', label: 'Reranking', useCase: 'embeddings' },
    ],
  },
  {
    id: 'ai-employees',
    label: 'AI Employees',
    capabilities: [
      { id: 'employee-customer-support', label: 'Customer Support', useCase: 'employees' },
      { id: 'employee-sales', label: 'Sales', useCase: 'employees' },
      { id: 'employee-marketing', label: 'Marketing', useCase: 'employees' },
      { id: 'employee-research', label: 'Research', useCase: 'employees' },
      { id: 'employee-coding', label: 'Coding', useCase: 'employees' },
      { id: 'employee-workflow', label: 'Workflow Automation', useCase: 'workflows' },
    ],
  },
] as const;

// ---------------------------------------------------------------------------
// Cost Profile Presets
// ---------------------------------------------------------------------------

export interface CostProfileDef {
  id: string;
  label: string;
  description: string;
  icon: string;
}

export const COST_PROFILES: CostProfileDef[] = [
  { id: 'economy', label: 'Economy', description: 'Lowest cost models for all capabilities', icon: 'Leaf' },
  { id: 'balanced', label: 'Balanced', description: 'Good balance of cost and quality', icon: 'Scale' },
  { id: 'premium', label: 'Premium', description: 'Best quality models available', icon: 'Crown' },
  { id: 'highest-quality', label: 'Highest Quality', description: 'Maximum quality regardless of cost', icon: 'Gem' },
  { id: 'custom', label: 'Custom', description: 'Manually configured routing', icon: 'Settings' },
] as const;

// ---------------------------------------------------------------------------
// Bidirectional mappings
// ---------------------------------------------------------------------------

/**
 * Map each fine-grained capability ID to its database useCase string.
 * Built programmatically from CAPABILITY_CATEGORIES.
 */
export const CAPABILITY_TO_USE_CASE: Record<string, string> = {};

for (const category of CAPABILITY_CATEGORIES) {
  for (const cap of category.capabilities) {
    CAPABILITY_TO_USE_CASE[cap.id] = cap.useCase;
  }
}

/**
 * Map each useCase to the AiDiscoveredModel boolean field name used for
 * capability checking during model resolution.
 *
 * These field names MUST match the Prisma schema boolean columns on
 * AiDiscoveredModel.
 *
 * chat        -> streaming
 * reasoning   -> reasoning
 * coding      -> functionCalling
 * writing     -> streaming
 * research    -> reasoning
 * vision      -> visionSupport
 * image       -> imageSupport
 * video       -> videoSupport
 * audio       -> audioSupport
 * embeddings  -> embeddingSupport
 * employees   -> streaming
 * workflows   -> streaming
 */
export const USE_CASE_TO_CAPABILITY_FIELD: Record<
  string,
  'visionSupport' | 'functionCalling' | 'reasoning' | 'streaming' | 'imageSupport' | 'videoSupport' | 'audioSupport' | 'embeddingSupport' | 'jsonSupport'
> = {
  chat: 'streaming',
  reasoning: 'reasoning',
  coding: 'functionCalling',
  writing: 'streaming',
  research: 'reasoning',
  vision: 'visionSupport',
  image: 'imageSupport',
  video: 'videoSupport',
  audio: 'audioSupport',
  embeddings: 'embeddingSupport',
  employees: 'streaming',
  workflows: 'streaming',
};

/** Convenience: all valid useCase IDs from the provider registry. */
export const ALL_USE_CASES: string[] = USE_CASES.map((u) => u.id);

/**
 * Health priority — higher value = healthier.
 * Used for sorting candidate models during resolution.
 */
export const HEALTH_PRIORITY: Record<string, number> = {
  healthy: 4,
  unknown: 3,
  slow: 2,
  deprecated: 1,
  offline: 0,
};

/**
 * Provider status priority — higher value = more available.
 * Used for sorting candidate models during resolution.
 */
export const PROVIDER_STATUS_PRIORITY: Record<string, number> = {
  available: 4,
  beta: 3,
  preview: 2,
  unavailable: 1,
  disabled: 0,
  deprecated: 0,
};

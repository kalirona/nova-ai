/**
 * AI Infrastructure — Core Model Resolution Engine
 *
 * This is the single entry-point that every AI route calls to determine
 * which provider + model to use for a given workspace + useCase.
 *
 * Resolution order:
 *   1. Requested model — explicit modelId from the caller (AiDiscoveredModel lookup)
 *   2. Default model  — AiDefaultModel record for the useCase
 *   3. Routing rule   — AiRoutingRule for the useCase (with fallback)
 *   4. Capability fallback — any enabled/available model with the required capability
 *   5. Chat fallback  — any enabled/available streaming-capable model
 *   6. Error — no model available
 *
 * Server-only module — never import on the client.
 */

import { db } from '@/lib/db';
import { decrypt } from '@/lib/ai-infra/encryption';
import { PROVIDERS } from '@/lib/ai-infra/providers';
import {
  USE_CASE_TO_CAPABILITY_FIELD,
  HEALTH_PRIORITY,
  PROVIDER_STATUS_PRIORITY,
} from './capability-router';

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export interface ResolvedModel {
  modelId: string;
  providerType: string;
  baseUrl: string;
  apiKey: string;
  modelProviderId: string;
  workspaceId: string;
  source: 'default' | 'routing_rule' | 'request' | 'fallback';
  useCase: string;
}

export interface ResolveModelParams {
  workspaceId: string;
  useCase: string;
  requestedModel?: string;
  requireCapability?: string;
}

// ---------------------------------------------------------------------------
// Internal types
// ---------------------------------------------------------------------------

type SourceTag = ResolvedModel['source'];

type CapabilityField =
  | 'visionSupport'
  | 'functionCalling'
  | 'reasoning'
  | 'streaming'
  | 'imageSupport'
  | 'videoSupport'
  | 'audioSupport'
  | 'embeddingSupport'
  | 'jsonSupport';

interface ProviderRow {
  id: string;
  workspaceId: string;
  provider: string;
  apiKey: string;
  baseUrl: string;
  isActive: boolean;
  status: string;
}

interface ModelRow {
  id: string;
  modelId: string;
  providerId: string;
  providerType: string;
  isEnabled: boolean;
  providerStatus: string;
  health: string;
  visionSupport: boolean;
  functionCalling: boolean;
  reasoning: boolean;
  streaming: boolean;
  imageSupport: boolean;
  videoSupport: boolean;
  audioSupport: boolean;
  embeddingSupport: boolean;
  jsonSupport: boolean;
  inputCost: number;
  outputCost: number;
  contextWindow: number;
  _provider: ProviderRow | null;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Read a boolean capability field from a model row. */
function hasCapability(model: ModelRow, field: string): boolean {
  const val = (model as unknown as Record<string, unknown>)[field];
  return typeof val === 'boolean' && val;
}

/**
 * Validate a model + provider pair and build a ResolvedModel.
 * Returns `{ resolved }` on success, `{ reason }` on failure.
 */
function validateAndBuild(
  model: ModelRow,
  workspaceId: string,
  useCase: string,
  source: SourceTag,
  requireCapability?: string,
): { resolved: ResolvedModel } | { reason: string } {
  const provider = model._provider;

  // --- Provider checks ---
  if (!provider) {
    return { reason: `Provider not found for model ${model.modelId}` };
  }
  if (!provider.isActive) {
    return { reason: `Provider ${provider.provider} is inactive` };
  }

  // --- Model checks ---
  if (!model.isEnabled) {
    return { reason: `Model ${model.modelId} is disabled` };
  }
  if (model.providerStatus !== 'available') {
    return { reason: `Model ${model.modelId} has providerStatus "${model.providerStatus}" (expected "available")` };
  }
  if (model.health === 'offline') {
    return { reason: `Model ${model.modelId} is offline` };
  }

  // --- Capability check ---
  if (requireCapability) {
    const field = USE_CASE_TO_CAPABILITY_FIELD[requireCapability];
    if (field && !hasCapability(model, field)) {
      return { reason: `Model ${model.modelId} does not support capability "${requireCapability}" (field: ${field})` };
    }
  }

  // --- Decrypt API key ---
  let apiKey: string;
  try {
    apiKey = decrypt(provider.apiKey);
  } catch {
    return { reason: `Failed to decrypt API key for provider ${provider.provider}` };
  }
  if (!apiKey) {
    return { reason: `Empty API key for provider ${provider.provider}` };
  }

  // --- Determine baseUrl ---
  const providerDef = PROVIDERS[provider.provider];
  const baseUrl = provider.baseUrl || providerDef?.defaultBaseUrl || '';

  return {
    resolved: {
      modelId: model.modelId,
      providerType: provider.provider,
      baseUrl,
      apiKey,
      modelProviderId: provider.id,
      workspaceId,
      source,
      useCase,
    },
  };
}

/**
 * Score a model for sorting — higher is better.
 * Considers health, provider status, and cost.
 */
function scoreModel(model: ModelRow): number {
  const healthScore = HEALTH_PRIORITY[model.health] ?? 0;
  const statusScore = PROVIDER_STATUS_PRIORITY[model.providerStatus] ?? 0;
  const costScore = model.inputCost + model.outputCost;
  // Higher health/status is better; lower cost is better so we negate and scale
  return healthScore * 1000 + statusScore * 100 - costScore;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Resolve the best AI model for a given workspace + useCase.
 *
 * This function loads all enabled models for the workspace in a single
 * query, then walks through the resolution cascade.
 */
export async function resolveModel(
  params: ResolveModelParams,
): Promise<ResolvedModel> {
  const { workspaceId, useCase, requestedModel, requireCapability } = params;

  // ---- Load all enabled models with their providers (single query) ----
  const rows = await db.aiDiscoveredModel.findMany({
    where: { workspaceId, isEnabled: true },
    include: {
      provider: {
        select: {
          id: true,
          workspaceId: true,
          provider: true,
          apiKey: true,
          baseUrl: true,
          isActive: true,
          status: true,
        },
      },
    },
  });

  // Build lookup maps
  const byModelId = new Map<string, ModelRow>();
  const byDiscoveredId = new Map<string, ModelRow>();

  for (const r of rows) {
    const p = r.provider;
    const modelRow: ModelRow = {
      id: r.id,
      modelId: r.modelId,
      providerId: r.providerId,
      providerType: r.providerType,
      isEnabled: r.isEnabled,
      providerStatus: r.providerStatus,
      health: r.health,
      visionSupport: r.visionSupport,
      functionCalling: r.functionCalling,
      reasoning: r.reasoning,
      streaming: r.streaming,
      imageSupport: r.imageSupport,
      videoSupport: r.videoSupport,
      audioSupport: r.audioSupport,
      embeddingSupport: r.embeddingSupport,
      jsonSupport: r.jsonSupport,
      inputCost: r.inputCost,
      outputCost: r.outputCost,
      contextWindow: r.contextWindow,
      _provider: p
        ? {
            id: p.id,
            workspaceId: p.workspaceId,
            provider: p.provider,
            apiKey: p.apiKey,
            baseUrl: p.baseUrl,
            isActive: p.isActive,
            status: p.status,
          }
        : null,
    };
    byModelId.set(r.modelId, modelRow);
    byDiscoveredId.set(r.id, modelRow);
  }

  /**
   * Try to resolve a model by its modelId string.
   * Returns the ResolvedModel on success, null on validation failure.
   */
  function tryResolve(modelId: string, source: SourceTag): ResolvedModel | null {
    const entry = byModelId.get(modelId);
    if (!entry) return null;
    const result = validateAndBuild(entry, workspaceId, useCase, source, requireCapability);
    return 'resolved' in result ? result.resolved : null;
  }

  // ===================================================================
  // Step 1: Requested model (explicit model ID from the caller)
  // ===================================================================
  if (requestedModel) {
    const resolved = tryResolve(requestedModel, 'request');
    if (resolved) {
      fireUsageLog(resolved);
      return resolved;
    }
    // Requested model failed validation — continue down the cascade
  }

  // ===================================================================
  // Step 2: Default model (AiDefaultModel for the useCase)
  // ===================================================================
  const defaultEntry = await db.aiDefaultModel.findUnique({
    where: { workspaceId_useCase: { workspaceId, useCase } },
  });
  if (defaultEntry?.modelId) {
    const resolved = tryResolve(defaultEntry.modelId, 'default');
    if (resolved) {
      fireUsageLog(resolved);
      return resolved;
    }
  }

  // ===================================================================
  // Step 3: Routing rule (AiRoutingRule for the useCase)
  // ===================================================================
  const rule = await db.aiRoutingRule.findUnique({
    where: { workspaceId_useCase: { workspaceId, useCase } },
  });
  if (rule && rule.isActive) {
    // 3a: Try the primary model
    if (rule.modelId) {
      const resolved = tryResolve(rule.modelId, 'routing_rule');
      if (resolved) {
        fireUsageLog(resolved);
        return resolved;
      }
    }
    // 3b: Try the fallback model from the routing rule
    if (rule.fallbackModelId) {
      const resolved = tryResolve(rule.fallbackModelId, 'routing_rule');
      if (resolved) {
        fireUsageLog(resolved);
        return resolved;
      }
    }
  }

  // ===================================================================
  // Step 4: Capability-based fallback (any enabled/available model
  //          that matches the required capability)
  // ===================================================================
  if (requireCapability) {
    const capField = USE_CASE_TO_CAPABILITY_FIELD[requireCapability];
    if (capField) {
      const candidates = rows
        .map((r) => byDiscoveredId.get(r.id)!)
        .filter((m): m is ModelRow => {
          if (!m) return false;
          if (!hasCapability(m, capField)) return false;
          if (m.providerStatus !== 'available') return false;
          if (m.health === 'offline') return false;
          if (!m._provider?.isActive) return false;
          return true;
        })
        .sort((a, b) => scoreModel(b) - scoreModel(a));

      for (const c of candidates) {
        const result = validateAndBuild(c, workspaceId, useCase, 'fallback', requireCapability);
        if ('resolved' in result) {
          fireUsageLog(result.resolved);
          return result.resolved;
        }
      }
    }
  }

  // ===================================================================
  // Step 5: Chat fallback (any enabled/available streaming-capable model)
  // ===================================================================
  const chatCandidates = rows
    .map((r) => byDiscoveredId.get(r.id)!)
    .filter((m): m is ModelRow => {
      if (!m) return false;
      if (!m.streaming) return false;
      if (m.providerStatus !== 'available') return false;
      if (m.health === 'offline') return false;
      if (!m._provider?.isActive) return false;
      return true;
    })
    .sort((a, b) => scoreModel(b) - scoreModel(a));

  for (const c of chatCandidates) {
    const result = validateAndBuild(c, workspaceId, useCase, 'fallback');
    if ('resolved' in result) {
      fireUsageLog(result.resolved);
      return result.resolved;
    }
  }

  // ===================================================================
  // Step 6: Nothing available — throw a descriptive error
  // ===================================================================
  throw new Error(
    `No AI model available for useCase="${useCase}"` +
      (requireCapability ? ` with capability="${requireCapability}"` : '') +
      ` in workspace ${workspaceId}. ` +
      'Please configure at least one active AI provider with available models.',
  );
}

// ---------------------------------------------------------------------------
// Fire-and-forget usage logging
// ---------------------------------------------------------------------------

function fireUsageLog(resolved: ResolvedModel): void {
  db.aiUsageLog
    .create({
      data: {
        workspaceId: resolved.workspaceId,
        userId: '', // Caller can supplement if user context is available
        providerId: resolved.modelProviderId,
        providerType: resolved.providerType,
        modelId: resolved.modelId,
        requestType: resolved.useCase,
        metadata: JSON.stringify({
          useCase: resolved.useCase,
          source: resolved.source,
          resolution: true,
        }),
      },
    })
    .catch(() => {
      // Never block the caller
    });
}

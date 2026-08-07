import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { validateSession } from '@/lib/auth';
import { requirePermission, logAuditEvent } from '@/lib/permissions';
import {
  CAPABILITY_CATEGORIES,
  COST_PROFILES,
  USE_CASE_TO_CAPABILITY_FIELD,
  HEALTH_PRIORITY,
  CAPABILITY_TO_USE_CASE,
} from '@/lib/ai-infra/capability-router';
import { USE_CASES } from '@/lib/ai-infra/providers';

const VALID_USE_CASES = USE_CASES.map((u) => u.id);
const VALID_PROFILE_IDS = COST_PROFILES.map((p) => p.id);

// ---------------------------------------------------------------------------
// GET — Capability categories, cost profiles, current defaults, and rules
// ---------------------------------------------------------------------------

export async function GET(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const session = await validateSession(token);
    if (!session) {
      return NextResponse.json({ error: 'Invalid session' }, { status: 401 });
    }
    const perm = requirePermission(session, 'settings:read');
    if (!perm.allowed) return perm.response;

    const [defaults, rules] = await Promise.all([
      db.aiDefaultModel.findMany({
        where: { workspaceId: session.workspaceId },
      }),
      db.aiRoutingRule.findMany({
        where: { workspaceId: session.workspaceId },
        orderBy: [{ priority: 'asc' }, { createdAt: 'desc' }],
      }),
    ]);

    return NextResponse.json({
      capabilityCategories: CAPABILITY_CATEGORIES,
      costProfiles: COST_PROFILES,
      useCases: USE_CASES,
      defaults,
      rules,
    });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// POST — Apply a cost profile
//
// Creates / updates AiDefaultModel records for every useCase by picking the
// cheapest / mid / best model depending on the selected profile.
// ---------------------------------------------------------------------------

export async function POST(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const session = await validateSession(token);
    if (!session) {
      return NextResponse.json({ error: 'Invalid session' }, { status: 401 });
    }
    const perm = requirePermission(session, 'settings:update');
    if (!perm.allowed) return perm.response;

    const body = await request.json();
    const { profileId } = body;

    if (!profileId || !VALID_PROFILE_IDS.includes(profileId)) {
      return NextResponse.json(
        { error: `Invalid profileId. Must be one of: ${VALID_PROFILE_IDS.join(', ')}` },
        { status: 400 },
      );
    }

    if (profileId === 'custom') {
      return NextResponse.json(
        { error: 'Custom profile does not support auto-apply. Use PUT to configure individual defaults.' },
        { status: 400 },
      );
    }

    // Load all viable models for this workspace
    const allModels = await db.aiDiscoveredModel.findMany({
      where: {
        workspaceId: session.workspaceId,
        isEnabled: true,
        providerStatus: 'available',
        health: { not: 'offline' },
      },
      include: {
        provider: {
          select: { id: true, isActive: true },
        },
      },
    });

    // Only consider models whose provider is active
    const viableModels = allModels.filter((m) => m.provider?.isActive);

    const results: Array<{ useCase: string; modelId: string; providerId: string }> = [];

    for (const useCase of VALID_USE_CASES) {
      const capField = USE_CASE_TO_CAPABILITY_FIELD[useCase];

      // Filter to models that support this useCase's required capability
      let candidates = viableModels;
      if (capField) {
        const withCap = viableModels.filter((m) => {
          const val = (m as Record<string, unknown>)[capField];
          return typeof val === 'boolean' && val;
        });
        // Use capability-filtered list if non-empty, otherwise fall back to all viable
        if (withCap.length > 0) {
          candidates = withCap;
        }
      }

      if (candidates.length === 0) continue;

      // Sort based on cost profile strategy
      const sorted = [...candidates].sort((a, b) => {
        const healthA = HEALTH_PRIORITY[a.health] ?? 0;
        const healthB = HEALTH_PRIORITY[b.health] ?? 0;
        const costA = a.inputCost + a.outputCost;
        const costB = b.inputCost + b.outputCost;

        switch (profileId) {
          case 'economy':
            // Cheapest first; health as tiebreaker
            if (costA !== costB) return costA - costB;
            return healthB - healthA;

          case 'balanced':
            // Prefer healthy, then cheaper, then larger context
            if (healthA !== healthB) return healthB - healthA;
            if (costA !== costB) return costA - costB;
            return (b.contextWindow || 0) - (a.contextWindow || 0);

          case 'premium':
            // Best health first, then largest context (quality proxy)
            if (healthA !== healthB) return healthB - healthA;
            return (b.contextWindow || 0) - (a.contextWindow || 0);

          case 'highest-quality':
            // Max quality: largest context, then best health
            if ((b.contextWindow || 0) !== (a.contextWindow || 0)) {
              return (b.contextWindow || 0) - (a.contextWindow || 0);
            }
            return healthB - healthA;

          default:
            return 0;
        }
      });

      const chosen = sorted[0];

      await db.aiDefaultModel.upsert({
        where: { workspaceId_useCase: { workspaceId: session.workspaceId, useCase } },
        create: {
          workspaceId: session.workspaceId,
          useCase,
          providerId: chosen.providerId,
          modelId: chosen.modelId,
        },
        update: {
          providerId: chosen.providerId,
          modelId: chosen.modelId,
        },
      });

      results.push({
        useCase,
        modelId: chosen.modelId,
        providerId: chosen.providerId,
      });
    }

    logAuditEvent({
      userId: session.user.id,
      workspaceId: session.workspaceId,
      action: 'ai_routing:apply_profile',
      resource: 'ai_routing',
      details: `Applied cost profile "${profileId}" — configured ${results.length} use case defaults`,
      status: 'success',
    });

    return NextResponse.json({
      profileId,
      configured: results.length,
      defaults: results,
    });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// PUT — Update a single default model for a useCase
//
// Accepts { useCase, modelId, providerId?, capabilityId? }.
// If capabilityId is provided instead of useCase, it is resolved to a useCase
// via the CAPABILITY_TO_USE_CASE mapping.
// ---------------------------------------------------------------------------

export async function PUT(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const session = await validateSession(token);
    if (!session) {
      return NextResponse.json({ error: 'Invalid session' }, { status: 401 });
    }
    const perm = requirePermission(session, 'settings:update');
    if (!perm.allowed) return perm.response;

    const body = await request.json();
    const { useCase, modelId, providerId, capabilityId } = body;

    // Resolve the target useCase — prefer explicit useCase, fall back to capabilityId mapping
    let resolvedUseCase = useCase;
    if (!resolvedUseCase && capabilityId) {
      resolvedUseCase = CAPABILITY_TO_USE_CASE[capabilityId];
    }

    if (!resolvedUseCase || !VALID_USE_CASES.includes(resolvedUseCase)) {
      return NextResponse.json(
        { error: `Invalid or missing useCase. Must be one of: ${VALID_USE_CASES.join(', ')}` },
        { status: 400 },
      );
    }

    if (!modelId) {
      return NextResponse.json({ error: 'modelId is required' }, { status: 400 });
    }

    // Verify the model exists, is enabled, and belongs to this workspace
    const model = await db.aiDiscoveredModel.findFirst({
      where: {
        workspaceId: session.workspaceId,
        modelId,
        isEnabled: true,
      },
    });

    if (!model) {
      return NextResponse.json(
        { error: 'Model not found, not enabled, or does not belong to this workspace.' },
        { status: 400 },
      );
    }

    // Optionally verify the model supports the required capability
    if (capabilityId) {
      const capField = USE_CASE_TO_CAPABILITY_FIELD[resolvedUseCase];
      if (capField) {
        const val = (model as Record<string, unknown>)[capField];
        if (typeof val !== 'boolean' || !val) {
          return NextResponse.json(
            { error: `Model ${modelId} does not support the "${resolvedUseCase}" capability.` },
            { status: 400 },
          );
        }
      }
    }

    // Fetch the previous default (for audit trail)
    const previous = await db.aiDefaultModel.findUnique({
      where: { workspaceId_useCase: { workspaceId: session.workspaceId, useCase: resolvedUseCase } },
    });

    // Upsert the default
    const result = await db.aiDefaultModel.upsert({
      where: { workspaceId_useCase: { workspaceId: session.workspaceId, useCase: resolvedUseCase } },
      create: {
        workspaceId: session.workspaceId,
        useCase: resolvedUseCase,
        providerId: providerId || model.providerId,
        modelId,
      },
      update: {
        providerId: providerId || model.providerId,
        modelId,
      },
    });

    // Update the isDefault flag on AiDiscoveredModel records
    if (previous && previous.modelId !== modelId) {
      // Clear the old default flag
      await db.aiDiscoveredModel.updateMany({
        where: { modelId: previous.modelId, isDefault: true, workspaceId: session.workspaceId },
        data: { isDefault: false },
      });
    }
    // Set the new default flag (always, even if it's the first default)
    await db.aiDiscoveredModel.updateMany({
      where: { modelId, workspaceId: session.workspaceId },
      data: { isDefault: true },
    });

    logAuditEvent({
      userId: session.user.id,
      workspaceId: session.workspaceId,
      action: 'ai_routing:update_default',
      resource: 'ai_default_model',
      resourceId: result.id,
      details: `Updated default for "${resolvedUseCase}": ${previous?.modelId || 'none'} → ${modelId}`,
      status: 'success',
    });

    return NextResponse.json({ default: result });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

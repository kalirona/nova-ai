import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { validateSession } from '@/lib/auth';
import { requirePermission, logAuditEvent } from '@/lib/permissions';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const VALID_MODEL_STATUSES = ['active', 'disabled', 'deprecated'] as const;
const VALID_PROVIDER_STATUSES = ['available', 'unavailable', 'deprecated', 'disabled', 'preview', 'beta', 'private'] as const;

const VALID_SORT_FIELDS = [
  'createdAt',
  'updatedAt',
  'modelId',
  'modelName',
  'contextWindow',
  'inputCost',
  'outputCost',
  'lastRefreshedAt',
] as const;

/** Maximum number of discovered models allowed per workspace */
const MAX_MODELS_PER_WORKSPACE = 5000;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function isValidModelStatus(value: string): boolean {
  return (VALID_MODEL_STATUSES as readonly string[]).includes(value);
}

/** Format a discovered model for API response */
function formatModel(m: Record<string, unknown>) {
  return {
    id: m.id,
    workspaceId: m.workspaceId,
    providerId: m.providerId,
    providerType: m.providerType,
    modelId: m.modelId,
    modelName: m.modelName,
    contextWindow: m.contextWindow,
    inputCost: m.inputCost,
    outputCost: m.outputCost,
    maxOutputTokens: m.maxOutputTokens,
    capabilities: {
      vision: m.visionSupport,
      functionCalling: m.functionCalling,
      reasoning: m.reasoning,
      streaming: m.streaming,
      json: m.jsonSupport,
      image: m.imageSupport,
      video: m.videoSupport,
      audio: m.audioSupport,
      embedding: m.embeddingSupport,
    },
    isFavorite: m.isFavorite,
    isEnabled: m.isEnabled,
    isDefault: m.isDefault,
    status: m.status,
    providerStatus: m.providerStatus,
    health: m.health,
    providerVerified: m.providerVerified,
    lastTestedAt: m.lastTestedAt ? new Date(m.lastTestedAt as string).toISOString() : null,
    latencyMs: m.latencyMs,
    lastRefreshedAt: new Date(m.lastRefreshedAt as string).toISOString(),
    createdAt: new Date(m.createdAt as string).toISOString(),
    updatedAt: new Date(m.updatedAt as string).toISOString(),
    provider: m.provider
      ? {
          id: (m.provider as Record<string, unknown>).id,
          name: (m.provider as Record<string, unknown>).name,
          providerType: (m.provider as Record<string, unknown>).provider,
          status: (m.provider as Record<string, unknown>).status,
          isActive: (m.provider as Record<string, unknown>).isActive,
        }
      : null,
  };
}

/** Extract and validate session, return error response or session */
async function getSession(request: NextRequest) {
  const token = request.headers.get('authorization')?.replace('Bearer ', '');
  if (!token) return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  const session = await validateSession(token);
  if (!session) return { error: NextResponse.json({ error: 'Invalid session' }, { status: 401 }) };
  return { session };
}

/** Clamp an integer between min and max */
function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : fallback;
  return Math.max(min, Math.min(max, n));
}

/** Clamp a float between min and max */
function clampFloat(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  return Math.max(min, Math.min(max, n));
}

// ---------------------------------------------------------------------------
// GET — List discovered models with filtering, sorting, and pagination
// ---------------------------------------------------------------------------

export async function GET(request: NextRequest) {
  try {
    const result = await getSession(request);
    if ('error' in result) return result.error;

    const permCheck = requirePermission(result.session, 'settings:read');
    if (!permCheck.allowed) return permCheck.response;

    const { searchParams } = new URL(request.url);
    const workspaceId = result.session.workspaceId;

    // --- Query params ---
    const providerId    = searchParams.get('providerId') || undefined;
    const providerType  = searchParams.get('providerType') || undefined;
    const status        = searchParams.get('status') || undefined;
    const isEnabled     = searchParams.get('isEnabled');
    const isFavorite    = searchParams.get('isFavorite');
    const hasVision     = searchParams.get('vision');
    const hasReasoning  = searchParams.get('reasoning');
    const hasFunctionCalling = searchParams.get('functionCalling');
    const search        = searchParams.get('search')?.trim() || undefined;
    const sortBy        = searchParams.get('sortBy') || 'createdAt';
    const sortOrder     = searchParams.get('sortOrder') === 'asc' ? 'asc' : 'desc';
    const page          = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
    const limit         = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '50', 10) || 50));
    const includeProvider = searchParams.get('includeProvider') === 'true';

    // --- Build where clause ---
    const where: Record<string, unknown> = { workspaceId };

    if (providerId) where.providerId = providerId;
    if (providerType) where.providerType = providerType;
    if (status && isValidModelStatus(status)) where.status = status;
    if (isEnabled === 'true') where.isEnabled = true;
    else if (isEnabled === 'false') where.isEnabled = false;
    if (isFavorite === 'true') where.isFavorite = true;
    else if (isFavorite === 'false') where.isFavorite = false;
    if (hasVision === 'true') where.visionSupport = true;
    if (hasReasoning === 'true') where.reasoning = true;
    if (hasFunctionCalling === 'true') where.functionCalling = true;
    if (search) {
      where.OR = [
        { modelId: { contains: search } },
        { modelName: { contains: search } },
      ];
    }

    // --- Validate sort field ---
    const orderBy = VALID_SORT_FIELDS.includes(sortBy as (typeof VALID_SORT_FIELDS)[number])
      ? { [sortBy]: sortOrder }
      : { createdAt: 'desc' as const };

    // --- Execute queries ---
    const [models, total] = await Promise.all([
      db.aiDiscoveredModel.findMany({
        where,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
        include: includeProvider
          ? {
              provider: {
                select: {
                  id: true,
                  name: true,
                  provider: true,
                  status: true,
                  isActive: true,
                },
              },
            }
          : undefined,
      }),
      db.aiDiscoveredModel.count({ where }),
    ]);

    // --- Compute summary stats ---
    const [totalCount, activeCount, favoriteCount, enabledCount, providerTypeCounts] = await Promise.all([
      db.aiDiscoveredModel.count({ where: { workspaceId } }),
      db.aiDiscoveredModel.count({ where: { workspaceId, status: 'active' } }),
      db.aiDiscoveredModel.count({ where: { workspaceId, isFavorite: true } }),
      db.aiDiscoveredModel.count({ where: { workspaceId, isEnabled: true } }),
      db.aiDiscoveredModel.groupBy({
        by: ['providerType'],
        where: { workspaceId },
        _count: { id: true },
      }),
    ]);

    const providerTypeMap: Record<string, number> = {};
    for (const row of providerTypeCounts) {
      providerTypeMap[row.providerType] = row._count.id;
    }

    // --- Format response ---
    const formatted = models.map((m) => formatModel(m));

    return NextResponse.json({
      models: formatted,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
      summary: {
        total: totalCount,
        active: activeCount,
        favorites: favoriteCount,
        enabled: enabledCount,
        byProviderType: providerTypeMap,
      },
    });
  } catch (error) {
    console.error('AI Infra Models GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// POST — Manually register a discovered model
// ---------------------------------------------------------------------------

export async function POST(request: NextRequest) {
  try {
    const result = await getSession(request);
    if ('error' in result) return result.error;

    const permCheck = requirePermission(result.session, 'settings:update');
    if (!permCheck.allowed) return permCheck.response;

    const workspaceId = result.session.workspaceId;
    const body = await request.json();

    const {
      providerId,
      modelId,
      modelName,
      contextWindow,
      inputCost,
      outputCost,
      maxOutputTokens,
      visionSupport,
      functionCalling,
      reasoning,
      streaming,
      isEnabled,
      isFavorite,
      isDefault,
    } = body;

    // --- Validation ---
    if (!providerId || typeof providerId !== 'string') {
      return NextResponse.json({ error: 'Provider ID is required' }, { status: 400 });
    }
    if (!modelId || typeof modelId !== 'string' || modelId.trim().length === 0) {
      return NextResponse.json({ error: 'Model ID is required' }, { status: 400 });
    }
    if (modelId.length > 200) {
      return NextResponse.json({ error: 'Model ID must be 200 characters or less' }, { status: 400 });
    }
    if (modelName && typeof modelName === 'string' && modelName.length > 200) {
      return NextResponse.json({ error: 'Model name must be 200 characters or less' }, { status: 400 });
    }

    // --- Verify provider ownership ---
    const provider = await db.aiProvider.findUnique({
      where: { id: providerId },
    });
    if (!provider || provider.workspaceId !== workspaceId) {
      return NextResponse.json({ error: 'Provider not found' }, { status: 404 });
    }

    // Check workspace model limit
    const modelCount = await db.aiDiscoveredModel.count({ where: { workspaceId } });
    if (modelCount >= MAX_MODELS_PER_WORKSPACE) {
      return NextResponse.json(
        { error: `Maximum of ${MAX_MODELS_PER_WORKSPACE} models per workspace reached` },
        { status: 400 },
      );
    }

    // Check for duplicate modelId under the same provider
    const existing = await db.aiDiscoveredModel.findUnique({
      where: { providerId_modelId: { providerId, modelId: modelId.trim() } },
    });
    if (existing) {
      return NextResponse.json(
        { error: 'This model already exists for the given provider' },
        { status: 409 },
      );
    }

    // If setting as default, clear other defaults for this provider
    if (isDefault === true) {
      await db.aiDiscoveredModel.updateMany({
        where: { providerId, isDefault: true },
        data: { isDefault: false },
      });
    }

    // --- Create model ---
    const created = await db.aiDiscoveredModel.create({
      data: {
        workspaceId,
        providerId,
        providerType: provider.provider,
        modelId: modelId.trim(),
        modelName: modelName?.trim() || modelId.trim(),
        contextWindow: clampInt(contextWindow, 0, 10000000, 0),
        inputCost: clampFloat(inputCost, 0, 10000, 0),
        outputCost: clampFloat(outputCost, 0, 10000, 0),
        maxOutputTokens: clampInt(maxOutputTokens, 0, 10000000, 0),
        visionSupport: typeof visionSupport === 'boolean' ? visionSupport : false,
        functionCalling: typeof functionCalling === 'boolean' ? functionCalling : false,
        reasoning: typeof reasoning === 'boolean' ? reasoning : false,
        streaming: typeof streaming === 'boolean' ? streaming : true,
        isEnabled: typeof isEnabled === 'boolean' ? isEnabled : true,
        isFavorite: typeof isFavorite === 'boolean' ? isFavorite : false,
        isDefault: isDefault === true,
        status: 'active',
      },
      include: {
        provider: {
          select: {
            id: true,
            name: true,
            provider: true,
            status: true,
            isActive: true,
          },
        },
      },
    });

    await logAuditEvent({
      userId: result.session.user.id,
      workspaceId,
      action: 'ai_model:create',
      resource: 'ai_discovered_model',
      resourceId: created.id,
      details: `Registered model "${created.modelId}" under provider "${provider.name}"`,
      ip: request.headers.get('x-forwarded-for') || undefined,
      userAgent: request.headers.get('user-agent') || undefined,
      status: 'success',
    });

    return NextResponse.json({ model: formatModel(created) }, { status: 201 });
  } catch (error) {
    console.error('AI Infra Models POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// PUT — Update a discovered model
// ---------------------------------------------------------------------------

export async function PUT(request: NextRequest) {
  try {
    const result = await getSession(request);
    if ('error' in result) return result.error;

    const permCheck = requirePermission(result.session, 'settings:update');
    if (!permCheck.allowed) return permCheck.response;

    const workspaceId = result.session.workspaceId;
    const body = await request.json();

    const {
      id,
      modelName,
      contextWindow,
      inputCost,
      outputCost,
      maxOutputTokens,
      visionSupport,
      functionCalling,
      reasoning,
      streaming,
      isEnabled,
      isFavorite,
      isDefault,
      status,
    } = body;

    if (!id || typeof id !== 'string') {
      return NextResponse.json({ error: 'Model ID is required' }, { status: 400 });
    }

    // --- Verify ownership ---
    const existing = await db.aiDiscoveredModel.findUnique({
      where: { id },
    });
    if (!existing || existing.workspaceId !== workspaceId) {
      return NextResponse.json({ error: 'Model not found' }, { status: 404 });
    }

    // --- Validation ---
    if (modelName !== undefined) {
      if (typeof modelName !== 'string' || modelName.trim().length === 0) {
        return NextResponse.json({ error: 'Model name cannot be empty' }, { status: 400 });
      }
      if (modelName.length > 200) {
        return NextResponse.json({ error: 'Model name must be 200 characters or less' }, { status: 400 });
      }
    }

    if (status !== undefined && !isValidModelStatus(status)) {
      return NextResponse.json(
        { error: `Invalid status. Must be one of: ${VALID_MODEL_STATUSES.join(', ')}` },
        { status: 400 },
      );
    }

    // If setting as default, clear other defaults for the same provider
    if (isDefault === true && !existing.isDefault) {
      await db.aiDiscoveredModel.updateMany({
        where: { providerId: existing.providerId, isDefault: true },
        data: { isDefault: false },
      });
    }

    // If enabling, verify the model is available (not unavailable/deprecated)
    if (isEnabled === true && !existing.isEnabled) {
      if (existing.providerStatus === 'unavailable' || existing.providerStatus === 'deprecated' || existing.providerStatus === 'private') {
        return NextResponse.json(
          { error: `Cannot enable model: providerStatus is "${existing.providerStatus}". Unavailable models cannot be enabled.` },
          { status: 400 },
        );
      }
    }

    // --- Build update data ---
    const updateData: Record<string, unknown> = {};

    // If disabling, also clear default
    if (isEnabled === false && existing.isEnabled && existing.isDefault) {
      updateData.isDefault = false;
    }
    if (modelName !== undefined) updateData.modelName = modelName.trim();
    if (contextWindow !== undefined) updateData.contextWindow = clampInt(contextWindow, 0, 10000000, 0);
    if (inputCost !== undefined) updateData.inputCost = clampFloat(inputCost, 0, 10000, 0);
    if (outputCost !== undefined) updateData.outputCost = clampFloat(outputCost, 0, 10000, 0);
    if (maxOutputTokens !== undefined) updateData.maxOutputTokens = clampInt(maxOutputTokens, 0, 10000000, 0);
    if (visionSupport !== undefined) updateData.visionSupport = Boolean(visionSupport);
    if (functionCalling !== undefined) updateData.functionCalling = Boolean(functionCalling);
    if (reasoning !== undefined) updateData.reasoning = Boolean(reasoning);
    if (streaming !== undefined) updateData.streaming = Boolean(streaming);
    if (isEnabled !== undefined) updateData.isEnabled = Boolean(isEnabled);
    if (isFavorite !== undefined) updateData.isFavorite = Boolean(isFavorite);
    if (isDefault !== undefined) updateData.isDefault = Boolean(isDefault);
    if (status !== undefined) updateData.status = status;

    // --- Update model ---
    const updated = await db.aiDiscoveredModel.update({
      where: { id },
      data: updateData,
      include: {
        provider: {
          select: {
            id: true,
            name: true,
            provider: true,
            status: true,
            isActive: true,
          },
        },
      },
    });

    // Build audit details — specific action names for toggles
    let auditAction = 'ai_model:update';
    let auditDetails = `Updated model "${updated.modelId}" — changed: ${Object.keys(updateData).join(', ')}`;
    if ('isEnabled' in updateData) {
      auditAction = updateData.isEnabled ? 'ai_model:enable' : 'ai_model:disable';
      auditDetails = `${updateData.isEnabled ? 'Enabled' : 'Disabled'} model "${updated.modelId}" — excluded from routing: ${!updateData.isEnabled}`;
    } else if ('isDefault' in updateData) {
      auditAction = 'ai_model:set_default';
      auditDetails = `Set "${updated.modelId}" as default model`;
    } else if ('isFavorite' in updateData) {
      auditAction = 'ai_model:toggle_favorite';
      auditDetails = `${updateData.isFavorite ? 'Favorited' : 'Unfavorited'} model "${updated.modelId}"`;
    }

    await logAuditEvent({
      userId: result.session.user.id,
      workspaceId,
      action: auditAction,
      resource: 'ai_discovered_model',
      resourceId: id,
      details: auditDetails,
      ip: request.headers.get('x-forwarded-for') || undefined,
      userAgent: request.headers.get('user-agent') || undefined,
      status: 'success',
    });

    return NextResponse.json({ model: formatModel(updated) });
  } catch (error) {
    console.error('AI Infra Models PUT error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// DELETE — Remove a discovered model
// ---------------------------------------------------------------------------

export async function DELETE(request: NextRequest) {
  try {
    const result = await getSession(request);
    if ('error' in result) return result.error;

    const permCheck = requirePermission(result.session, 'settings:update');
    if (!permCheck.allowed) return permCheck.response;

    const workspaceId = result.session.workspaceId;
    const { searchParams } = new URL(request.url);
    const modelId = searchParams.get('id');

    if (!modelId || typeof modelId !== 'string') {
      return NextResponse.json({ error: 'Model ID is required' }, { status: 400 });
    }

    // --- Verify ownership ---
    const existing = await db.aiDiscoveredModel.findUnique({
      where: { id: modelId },
    });
    if (!existing || existing.workspaceId !== workspaceId) {
      return NextResponse.json({ error: 'Model not found' }, { status: 404 });
    }

    // --- Check if model is referenced by routing rules ---
    const routingRuleCount = await db.aiRoutingRule.count({
      where: {
        workspaceId,
        OR: [
          { modelId: existing.modelId, providerId: existing.providerId },
          { fallbackModelId: existing.modelId, fallbackProviderId: existing.providerId },
        ],
      },
    });
    if (routingRuleCount > 0) {
      return NextResponse.json(
        { error: `Cannot delete model: it is referenced by ${routingRuleCount} routing rule(s). Remove those references first.` },
        { status: 409 },
      );
    }

    // --- Check if model is referenced by default model config ---
    const defaultModelCount = await db.aiDefaultModel.count({
      where: {
        workspaceId,
        modelId: existing.modelId,
        providerId: existing.providerId,
      },
    });
    if (defaultModelCount > 0) {
      return NextResponse.json(
        { error: `Cannot delete model: it is set as the default for ${defaultModelCount} use case(s). Change the defaults first.` },
        { status: 409 },
      );
    }

    // --- Delete model ---
    await db.aiDiscoveredModel.delete({
      where: { id: modelId },
    });

    await logAuditEvent({
      userId: result.session.user.id,
      workspaceId,
      action: 'ai_model:delete',
      resource: 'ai_discovered_model',
      resourceId: modelId,
      details: `Deleted model "${existing.modelId}" from provider "${existing.providerType}"`,
      ip: request.headers.get('x-forwarded-for') || undefined,
      userAgent: request.headers.get('user-agent') || undefined,
      status: 'success',
    });

    return NextResponse.json({ success: true, deletedId: modelId });
  } catch (error) {
    console.error('AI Infra Models DELETE error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

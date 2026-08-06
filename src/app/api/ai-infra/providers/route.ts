import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { validateSession } from '@/lib/auth';
import { requirePermission, logAuditEvent } from '@/lib/permissions';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** Valid provider type values — must match Prisma schema comment */
const VALID_PROVIDERS = [
  'openai',
  'anthropic',
  'google-gemini',
  'xai',
  'deepseek',
  'groq',
  'mistral',
  'cohere',
  'ollama',
  'lm-studio',
  'azure-openai',
  'aws-bedrock',
  'together-ai',
  'fireworks-ai',
  'cerebras',
  'openrouter',
  'openai-compatible',
] as const;

type ProviderType = (typeof VALID_PROVIDERS)[number];

const VALID_STATUS_VALUES = ['active', 'inactive', 'error'] as const;
// Default base URLs per provider type (used when none supplied)
const PROVIDER_DEFAULTS: Partial<Record<ProviderType, { baseUrl: string }>> = {
  openai:           { baseUrl: 'https://api.openai.com/v1' },
  anthropic:        { baseUrl: 'https://api.anthropic.com/v1' },
  'google-gemini':  { baseUrl: 'https://generativelanguage.googleapis.com/v1beta' },
  xai:              { baseUrl: 'https://api.x.ai/v1' },
  deepseek:         { baseUrl: 'https://api.deepseek.com/v1' },
  groq:             { baseUrl: 'https://api.groq.com/openai/v1' },
  mistral:          { baseUrl: 'https://api.mistral.ai/v1' },
  cohere:           { baseUrl: 'https://api.cohere.ai/v1' },
  ollama:           { baseUrl: 'http://localhost:11434/v1' },
  'lm-studio':      { baseUrl: 'http://localhost:1234/v1' },
  'together-ai':    { baseUrl: 'https://api.together.xyz/v1' },
  'fireworks-ai':   { baseUrl: 'https://api.fireworks.ai/inference/v1' },
  cerebras:         { baseUrl: 'https://api.cerebras.ai/v1' },
  openrouter:       { baseUrl: 'https://openrouter.ai/api/v1' },
  'openai-compatible': { baseUrl: '' },
};

/** Maximum number of providers allowed per workspace */
const MAX_PROVIDERS_PER_WORKSPACE = 50;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Mask API key: show first 3 + ... + last 4 */
function maskApiKey(key: string): string {
  if (!key || key.length <= 8) return '****';
  return `${key.slice(0, 3)}...${key.slice(-4)}`;
}

/** Validate that a provider type string is known */
function isValidProvider(value: string): value is ProviderType {
  return (VALID_PROVIDERS as readonly string[]).includes(value);
}

/** Validate status value */
function isValidStatus(value: string): boolean {
  return (VALID_STATUS_VALUES as readonly string[]).includes(value);
}

/** Safely parse JSON fields that might arrive as string or object */
function toJsonString(value: unknown): string {
  if (value === undefined || value === null) return '[]';
  if (typeof value === 'string') return value;
  try {
    return JSON.stringify(value);
  } catch {
    return '[]';
  }
}

/** Clamp an integer between min and max */
function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : fallback;
  return Math.max(min, Math.min(max, n));
}

/** Format a provider for API response — masks sensitive fields */
function formatProvider(p: {
  id: string;
  workspaceId: string;
  name: string;
  provider: string;
  apiKey: string;
  baseUrl: string;
  selectedModel: string;
  isActive: boolean;
  models: string;
  organizationId: string;
  projectId: string;
  region: string;
  timeout: number;
  retryCount: number;
  streamingSupport: boolean;
  visionSupport: boolean;
  embeddingSupport: boolean;
  audioSupport: boolean;
  imageGenSupport: boolean;
  videoGenSupport: boolean;
  reasoningSupport: boolean;
  status: string;
  lastTestAt: Date | null;
  lastTestResult: string;
  lastError: string;
  createdAt: Date;
  updatedAt: Date;
  _count?: { models_registry: number };
}) {
  return {
    id: p.id,
    workspaceId: p.workspaceId,
    name: p.name.trim(),
    provider: p.provider,
    apiKey: maskApiKey(p.apiKey),
    hasApiKey: !!p.apiKey && p.apiKey.length > 0,
    baseUrl: p.baseUrl,
    selectedModel: p.selectedModel,
    isActive: p.isActive,
    models: p.models,
    modelCount: p._count?.models_registry ?? 0,
    organizationId: p.organizationId,
    projectId: p.projectId,
    region: p.region,
    timeout: p.timeout,
    retryCount: p.retryCount,
    streamingSupport: p.streamingSupport,
    visionSupport: p.visionSupport,
    embeddingSupport: p.embeddingSupport,
    audioSupport: p.audioSupport,
    imageGenSupport: p.imageGenSupport,
    videoGenSupport: p.videoGenSupport,
    reasoningSupport: p.reasoningSupport,
    status: p.status,
    lastTestAt: p.lastTestAt?.toISOString() ?? null,
  lastTestResult: p.lastTestResult || null,
    lastError: p.lastError || null,
  createdAt: p.createdAt.toISOString(),
  updatedAt: p.updatedAt.toISOString(),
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

// ---------------------------------------------------------------------------
// GET — List providers with filtering, sorting, and pagination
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
  const providerType   = searchParams.get('provider') || undefined;
  const status         = searchParams.get('status') || undefined;
  const isActive       = searchParams.get('isActive');
  const search         = searchParams.get('search')?.trim() || undefined;
  const sortBy         = searchParams.get('sortBy') || 'createdAt';
  const sortOrder      = searchParams.get('sortOrder') === 'asc' ? 'asc' : 'desc';
  const page           = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
  const limit          = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '50', 10) || 50));
  const includeUsage   = searchParams.get('includeUsage') === 'true';

    // --- Build where clause ---
    const where: Record<string, unknown> = { workspaceId };

    if (providerType && isValidProvider(providerType)) {
      where.provider = providerType;
    }
    if (status && isValidStatus(status)) {
      where.status = status;
    }
    if (isActive === 'true') {
      where.isActive = true;
    } else if (isActive === 'false') {
      where.isActive = false;
    }
    if (search) {
      where.name = { contains: search };
    }

    // --- Validate sort field ---
    const allowedSortFields = ['createdAt', 'updatedAt', 'name', 'provider', 'status', 'lastTestAt', 'timeout'];
    const orderBy = allowedSortFields.includes(sortBy)
      ? { [sortBy]: sortOrder }
      : { createdAt: 'desc' as const };

    // --- Execute queries ---
    const [providers, total] = await Promise.all([
      db.aiProvider.findMany({
        where,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
        include: {
          _count: { select: { models_registry: true } },
        },
      }),
      db.aiProvider.count({ where }),
    ]);

    // --- Optionally include usage stats for each provider ---
    let usageMap: Record<string, { totalRequests: number; totalTokens: number; totalCost: number; successRate: number }> = {};
    if (includeUsage && providers.length > 0) {
      const providerIds = providers.map((p) => p.id);
      const usageRows = await db.aiUsageLog.groupBy({
        by: ['providerId'],
        where: { providerId: { in: providerIds } },
        _sum: { totalTokens: true, costUsd: true },
        _count: { id: true },
      });

      // Also get success count per provider
      const successRows = await db.aiUsageLog.groupBy({
        by: ['providerId'],
        where: { providerId: { in: providerIds }, success: true },
        _count: { id: true },
      });

      const successMap: Record<string, number> = {};
      for (const row of successRows) {
        if (row.providerId) successMap[row.providerId] = row._count.id;
      }

      for (const row of usageRows) {
        if (!row.providerId) continue;
        const totalReqs = row._count.id;
        usageMap[row.providerId] = {
          totalRequests: totalReqs,
          totalTokens: row._sum.totalTokens ?? 0,
          totalCost: row._sum.costUsd ?? 0,
          successRate: totalReqs > 0 ? (successMap[row.providerId] ?? 0) / totalReqs : 0,
        };
      }
    }

    // --- Include health check status ---
    const healthChecks = providers.length > 0
      ? await db.aiHealthCheck.findMany({
          where: { workspaceId, providerId: { in: providers.map((p) => p.id) } },
        })
      : [];
    const healthMap: Record<string, { status: string; averageLatencyMs: number; uptimePercent: number; lastCheckedAt: string | null }> = {};
    for (const hc of healthChecks) {
      healthMap[hc.providerId] = {
        status: hc.status,
        averageLatencyMs: hc.averageLatencyMs,
        uptimePercent: hc.uptimePercent,
        lastCheckedAt: hc.lastCheckedAt?.toISOString() ?? null,
      };
    }

    // --- Format response ---
    const formatted = providers.map((p) => ({
      ...formatProvider(p),
      usage: includeUsage ? (usageMap[p.id] ?? { totalRequests: 0, totalTokens: 0, totalCost: 0, successRate: 0 }) : undefined,
      health: healthMap[p.id] ?? null,
    }));

    return NextResponse.json({
      providers: formatted,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('AI Infra Providers GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// POST — Create a new AI provider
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
      name,
      provider,
      apiKey,
      baseUrl,
      selectedModel,
      models,
      organizationId,
      projectId,
      region,
      timeout,
      retryCount,
      streamingSupport,
      visionSupport,
      embeddingSupport,
      audioSupport,
      imageGenSupport,
      videoGenSupport,
      reasoningSupport,
      isActive,
    } = body;

    // --- Validation ---
    if (!name || typeof name !== 'string' || name.trim().length === 0) {
      return NextResponse.json({ error: 'Provider name is required' }, { status: 400 });
    }
    if (name.length > 100) {
      return NextResponse.json({ error: 'Provider name must be 100 characters or less' }, { status: 400 });
    }
    if (!provider || !isValidProvider(provider)) {
      return NextResponse.json(
        { error: `Invalid provider type. Must be one of: ${VALID_PROVIDERS.join(', ')}` },
        { status: 400 },
      );
    }
    if (!apiKey || typeof apiKey !== 'string' || apiKey.trim().length === 0) {
      return NextResponse.json({ error: 'API key is required' }, { status: 400 });
    }
    if (apiKey.length > 2000) {
      return NextResponse.json({ error: 'API key is too long' }, { status: 400 });
    }

    // Check workspace provider limit
    const providerCount = await db.aiProvider.count({ where: { workspaceId } });
    if (providerCount >= MAX_PROVIDERS_PER_WORKSPACE) {
      return NextResponse.json(
        { error: `Maximum of ${MAX_PROVIDERS_PER_WORKSPACE} providers per workspace reached` },
        { status: 400 },
      );
    }

    // Check for duplicate name within workspace
    const existingWithName = await db.aiProvider.findFirst({
      where: { workspaceId, name: name.trim() },
    });
    if (existingWithName) {
      return NextResponse.json({ error: 'A provider with this name already exists in this workspace' }, { status: 409 });
    }

    // Default base URL if not provided
    const resolvedBaseUrl = baseUrl?.trim() || PROVIDER_DEFAULTS[provider]?.baseUrl || '';

    // If this provider should be active, deactivate all others first
    if (isActive === true) {
      await db.aiProvider.updateMany({
        where: { workspaceId, id: { not: 'none' } },
        data: { isActive: false },
      });
    }

    // --- Create provider ---
    const created = await db.aiProvider.create({
      data: {
        workspaceId,
        name: name.trim(),
        provider,
        apiKey: apiKey.trim(),
        baseUrl: resolvedBaseUrl,
        selectedModel: selectedModel?.trim() || '',
        models: toJsonString(models),
        organizationId: organizationId?.trim() || '',
        projectId: projectId?.trim() || '',
        region: region?.trim() || '',
        timeout: clampInt(timeout, 1000, 120000, 30000),
        retryCount: clampInt(retryCount, 0, 10, 3),
        streamingSupport: typeof streamingSupport === 'boolean' ? streamingSupport : true,
        visionSupport: typeof visionSupport === 'boolean' ? visionSupport : false,
        embeddingSupport: typeof embeddingSupport === 'boolean' ? embeddingSupport : false,
        audioSupport: typeof audioSupport === 'boolean' ? audioSupport : false,
        imageGenSupport: typeof imageGenSupport === 'boolean' ? imageGenSupport : false,
        videoGenSupport: typeof videoGenSupport === 'boolean' ? videoGenSupport : false,
        reasoningSupport: typeof reasoningSupport === 'boolean' ? reasoningSupport : false,
        isActive: isActive === true,
        status: 'active',
      },
      include: { _count: { select: { models_registry: true } } },
    });

    await logAuditEvent({
      userId: result.session.user.id,
      workspaceId,
      action: 'ai_provider:create',
      resource: 'ai_provider',
      resourceId: created.id,
      details: `Created AI provider "${created.name}" (${created.provider})`,
      ip: request.headers.get('x-forwarded-for') || undefined,
      userAgent: request.headers.get('user-agent') || undefined,
      status: 'success',
    });

    return NextResponse.json({ provider: formatProvider(created) }, { status: 201 });
  } catch (error) {
    console.error('AI Infra Providers POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// PUT — Update an existing AI provider
// ---------------------------------------------------------------------------

export async function PUT(request: NextRequest) {
  try {
    const result = await getSession(request);
    if ('error' in result) return result.error;

    const permCheck = requirePermission(result.session, 'settings:update');
    if (!permCheck.allowed) return permCheck.response;

    const workspaceId = result.session.workspaceId;
    const body = await request.json();
    const { id, name, provider, apiKey, baseUrl, selectedModel, models, organizationId, projectId,
            region, timeout, retryCount, streamingSupport, visionSupport, embeddingSupport,
            audioSupport, imageGenSupport, videoGenSupport, reasoningSupport, isActive, status } = body;

    if (!id || typeof id !== 'string') {
      return NextResponse.json({ error: 'Provider id is required' }, { status: 400 });
    }

    // --- Verify ownership ---
    const existing = await db.aiProvider.findUnique({
      where: { id },
      include: { _count: { select: { models_registry: true } } },
    });
    if (!existing || existing.workspaceId !== workspaceId) {
      return NextResponse.json({ error: 'Provider not found' }, { status: 404 });
    }

    // --- Validation ---
    if (name !== undefined) {
      if (typeof name !== 'string' || name.trim().length === 0) {
        return NextResponse.json({ error: 'Provider name cannot be empty' }, { status: 400 });
      }
      if (name.length > 100) {
        return NextResponse.json({ error: 'Provider name must be 100 characters or less' }, { status: 400 });
      }
      // Check duplicate name (excluding current)
      const duplicate = await db.aiProvider.findFirst({
        where: { workspaceId, name: name.trim(), id: { not: id } },
      });
      if (duplicate) {
        return NextResponse.json({ error: 'A provider with this name already exists' }, { status: 409 });
      }
    }

    if (provider !== undefined && !isValidProvider(provider)) {
      return NextResponse.json(
        { error: `Invalid provider type. Must be one of: ${VALID_PROVIDERS.join(', ')}` },
        { status: 400 },
      );
    }

    if (apiKey !== undefined) {
      if (typeof apiKey !== 'string' || (apiKey !== '' && apiKey.trim().length === 0)) {
        return NextResponse.json({ error: 'API key must be a non-empty string' }, { status: 400 });
      }
      if (apiKey.length > 2000) {
        return NextResponse.json({ error: 'API key is too long' }, { status: 400 });
      }
    }

    if (status !== undefined && !isValidStatus(status)) {
      return NextResponse.json({ error: 'Status must be one of: active, inactive, error' }, { status: 400 });
    }

    // --- Build update data ---
    const updateData: Record<string, unknown> = { updatedAt: new Date() };

    if (name !== undefined) updateData.name = name.trim();
    if (provider !== undefined) updateData.provider = provider;
    if (apiKey !== undefined && apiKey !== '') updateData.apiKey = apiKey.trim();
    if (baseUrl !== undefined) updateData.baseUrl = baseUrl;
    if (selectedModel !== undefined) updateData.selectedModel = selectedModel;
    if (models !== undefined) updateData.models = toJsonString(models);
    if (organizationId !== undefined) updateData.organizationId = organizationId;
    if (projectId !== undefined) updateData.projectId = projectId;
    if (region !== undefined) updateData.region = region;
    if (timeout !== undefined) updateData.timeout = clampInt(timeout, 1000, 120000, existing.timeout);
    if (retryCount !== undefined) updateData.retryCount = clampInt(retryCount, 0, 10, existing.retryCount);
    if (streamingSupport !== undefined) updateData.streamingSupport = Boolean(streamingSupport);
    if (visionSupport !== undefined) updateData.visionSupport = Boolean(visionSupport);
    if (embeddingSupport !== undefined) updateData.embeddingSupport = Boolean(embeddingSupport);
    if (audioSupport !== undefined) updateData.audioSupport = Boolean(audioSupport);
    if (imageGenSupport !== undefined) updateData.imageGenSupport = Boolean(imageGenSupport);
    if (videoGenSupport !== undefined) updateData.videoGenSupport = Boolean(videoGenSupport);
    if (reasoningSupport !== undefined) updateData.reasoningSupport = Boolean(reasoningSupport);
    if (status !== undefined) updateData.status = status;

    // Clear error state when status changes to active
    if (status === 'active') {
      updateData.lastError = '';
    }

    // --- Handle isActive toggle (only one active at a time) ---
    if (isActive === true) {
      await db.aiProvider.updateMany({
        where: { workspaceId, id: { not: id } },
        data: { isActive: false },
      });
      updateData.isActive = true;
    } else if (isActive === false) {
      updateData.isActive = false;
    }

    // --- Execute update ---
    const updated = await db.aiProvider.update({
      where: { id },
      data: updateData,
      include: { _count: { select: { models_registry: true } } },
    });

    await logAuditEvent({
      userId: result.session.user.id,
      workspaceId,
      action: 'ai_provider:update',
      resource: 'ai_provider',
      resourceId: id,
      details: `Updated AI provider "${updated.name}" (${updated.provider})`,
      ip: request.headers.get('x-forwarded-for') || undefined,
      userAgent: request.headers.get('user-agent') || undefined,
      status: 'success',
    });

    return NextResponse.json({ provider: formatProvider(updated) });
  } catch (error) {
    console.error('AI Infra Providers PUT error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// DELETE — Remove an AI provider
// ---------------------------------------------------------------------------

export async function DELETE(request: NextRequest) {
  try {
    const result = await getSession(request);
    if ('error' in result) return result.error;

    const permCheck = requirePermission(result.session, 'settings:update');
    if (!permCheck.allowed) return permCheck.response;

    const workspaceId = result.session.workspaceId;
    const body = await request.json();
    const { id, ids } = body;

    // --- Single delete ---
    if (id) {
      if (typeof id !== 'string') {
        return NextResponse.json({ error: 'Invalid provider id' }, { status: 400 });
      }

      const existing = await db.aiProvider.findUnique({ where: { id } });
      if (!existing || existing.workspaceId !== workspaceId) {
        return NextResponse.json({ error: 'Provider not found' }, { status: 404 });
      }

      // Clean up related records
      await Promise.all([
        db.aiDiscoveredModel.deleteMany({ where: { providerId: id } }),
        db.aiHealthCheck.deleteMany({ where: { providerId: id } }),
        db.aiRoutingRule.deleteMany({ where: { providerId: id } }),
        db.aiRoutingRule.deleteMany({ where: { fallbackProviderId: id } }),
        db.aiDefaultModel.deleteMany({ where: { providerId: id } }),
      ]);

      await db.aiProvider.delete({ where: { id } });

      await logAuditEvent({
        userId: result.session.user.id,
        workspaceId,
        action: 'ai_provider:delete',
        resource: 'ai_provider',
        resourceId: id,
        details: `Deleted AI provider "${existing.name}" (${existing.provider})`,
        ip: request.headers.get('x-forwarded-for') || undefined,
        userAgent: request.headers.get('user-agent') || undefined,
        status: 'success',
      });

      return NextResponse.json({ success: true, deleted: id });
    }

    // --- Bulk delete ---
    if (ids && Array.isArray(ids) && ids.length > 0) {
      if (ids.length > 50) {
        return NextResponse.json({ error: 'Cannot delete more than 50 providers at once' }, { status: 400 });
      }

      // Verify all ids belong to this workspace
      const providers = await db.aiProvider.findMany({
        where: { id: { in: ids }, workspaceId },
        select: { id: true, name: true, provider: true },
      });

      if (providers.length === 0) {
        return NextResponse.json({ error: 'No matching providers found' }, { status: 404 });
      }

      const validIds = providers.map((p) => p.id);

      // Clean up related records for all providers
      await Promise.all([
        db.aiDiscoveredModel.deleteMany({ where: { providerId: { in: validIds } } }),
        db.aiHealthCheck.deleteMany({ where: { providerId: { in: validIds } } }),
        db.aiRoutingRule.deleteMany({ where: { providerId: { in: validIds } } }),
        db.aiRoutingRule.deleteMany({ where: { fallbackProviderId: { in: validIds } } }),
        db.aiDefaultModel.deleteMany({ where: { providerId: { in: validIds } } }),
      ]);

      const deleteResult = await db.aiProvider.deleteMany({
        where: { id: { in: validIds }, workspaceId },
      });

      await logAuditEvent({
        userId: result.session.user.id,
        workspaceId,
        action: 'ai_provider:bulk_delete',
        resource: 'ai_provider',
        details: `Bulk deleted ${deleteResult.count} AI providers`,
        ip: request.headers.get('x-forwarded-for') || undefined,
        userAgent: request.headers.get('user-agent') || undefined,
        status: 'success',
      });

      return NextResponse.json({
        success: true,
        deleted: validIds,
        count: deleteResult.count,
      });
    }

    return NextResponse.json({ error: 'id or ids array is required' }, { status: 400 });
  } catch (error) {
    console.error('AI Infra Providers DELETE error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// PATCH — Bulk operations (toggle active, update status)
// ---------------------------------------------------------------------------

export async function PATCH(request: NextRequest) {
  try {
    const result = await getSession(request);
    if ('error' in result) return result.error;

    const permCheck = requirePermission(result.session, 'settings:update');
    if (!permCheck.allowed) return permCheck.response;

    const workspaceId = result.session.workspaceId;
    const body = await request.json();
    const { ids, operation, ...payload } = body;

    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json({ error: 'ids array is required' }, { status: 400 });
    }
    if (ids.length > 50) {
      return NextResponse.json({ error: 'Cannot operate on more than 50 providers at once' }, { status: 400 });
    }
    if (!operation || typeof operation !== 'string') {
      return NextResponse.json({ error: 'operation is required' }, { status: 400 });
    }

    // Verify all ids belong to this workspace
    const providers = await db.aiProvider.findMany({
      where: { id: { in: ids }, workspaceId },
      select: { id: true, name: true, provider: true },
    });

    if (providers.length === 0) {
      return NextResponse.json({ error: 'No matching providers found' }, { status: 404 });
    }

    const validIds = providers.map((p) => p.id);

    // --- Handle operations ---
    switch (operation) {
      case 'activate': {
        // Deactivate all other providers in workspace, then activate selected
        await db.aiProvider.updateMany({
          where: { workspaceId },
          data: { isActive: false },
        });
        // Activate only the first one (single-active policy)
        await db.aiProvider.update({
          where: { id: validIds[0] },
          data: { isActive: true, status: 'active' },
        });

        await logAuditEvent({
          userId: result.session.user.id,
          workspaceId,
          action: 'ai_provider:activate',
          resource: 'ai_provider',
          resourceId: validIds[0],
          details: `Activated AI provider (ID: ${validIds[0]})`,
          ip: request.headers.get('x-forwarded-for') || undefined,
          userAgent: request.headers.get('user-agent') || undefined,
          status: 'success',
        });

        return NextResponse.json({ success: true, activatedId: validIds[0] });
      }

      case 'deactivate': {
        await db.aiProvider.updateMany({
          where: { id: { in: validIds }, workspaceId },
          data: { isActive: false },
        });

        await logAuditEvent({
          userId: result.session.user.id,
          workspaceId,
          action: 'ai_provider:deactivate',
          resource: 'ai_provider',
          details: `Deactivated ${validIds.length} AI provider(s)`,
          ip: request.headers.get('x-forwarded-for') || undefined,
          userAgent: request.headers.get('user-agent') || undefined,
          status: 'success',
        });

        return NextResponse.json({ success: true, deactivatedCount: validIds.length });
      }

      case 'set_status': {
        const newStatus = payload.status;
        if (!newStatus || !isValidStatus(newStatus)) {
          return NextResponse.json(
            { error: 'Valid status value required (active, inactive, error)' },
            { status: 400 },
          );
        }

        const updateData: Record<string, unknown> = { status: newStatus };
        if (newStatus === 'active') {
          updateData.lastError = '';
        }

        await db.aiProvider.updateMany({
          where: { id: { in: validIds }, workspaceId },
          data: updateData,
        });

        await logAuditEvent({
          userId: result.session.user.id,
          workspaceId,
          action: 'ai_provider:set_status',
          resource: 'ai_provider',
          details: `Set status to "${newStatus}" for ${validIds.length} provider(s)`,
          ip: request.headers.get('x-forwarded-for') || undefined,
          userAgent: request.headers.get('user-agent') || undefined,
          status: 'success',
        });

        return NextResponse.json({ success: true, updatedCount: validIds.length, status: newStatus });
      }

      case 'update_capabilities': {
        const { streamingSupport, visionSupport, embeddingSupport, audioSupport,
                imageGenSupport, videoGenSupport, reasoningSupport } = payload;
        const capUpdateData: Record<string, unknown> = {};
        if (streamingSupport !== undefined) capUpdateData.streamingSupport = Boolean(streamingSupport);
        if (visionSupport !== undefined) capUpdateData.visionSupport = Boolean(visionSupport);
        if (embeddingSupport !== undefined) capUpdateData.embeddingSupport = Boolean(embeddingSupport);
        if (audioSupport !== undefined) capUpdateData.audioSupport = Boolean(audioSupport);
        if (imageGenSupport !== undefined) capUpdateData.imageGenSupport = Boolean(imageGenSupport);
        if (videoGenSupport !== undefined) capUpdateData.videoGenSupport = Boolean(videoGenSupport);
        if (reasoningSupport !== undefined) capUpdateData.reasoningSupport = Boolean(reasoningSupport);

        if (Object.keys(capUpdateData).length === 0) {
          return NextResponse.json({ error: 'No capabilities to update' }, { status: 400 });
        }

        await db.aiProvider.updateMany({
          where: { id: { in: validIds }, workspaceId },
          data: capUpdateData,
        });

        await logAuditEvent({
          userId: result.session.user.id,
          workspaceId,
          action: 'ai_provider:update_capabilities',
          resource: 'ai_provider',
          details: `Updated capabilities for ${validIds.length} provider(s)`,
          ip: request.headers.get('x-forwarded-for') || undefined,
          userAgent: request.headers.get('user-agent') || undefined,
          status: 'success',
        });

        return NextResponse.json({ success: true, updatedCount: validIds.length });
      }

      default:
        return NextResponse.json(
          { error: `Unknown operation: ${operation}. Supported: activate, deactivate, set_status, update_capabilities` },
          { status: 400 },
        );
    }
  } catch (error) {
    console.error('AI Infra Providers PATCH error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
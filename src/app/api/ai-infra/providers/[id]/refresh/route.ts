import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { validateSession } from '@/lib/auth';
import { requirePermission, logAuditEvent } from '@/lib/permissions';
import { decrypt } from '@/lib/ai-infra/encryption';
import { fetchModels, testSingleModel } from '@/lib/ai-infra/model-fetcher';
import { PROVIDERS } from '@/lib/ai-infra/providers';

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });
    const perm = requirePermission(session, 'settings:update');
    if (!perm.allowed) return perm.response;

    const provider = await db.aiProvider.findUnique({ where: { id } });
    if (!provider || provider.workspaceId !== session.workspaceId) {
      return NextResponse.json({ error: 'Provider not found' }, { status: 404 });
    }

    const body = await request.json().catch(() => ({}));
    const verifyAvailability = body.verifyAvailability === true;
    const batchSize = typeof body.batchSize === 'number' ? Math.min(Math.max(body.batchSize, 1), 20) : 0;

    // FIX: Decrypt key ONCE and pass the plaintext to fetchModels
    const apiKey = decrypt(provider.apiKey);
    if (!apiKey && provider.provider !== 'ollama' && provider.provider !== 'lm-studio') {
      return NextResponse.json({ error: 'Invalid or missing API key' }, { status: 400 });
    }

    const result = await fetchModels(provider.provider, apiKey, provider.baseUrl);

    if (!result.success) {
      await db.aiProvider.update({
        where: { id },
        data: { lastError: result.error || 'Sync failed', status: 'error' },
      });
      await db.aiHealthCheck.upsert({
        where: { workspaceId_providerId: { workspaceId: session.workspaceId, providerId: id } },
        create: { workspaceId: session.workspaceId, providerId: id, providerType: provider.provider, status: 'down', lastFailureAt: new Date(), lastCheckedAt: new Date(), consecutiveFailures: 1 },
        update: { status: 'down', lastFailureAt: new Date(), lastCheckedAt: new Date(), consecutiveFailures: { increment: 1 } },
      });

      logAuditEvent({
        userId: session.user.id, workspaceId: session.workspaceId,
        action: 'ai_provider_sync', resource: 'ai_provider', resourceId: id,
        details: `Sync FAILED for ${provider.name}: ${result.error}`,
        status: 'error',
      });

      return NextResponse.json({
        success: false,
        error: result.error,
        report: { found: 0, added: 0, updated: 0, removed: 0, unavailable: 0, enabled: 0 },
      });
    }

    // ── Smart Diff ──────────────────────────────────────────────────────────
    const fetchedIds = new Set(result.models.map(m => m.id));
    const existingModels = await db.aiDiscoveredModel.findMany({
      where: { providerId: id },
    });
    const existingMap = new Map(existingModels.map(m => [m.modelId, m]));

    let added = 0;
    let updated = 0;
    let removed = 0;
    let unavailable = 0;
    let enabled = 0;
    const BATCH_SIZE = batchSize > 0 ? batchSize : 50;

    // ── Phase 1: Add new models & update existing ────────────────────────────
    const createBatch: Array<Parameters<typeof db.aiDiscoveredModel.create>[0]['data']> = [];

    for (const m of result.models) {
      const existing = existingMap.get(m.id);
      if (!existing) {
        // New model — determine availability
        let status: string = 'available';
        let shouldEnable = false;

        if (m.deprecated) {
          status = 'deprecated';
        } else if (m.isPrivate) {
          status = 'private';
          shouldEnable = false;
        } else if (m.isBeta) {
          status = 'beta';
          shouldEnable = true;
        } else if (m.isPreview) {
          status = 'preview';
          shouldEnable = true;
        }

        // Default: mark as available, but if verifyAvailability is requested,
        // keep as 'available' initially — we verify after bulk insert
        if (status === 'available' && !verifyAvailability) {
          shouldEnable = true;
        }

        if (status === 'available' && verifyAvailability) {
          // Keep disabled until verified
          shouldEnable = false;
          status = 'available';
        }

        if (shouldEnable) enabled++;
        else if (status === 'available') unavailable++;

        const providerDef = PROVIDERS[provider.provider];
        createBatch.push({
          workspaceId: session.workspaceId,
          providerId: id,
          providerType: provider.provider,
          modelId: m.id,
          modelName: m.name,
          contextWindow: m.contextWindow,
          inputCost: m.inputCost,
          outputCost: m.outputCost,
          maxOutputTokens: m.maxOutputTokens,
          visionSupport: m.vision,
          functionCalling: m.functionCalling,
          reasoning: m.reasoning,
          streaming: m.streaming,
          providerStatus: status,
          providerVerified: !verifyAvailability,
          isEnabled: shouldEnable,
          jsonSupport: m.jsonSupport || false,
          imageSupport: m.imageSupport || (providerDef?.defaultCapabilities.imageGen ?? false),
          videoSupport: m.videoSupport || (providerDef?.defaultCapabilities.videoGen ?? false),
          audioSupport: m.audioSupport || (providerDef?.defaultCapabilities.audio ?? false),
          embeddingSupport: m.embeddingSupport || (providerDef?.defaultCapabilities.embedding ?? false),
        });
        added++;
      } else {
        // Existing model — update metadata
        const updates: Record<string, unknown> = {
          modelName: m.name,
          contextWindow: m.contextWindow || existing.contextWindow,
          maxOutputTokens: m.maxOutputTokens || existing.maxOutputTokens,
          visionSupport: m.vision,
          functionCalling: m.functionCalling,
          reasoning: m.reasoning,
          streaming: m.streaming,
          inputCost: m.inputCost || existing.inputCost,
          outputCost: m.outputCost || existing.outputCost,
          providerVerified: true,
          lastRefreshedAt: new Date(),
          // Don't override admin's manual isEnabled/disable decisions
        };

        // Update providerStatus if it was set by provider metadata
        if (m.deprecated) updates.providerStatus = 'deprecated';
        else if (m.isPrivate) updates.providerStatus = 'private';
        else if (m.isBeta && existing.providerStatus === 'available') updates.providerStatus = 'beta';
        else if (m.isPreview && existing.providerStatus === 'available') updates.providerStatus = 'preview';
        else if (existing.providerStatus === 'deprecated' && !m.deprecated) updates.providerStatus = 'available';

        if (m.jsonSupport) updates.jsonSupport = true;
        if (m.imageSupport) updates.imageSupport = true;
        if (m.videoSupport) updates.videoSupport = true;
        if (m.audioSupport) updates.audioSupport = true;
        if (m.embeddingSupport) updates.embeddingSupport = true;

        await db.aiDiscoveredModel.update({
          where: { id: existing.id },
          data: updates,
        });
        updated++;
      }
    }

    // Batch create new models
    for (let i = 0; i < createBatch.length; i += BATCH_SIZE) {
      const batch = createBatch.slice(i, i + BATCH_SIZE);
      await Promise.all(batch.map(data =>
        db.aiDiscoveredModel.create({ data }).catch(() => {
          // Duplicate key or constraint violation — skip silently
        })
      ));
    }

    // ── Phase 2: Mark removed models ────────────────────────────────────────
    for (const existing of existingModels) {
      if (!fetchedIds.has(existing.modelId)) {
        await db.aiDiscoveredModel.update({
          where: { id: existing.id },
          data: {
            providerStatus: 'deprecated',
            isEnabled: false,
            providerVerified: false,
          },
        });
        removed++;
      }
    }

    // ── Phase 3: Optional availability verification ─────────────────────────
    let verifiedAvailable = 0;
    let verifiedUnavailable = 0;

    if (verifyAvailability && provider.provider === 'openrouter') {
      // For OpenRouter, we do lightweight sampling verification
      // Test up to 5 random models to confirm the API key has access
      const newModels = createBatch.filter(m => m.providerStatus === 'available' && !m.isEnabled);
      const sample = newModels.slice(0, 5);
      const baseUrl = provider.baseUrl || PROVIDERS[provider.provider]?.defaultBaseUrl || '';

      const testResults = await Promise.allSettled(
        sample.map(async (m) => {
          const testResult = await testSingleModel(provider.provider, apiKey, baseUrl, m.modelId as string);
          return { success: testResult.success, latencyMs: testResult.latencyMs, modelId: testResult.modelId, error: testResult.error };
        })
      );

      for (const r of testResults) {
        if (r.status === 'fulfilled') {
          if (r.value.success) {
            verifiedAvailable++;
            await db.aiDiscoveredModel.updateMany({
              where: { providerId: id, modelId: r.value.modelId },
              data: { isEnabled: true, providerVerified: true, health: 'healthy', latencyMs: r.value.latencyMs, lastTestedAt: new Date() },
            });
            enabled++;
          } else {
            verifiedUnavailable++;
            await db.aiDiscoveredModel.updateMany({
              where: { providerId: id, modelId: r.value.modelId },
              data: { providerStatus: 'unavailable', isEnabled: false, providerVerified: true, health: 'offline', lastTestedAt: new Date() },
            });
            unavailable++;
          }
        }
      }

      // For remaining unverified models, enable them if the sample succeeded
      if (verifiedAvailable > 0) {
        const verifiedIds = new Set<string>();
        for (const r of testResults) {
          if (r.status === 'fulfilled' && r.value.success) {
            verifiedIds.add(r.value.modelId);
          }
        }
        const remaining = newModels.filter(m => !verifiedIds.has(m.modelId as string));
        if (remaining.length > 0) {
          await db.aiDiscoveredModel.updateMany({
            where: { providerId: id, isEnabled: false, providerStatus: 'available' },
            data: { isEnabled: true, providerVerified: true },
          });
          enabled += remaining.length;
          unavailable -= remaining.length;
        }
      } else if (verifiedUnavailable > 0 && verifiedAvailable === 0) {
        // All samples failed — mark all new available models as unavailable
        await db.aiDiscoveredModel.updateMany({
          where: { providerId: id, isEnabled: false, providerStatus: 'available' },
          data: { providerStatus: 'unavailable', health: 'offline' },
        });
        unavailable += newModels.length;
      }
    }

    // ── Update provider ─────────────────────────────────────────────────────
    await db.aiProvider.update({
      where: { id },
      data: {
        models: JSON.stringify(result.models.map(m => m.id)),
        lastTestAt: new Date(),
        lastTestResult: JSON.stringify({ success: true, latencyMs: result.latencyMs, modelCount: result.models.length }),
        lastError: '',
        status: 'active',
      },
    });

    // Update health check
    await db.aiHealthCheck.upsert({
      where: { workspaceId_providerId: { workspaceId: session.workspaceId, providerId: id } },
      create: { workspaceId: session.workspaceId, providerId: id, providerType: provider.provider, status: 'healthy', lastSuccessAt: new Date(), lastCheckedAt: new Date(), averageLatencyMs: result.latencyMs, consecutiveFailures: 0 },
      update: { status: 'healthy', lastSuccessAt: new Date(), lastCheckedAt: new Date(), averageLatencyMs: result.latencyMs, consecutiveFailures: 0 },
    });

    const report = {
      found: result.models.length,
      added,
      updated,
      removed,
      unavailable,
      enabled,
      verifiedAvailable,
      verifiedUnavailable,
    };

    logAuditEvent({
      userId: session.user.id, workspaceId: session.workspaceId,
      action: 'ai_provider_sync', resource: 'ai_provider', resourceId: id,
      details: `Synced ${provider.name}: ${report.found} found, ${report.added} new, ${report.updated} updated, ${report.removed} removed, ${report.enabled} enabled, ${report.unavailable} unavailable`,
      status: 'success',
    });

    return NextResponse.json({
      success: true,
      report,
      latencyMs: result.latencyMs,
    });
  } catch (error) {
    console.error('Model sync error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

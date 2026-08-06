import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { validateSession } from '@/lib/auth';
import { requirePermission, logAuditEvent } from '@/lib/permissions';
import { decrypt } from '@/lib/ai-infra/encryption';
import { fetchModels } from '@/lib/ai-infra/model-fetcher';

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

    const apiKey = decrypt(provider.apiKey);
    const result = await fetchModels(provider.provider, provider.apiKey, provider.baseUrl);

    if (result.success) {
      // Delete old discovered models for this provider
      await db.aiDiscoveredModel.deleteMany({ where: { providerId: id } });

      // Insert new models
      for (const m of result.models) {
        await db.aiDiscoveredModel.create({
          data: {
            workspaceId: session.workspaceId,
            providerId: id,
            providerType: provider.provider,
            modelId: m.id,
            modelName: m.name,
            contextWindow: m.contextWindow,
            maxOutputTokens: m.maxOutputTokens,
            visionSupport: m.vision,
            functionCalling: m.functionCalling,
            reasoning: m.reasoning,
            streaming: m.streaming,
          },
        }).catch(() => {});
      }

      // Update provider cache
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
    } else {
      await db.aiProvider.update({ where: { id }, data: { lastError: result.error || 'Refresh failed', status: 'error' } });
      await db.aiHealthCheck.upsert({
        where: { workspaceId_providerId: { workspaceId: session.workspaceId, providerId: id } },
        create: { workspaceId: session.workspaceId, providerId: id, providerType: provider.provider, status: 'down', lastFailureAt: new Date(), lastCheckedAt: new Date(), consecutiveFailures: 1 },
        update: { status: 'down', lastFailureAt: new Date(), lastCheckedAt: new Date(), consecutiveFailures: { increment: 1 } },
      });
    }

    logAuditEvent({ userId: session.user.id, workspaceId: session.workspaceId, action: 'ai_models_refresh', resource: 'ai_provider', resourceId: id, details: `Refreshed models for ${provider.name}: ${result.models.length} found`, status: result.success ? 'success' : 'error' });

    return NextResponse.json({ success: result.success, models: result.models, latencyMs: result.latencyMs, error: result.error });
  } catch (error) {
    console.error('Model refresh error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

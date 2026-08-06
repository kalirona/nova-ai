import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { validateSession } from '@/lib/auth';
import { requirePermission } from '@/lib/permissions';
import { decrypt } from '@/lib/ai-infra/encryption';
import { testConnection } from '@/lib/ai-infra/model-fetcher';

export async function GET(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });
    const perm = requirePermission(session, 'settings:read');
    if (!perm.allowed) return perm.response;

    const healthChecks = await db.aiHealthCheck.findMany({
      where: { workspaceId: session.workspaceId },
      orderBy: { lastCheckedAt: 'desc' },
    });

    const providers = await db.aiProvider.findMany({
      where: { workspaceId: session.workspaceId },
      select: { id: true, name: true, provider: true, status: true, isActive: true },
    });

    const providerMap = Object.fromEntries(providers.map(p => [p.id, p]));

    return NextResponse.json({
      healthChecks: healthChecks.map(h => ({
        ...h,
        provider: providerMap[h.providerId] || null,
        currentRateLimit: h.currentRateLimit ? JSON.parse(h.currentRateLimit) : null,
        remainingQuota: h.remainingQuota ? JSON.parse(h.remainingQuota) : null,
      })),
      summary: {
        total: healthChecks.length,
        healthy: healthChecks.filter(h => h.status === 'healthy').length,
        degraded: healthChecks.filter(h => h.status === 'degraded').length,
        down: healthChecks.filter(h => h.status === 'down').length,
        unknown: healthChecks.filter(h => h.status === 'unknown').length,
      },
    });
  } catch (error) {
    console.error('Health GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });
    const perm = requirePermission(session, 'settings:update');
    if (!perm.allowed) return perm.response;

    const body = await request.json();
    const { providerId } = body;
    if (!providerId) return NextResponse.json({ error: 'providerId is required' }, { status: 400 });

    const provider = await db.aiProvider.findUnique({ where: { id: providerId } });
    if (!provider || provider.workspaceId !== session.workspaceId) {
      return NextResponse.json({ error: 'Provider not found' }, { status: 404 });
    }

    const apiKey = decrypt(provider.apiKey);
    const result = await testConnection(provider.provider, provider.apiKey, provider.baseUrl);

    await db.aiHealthCheck.upsert({
      where: { workspaceId_providerId: { workspaceId: session.workspaceId, providerId } },
      create: {
        workspaceId: session.workspaceId, providerId, providerType: provider.provider,
        status: result.success ? 'healthy' : 'down',
        lastCheckedAt: new Date(), averageLatencyMs: result.latencyMs,
        lastSuccessAt: result.success ? new Date() : null,
        lastFailureAt: !result.success ? new Date() : null,
        consecutiveFailures: result.success ? 0 : 1,
      },
      update: {
        status: result.success ? 'healthy' : 'down',
        lastCheckedAt: new Date(), averageLatencyMs: result.latencyMs,
        lastSuccessAt: result.success ? new Date() : undefined,
        lastFailureAt: !result.success ? new Date() : undefined,
        consecutiveFailures: result.success ? 0 : { increment: 1 },
      },
    });

    await db.aiProvider.update({
      where: { id: providerId },
      data: {
        lastTestAt: new Date(),
        lastTestResult: JSON.stringify(result),
        lastError: result.error || '',
        status: result.success ? 'active' : 'error',
      },
    });

    return NextResponse.json({
      success: result.success, latencyMs: result.latencyMs,
      modelCount: result.modelCount, error: result.error,
    });
  } catch (error) {
    console.error('Health POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

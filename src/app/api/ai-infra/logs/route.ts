import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { validateSession } from '@/lib/auth';
import { requirePermission } from '@/lib/permissions';

export async function GET(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });
    const perm = requirePermission(session, 'settings:read');
    if (!perm.allowed) return perm.response;

    const { searchParams } = new URL(request.url);
    const providerType = searchParams.get('providerType');
    const modelId = searchParams.get('modelId');
    const requestType = searchParams.get('requestType');
    const successParam = searchParams.get('success');
    const page = Math.max(1, Number(searchParams.get('page')) || 1);
    const limit = Math.min(100, Math.max(1, Number(searchParams.get('limit')) || 50));
    const search = searchParams.get('search');
    const startDateStr = searchParams.get('startDate');
    const endDateStr = searchParams.get('endDate');

    const where: Record<string, unknown> = { workspaceId: session.workspaceId };
    if (providerType) (where as Record<string, string>).providerType = providerType;
    if (modelId) (where as Record<string, string>).modelId = modelId;
    if (requestType) (where as Record<string, string>).requestType = requestType;
    if (successParam !== null) (where as Record<string, boolean>).success = successParam === 'true';
    if (startDateStr || endDateStr) {
      const dateFilter: Record<string, Date> = {};
      if (startDateStr) dateFilter.gte = new Date(startDateStr);
      if (endDateStr) dateFilter.lte = new Date(endDateStr);
      (where as Record<string, unknown>).createdAt = dateFilter;
    }
    if (search) {
      (where as Record<string, unknown>).OR = [
        { modelId: { contains: search } },
        { providerType: { contains: search } },
        { userId: { contains: search } },
      ];
    }

    const [logs, total] = await Promise.all([
      db.aiUsageLog.findMany({
        where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit,
      }),
      db.aiUsageLog.count({ where }),
    ]);

    return NextResponse.json({
      logs: logs.map(l => ({
        id: l.id, workspaceId: l.workspaceId, userId: l.userId,
        providerId: l.providerId, providerType: l.providerType, modelId: l.modelId,
        requestType: l.requestType, promptTokens: l.promptTokens,
        completionTokens: l.completionTokens, totalTokens: l.totalTokens,
        costUsd: l.costUsd, durationMs: l.durationMs, success: l.success,
        errorMessage: l.errorMessage, createdAt: l.createdAt.toISOString(),
      })),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error('Logs GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });
    const perm = requirePermission(session, 'settings:update');
    if (!perm.allowed) return perm.response;

    const body = await request.json();
    const olderThanDays = Math.min(365, Math.max(1, Number(body.olderThanDays) || 90));
    const cutoff = new Date(Date.now() - olderThanDays * 24 * 60 * 60 * 1000);

    const result = await db.aiUsageLog.deleteMany({
      where: { workspaceId: session.workspaceId, createdAt: { lt: cutoff } },
    });

    return NextResponse.json({ deleted: result.count });
  } catch (error) {
    console.error('Logs DELETE error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

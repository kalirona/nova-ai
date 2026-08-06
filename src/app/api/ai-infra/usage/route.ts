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
    const period = searchParams.get('period') || '30d';

    // Calculate date ranges
    const now = new Date();
    const periodDays: Record<string, number> = { today: 1, '7d': 7, '30d': 30, '90d': 90 };
    const days = periodDays[period] || 30;
    const startDate = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
    const prevStartDate = new Date(startDate.getTime() - days * 24 * 60 * 60 * 1000);

    const where = { workspaceId: session.workspaceId, createdAt: { gte: startDate } };
    const prevWhere = { workspaceId: session.workspaceId, createdAt: { gte: prevStartDate, lt: startDate } };

    // Current period stats
    const [logs, prevLogs, totalSuccess, totalFailures, streamingCount, imageCount, videoCount] = await Promise.all([
      db.aiUsageLog.findMany({ where, orderBy: { createdAt: 'desc' }, take: 5000 }),
      db.aiUsageLog.findMany({ where: prevWhere }),
      db.aiUsageLog.count({ where: { ...where, success: true } }),
      db.aiUsageLog.count({ where: { ...where, success: false } }),
      db.aiUsageLog.count({ where: { ...where, requestType: 'chat' } }),
      db.aiUsageLog.count({ where: { ...where, requestType: 'image' } }),
      db.aiUsageLog.count({ where: { ...where, requestType: 'video' } }),
    ]);

    const totalRequests = logs.length;
    const totalTokens = logs.reduce((s, l) => s + l.totalTokens, 0);
    const promptTokens = logs.reduce((s, l) => s + l.promptTokens, 0);
    const completionTokens = logs.reduce((s, l) => s + l.completionTokens, 0);
    const totalCost = logs.reduce((s, l) => s + l.costUsd, 0);
    const errorRate = totalRequests > 0 ? (totalFailures / (totalSuccess + totalFailures)) * 100 : 0;
    const latencies = logs.filter(l => l.durationMs > 0).map(l => l.durationMs);
    const avgLatency = latencies.length > 0 ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length) : 0;

    // Previous period for comparison
    const prevTotal = prevLogs.length;
    const prevCost = prevLogs.reduce((s, l) => s + l.costUsd, 0);
    const prevTokens = prevLogs.reduce((s, l) => s + l.totalTokens, 0);

    // Cost by model
    const costByModel: Record<string, number> = {};
    const costByProvider: Record<string, number> = {};
    for (const log of logs) {
      costByModel[log.modelId] = (costByModel[log.modelId] || 0) + log.costUsd;
      if (log.providerType) costByProvider[log.providerType] = (costByProvider[log.providerType] || 0) + log.costUsd;
    }

    // Daily requests for chart (last N days)
    const requestsByDay: Record<string, number> = {};
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const key = d.toISOString().split('T')[0];
      requestsByDay[key] = 0;
    }
    for (const log of logs) {
      const key = log.createdAt.toISOString().split('T')[0];
      if (key in requestsByDay) requestsByDay[key]++;
    }

    return NextResponse.json({
      period,
      totalRequests,
      totalTokens,
      promptTokens,
      completionTokens,
      totalCost: Math.round(totalCost * 100) / 100,
      errorRate: Math.round(errorRate * 100) / 100,
      avgLatency,
      streamingCount,
      imageCount,
      videoCount,
      costByModel,
      costByProvider,
      requestsByDay,
      // Comparison percentages
      requestChange: prevTotal > 0 ? Math.round(((totalRequests - prevTotal) / prevTotal) * 100) : 0,
      costChange: prevCost > 0 ? Math.round(((totalCost - prevCost) / prevCost) * 100) : 0,
      tokenChange: prevTokens > 0 ? Math.round(((totalTokens - prevTokens) / prevTokens) * 100) : 0,
    });
  } catch (error) {
    console.error('Usage GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { validateSession } from '@/lib/auth';
import { requirePermission } from '@/lib/permissions';

const DEFAULT_LIMITS = {
  monthlyBudget: 100, dailyBudget: 20, monthlyTokens: 10000000, dailyTokens: 500000,
  monthlyRequests: 100000, dailyRequests: 5000, concurrentRequests: 10,
  perUserDailyRequests: 1000, perProjectDailyRequests: 500, perAgentDailyRequests: 200,
};

export async function GET(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });
    const perm = requirePermission(session, 'settings:read');
    if (!perm.allowed) return perm.response;

    let limits = await db.aiWorkspaceLimit.findUnique({ where: { workspaceId: session.workspaceId } });
    if (!limits) {
      limits = await db.aiWorkspaceLimit.create({ data: { workspaceId: session.workspaceId, ...DEFAULT_LIMITS } });
    }
    return NextResponse.json({ limits });
  } catch (error) {
    console.error('Limits GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });
    const perm = requirePermission(session, 'settings:update');
    if (!perm.allowed) return perm.response;

    const body = await request.json();
    const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

    const data = {
      monthlyBudget: clamp(Number(body.monthlyBudget ?? 100), 0, 1000000),
      dailyBudget: clamp(Number(body.dailyBudget ?? 20), 0, 100000),
      monthlyTokens: clamp(Number(body.monthlyTokens ?? 10000000), 0, 1000000000),
      dailyTokens: clamp(Number(body.dailyTokens ?? 500000), 0, 100000000),
      monthlyRequests: clamp(Number(body.monthlyRequests ?? 100000), 0, 10000000),
      dailyRequests: clamp(Number(body.dailyRequests ?? 5000), 0, 1000000),
      concurrentRequests: clamp(Number(body.concurrentRequests ?? 10), 1, 1000),
      perUserDailyRequests: clamp(Number(body.perUserDailyRequests ?? 1000), 0, 100000),
      perProjectDailyRequests: clamp(Number(body.perProjectDailyRequests ?? 500), 0, 50000),
      perAgentDailyRequests: clamp(Number(body.perAgentDailyRequests ?? 200), 0, 10000),
    };

    const limits = await db.aiWorkspaceLimit.upsert({
      where: { workspaceId: session.workspaceId },
      create: { workspaceId: session.workspaceId, ...data },
      update: data,
    });

    return NextResponse.json({ limits });
  } catch (error) {
    console.error('Limits PUT error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

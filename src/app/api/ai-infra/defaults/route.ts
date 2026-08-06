import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { validateSession } from '@/lib/auth';
import { requirePermission } from '@/lib/permissions';
import { USE_CASES } from '@/lib/ai-infra/providers';

const VALID_USE_CASES = USE_CASES.map(u => u.id);

export async function GET(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });
    const perm = requirePermission(session, 'settings:read');
    if (!perm.allowed) return perm.response;

    const defaults = await db.aiDefaultModel.findMany({ where: { workspaceId: session.workspaceId } });
    return NextResponse.json({ defaults });
  } catch (error) {
    console.error('Defaults GET error:', error);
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
    const { useCase, providerId, modelId } = body;

    if (!useCase || !VALID_USE_CASES.includes(useCase)) {
      return NextResponse.json({ error: `Invalid use case. Must be one of: ${VALID_USE_CASES.join(', ')}` }, { status: 400 });
    }
    if (!modelId) {
      return NextResponse.json({ error: 'modelId is required' }, { status: 400 });
    }

    const result = await db.aiDefaultModel.upsert({
      where: { workspaceId_useCase: { workspaceId: session.workspaceId, useCase } },
      create: { workspaceId: session.workspaceId, useCase, providerId: providerId || null, modelId },
      update: { providerId: providerId || null, modelId },
    });

    return NextResponse.json({ default: result });
  } catch (error) {
    console.error('Defaults PUT error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

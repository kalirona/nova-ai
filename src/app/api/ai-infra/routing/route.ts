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
    const useCase = searchParams.get('useCase');
    const where: Record<string, unknown> = { workspaceId: session.workspaceId };
    if (useCase) (where as Record<string, string>).useCase = useCase;

    const rules = await db.aiRoutingRule.findMany({
      where,
      orderBy: [{ priority: 'asc' }, { createdAt: 'desc' }],
    });
    return NextResponse.json({ rules });
  } catch (error) {
    console.error('Routing GET error:', error);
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
    const { name, useCase, providerId, modelId, priority, fallbackProviderId, fallbackModelId } = body;
    if (!name || !useCase || !modelId) {
      return NextResponse.json({ error: 'name, useCase, and modelId are required' }, { status: 400 });
    }

    const rule = await db.aiRoutingRule.upsert({
      where: { workspaceId_useCase: { workspaceId: session.workspaceId, useCase } },
      create: {
        workspaceId: session.workspaceId, name, useCase, providerId: providerId || null,
        modelId, priority: priority ?? 0, fallbackProviderId: fallbackProviderId || null,
        fallbackModelId: fallbackModelId || null,
      },
      update: {
        name, providerId: providerId || null, modelId,
        priority: priority ?? 0, fallbackProviderId: fallbackProviderId || null,
        fallbackModelId: fallbackModelId || null, isActive: true,
      },
    });
    return NextResponse.json({ rule }, { status: 201 });
  } catch (error) {
    console.error('Routing POST error:', error);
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
    const { id, ...fields } = body;
    if (!id) return NextResponse.json({ error: 'id is required' }, { status: 400 });

    const existing = await db.aiRoutingRule.findUnique({ where: { id } });
    if (!existing || existing.workspaceId !== session.workspaceId) {
      return NextResponse.json({ error: 'Rule not found' }, { status: 404 });
    }

    const updateData: Record<string, unknown> = {};
    if (fields.name !== undefined) updateData.name = fields.name;
    if (fields.modelId !== undefined) updateData.modelId = fields.modelId;
    if (fields.providerId !== undefined) updateData.providerId = fields.providerId || null;
    if (fields.priority !== undefined) updateData.priority = Number(fields.priority);
    if (fields.fallbackProviderId !== undefined) updateData.fallbackProviderId = fields.fallbackProviderId || null;
    if (fields.fallbackModelId !== undefined) updateData.fallbackModelId = fields.fallbackModelId || null;
    if (fields.isActive !== undefined) updateData.isActive = Boolean(fields.isActive);

    const rule = await db.aiRoutingRule.update({ where: { id }, data: updateData });
    return NextResponse.json({ rule });
  } catch (error) {
    console.error('Routing PUT error:', error);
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
    const { id } = body;
    if (!id) return NextResponse.json({ error: 'id is required' }, { status: 400 });

    const existing = await db.aiRoutingRule.findUnique({ where: { id } });
    if (!existing || existing.workspaceId !== session.workspaceId) {
      return NextResponse.json({ error: 'Rule not found' }, { status: 404 });
    }
    await db.aiRoutingRule.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Routing DELETE error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

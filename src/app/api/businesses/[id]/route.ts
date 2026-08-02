import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { validateSession } from '@/lib/auth';
import { requirePermission, logAuditEvent } from '@/lib/permissions';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    // RBAC: check project:read permission
    const permCheck = requirePermission(session, 'project:read');
    if (!permCheck.allowed) return permCheck.response;

    const { id } = await params;

    // IDOR fix: verify project belongs to the user's workspace
    const project = await db.project.findFirst({
      where: { id, workspaceId: session.workspaceId },
      include: {
        _count: { select: { chats: true, documents: true, images: true, knowledge: true, agents: true } },
        chats: { orderBy: { updatedAt: 'desc' }, take: 10 },
        documents: { orderBy: { updatedAt: 'desc' }, take: 10 },
      },
    });
    if (!project) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json(project);
  } catch (error) {
    console.error('Project GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    // RBAC: check project:update permission
    const permCheck = requirePermission(session, 'project:update');
    if (!permCheck.allowed) return permCheck.response;

    const { id } = await params;
    const data = await request.json();

    // Field allowlist: prevent overwriting protected fields
    const PROJECT_ALLOWED = ['name', 'description', 'icon', 'color', 'isFavorite'] as const;
    const updateData: Record<string, unknown> = {};
    for (const field of PROJECT_ALLOWED) {
      if (data[field] !== undefined) updateData[field] = data[field];
    }

    // IDOR fix: verify project belongs to the user's workspace
    const existing = await db.project.findFirst({ where: { id, workspaceId: session.workspaceId } });
    if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const project = await db.project.update({
      where: { id },
      data: updateData,
      include: { _count: { select: { chats: true, documents: true, images: true, knowledge: true, agents: true } } },
    });

    // Log audit event
    await logAuditEvent({
      userId: session.user.id,
      workspaceId: session.workspaceId,
      action: 'project:update',
      resource: 'project',
      resourceId: id,
      details: `Updated project ${existing.name || id}`,
      status: 'success',
    });

    return NextResponse.json(project);
  } catch (error) {
    console.error('Project PUT error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    // RBAC: check project:delete permission
    const permCheck = requirePermission(session, 'project:delete');
    if (!permCheck.allowed) return permCheck.response;

    const { id } = await params;

    // IDOR fix: verify project belongs to the user's workspace
    const existing = await db.project.findFirst({ where: { id, workspaceId: session.workspaceId } });
    if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    // Log audit event
    await logAuditEvent({
      userId: session.user.id,
      workspaceId: session.workspaceId,
      action: 'project:delete',
      resource: 'project',
      resourceId: id,
      details: `Deleted project ${existing.name || id}`,
      status: 'success',
    });

    await db.project.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Project DELETE error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

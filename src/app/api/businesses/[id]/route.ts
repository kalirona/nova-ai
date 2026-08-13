import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requirePermission, logAuditEvent } from '@/lib/permissions';
import { validateRequest } from '@/lib/validate-request';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const v = await validateRequest(request);
    if (!v.session) return v.response;

    const permCheck = requirePermission(v.session, 'project:read');
    if (!permCheck.allowed) return permCheck.response;

    const { id } = await params;

    const project = await db.project.findFirst({
      where: { id, workspaceId: v.session.workspaceId, deletedAt: null },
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
    const v = await validateRequest(request);
    if (!v.session) return v.response;

    const permCheck = requirePermission(v.session, 'project:update');
    if (!permCheck.allowed) return permCheck.response;

    const { id } = await params;
    const data = await request.json();

    // Field allowlist: prevent overwriting protected fields
    const PROJECT_ALLOWED = ['name', 'description', 'icon', 'color', 'isFavorite', 'status'] as const;
    const updateData: Record<string, unknown> = {};
    for (const field of PROJECT_ALLOWED) {
      if (data[field] !== undefined) updateData[field] = data[field];
    }

    const existing = await db.project.findFirst({ where: { id, workspaceId: v.session.workspaceId, deletedAt: null } });
    if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const project = await db.project.update({
      where: { id },
      data: updateData,
      include: { _count: { select: { chats: true, documents: true, images: true, knowledge: true, agents: true } } },
    });

    await logAuditEvent({
      userId: v.session.user.id,
      workspaceId: v.session.workspaceId,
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
    const v = await validateRequest(request);
    if (!v.session) return v.response;

    const permCheck = requirePermission(v.session, 'project:delete');
    if (!permCheck.allowed) return permCheck.response;

    const { id } = await params;
    const { action } = await request.json().catch(() => ({ action: 'archive' }));

    const existing = await db.project.findFirst({ where: { id, workspaceId: v.session.workspaceId, deletedAt: null } });
    if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    if (action === 'delete') {
      // Permanent delete — requires confirmation from UI
      await logAuditEvent({
        userId: v.session.user.id,
        workspaceId: v.session.workspaceId,
        action: 'project:delete',
        resource: 'project',
        resourceId: id,
        details: `Permanently deleted project "${existing.name}"`,
        status: 'success',
      });
      await db.project.delete({ where: { id } });
      return NextResponse.json({ success: true, action: 'deleted' });
    }

    // Default: archive (soft-delete)
    await db.project.update({
      where: { id },
      data: { status: 'archived', deletedAt: new Date() },
    });

    await logAuditEvent({
      userId: v.session.user.id,
      workspaceId: v.session.workspaceId,
      action: 'project:archive',
      resource: 'project',
      resourceId: id,
      details: `Archived project "${existing.name}"`,
      status: 'success',
    });

    return NextResponse.json({ success: true, action: 'archived' });
  } catch (error) {
    console.error('Project DELETE error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// Restore an archived project
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const v = await validateRequest(request);
    if (!v.session) return v.response;

    const permCheck = requirePermission(v.session, 'project:update');
    if (!permCheck.allowed) return permCheck.response;

    const { id } = await params;
    const body = await request.json().catch(() => ({}));

    if (body.action !== 'restore') {
      return NextResponse.json({ error: 'Use { "action": "restore" } to restore a project' }, { status: 400 });
    }

    const existing = await db.project.findFirst({ where: { id, workspaceId: v.session.workspaceId } });
    if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    if (!existing.deletedAt) {
      return NextResponse.json({ error: 'Project is not archived' }, { status: 400 });
    }

    await db.project.update({
      where: { id },
      data: { status: 'active', deletedAt: null },
    });

    await logAuditEvent({
      userId: v.session.user.id,
      workspaceId: v.session.workspaceId,
      action: 'project:restore',
      resource: 'project',
      resourceId: id,
      details: `Restored project "${existing.name}"`,
      status: 'success',
    });

    return NextResponse.json({ success: true, action: 'restored' });
  } catch (error) {
    console.error('Project PATCH error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requirePermission, logAuditEvent } from '@/lib/permissions';
import { validateRequestWithWorkspace } from '@/lib/workspace-scope';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const v = await validateRequestWithWorkspace(request);
    if (!v.session) return v.response;

    // RBAC: document:read (guest+)
    const permCheck = requirePermission(v.session, 'document:read');
    if (!permCheck.allowed) return permCheck.response;

    const { id } = await params;
    const doc = await db.document.findFirst({ where: { id, workspaceId: v.session.workspaceId } });
    if (!doc) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json(doc);
  } catch (error) {
    console.error('Document GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const v = await validateRequestWithWorkspace(request);
    if (!v.session) return v.response;

    // RBAC: document:update (member+)
    const permCheck = requirePermission(v.session, 'document:update');
    if (!permCheck.allowed) return permCheck.response;

    const { id } = await params;
    // Verify workspace ownership before updating
    const existing = await db.document.findFirst({ where: { id, workspaceId: v.session.workspaceId } });
    if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const data = await request.json();
    // Field allowlist: prevent overwriting protected fields
    const DOC_ALLOWED = ['title', 'content', 'type', 'status'] as const;
    const updateData: Record<string, unknown> = {};
    for (const field of DOC_ALLOWED) {
      if (data[field] !== undefined) updateData[field] = data[field];
    }
    const doc = await db.document.update({ where: { id }, data: updateData });
    return NextResponse.json(doc);
  } catch (error) {
    console.error('Document PUT error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const v = await validateRequestWithWorkspace(request);
    if (!v.session) return v.response;

    // RBAC: document:delete (manager+)
    const permCheck = requirePermission(v.session, 'document:delete');
    if (!permCheck.allowed) return permCheck.response;

    const { id } = await params;
    // Verify workspace ownership before deleting
    const doc = await db.document.findFirst({ where: { id, workspaceId: v.session.workspaceId } });
    if (!doc) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    await db.document.delete({ where: { id } });

    await logAuditEvent({
      userId: v.session.user.id,
      workspaceId: v.session.workspaceId,
      action: 'document:delete',
      resource: 'document',
      resourceId: id,
      details: `Deleted document "${doc.title}"`,
      status: 'success',
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Document DELETE error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
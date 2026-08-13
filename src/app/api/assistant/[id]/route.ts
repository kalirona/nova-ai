import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requirePermission, logAuditEvent } from '@/lib/permissions';
import { validateRequestWithWorkspace } from '@/lib/workspace-scope';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const v = await validateRequestWithWorkspace(request);
    if (!v.session) return v.response;

    // RBAC: chat:read (guest+)
    const permCheck = requirePermission(v.session, 'chat:read');
    if (!permCheck.allowed) return permCheck.response;

    const { id } = await params;
    const chat = await db.chat.findFirst({
      where: { id, workspaceId: v.session.workspaceId },
      include: { messages: { orderBy: { createdAt: 'asc' } } },
    });
    if (!chat) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json(chat);
  } catch (error) {
    console.error('Chat GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const v = await validateRequestWithWorkspace(request);
    if (!v.session) return v.response;

    // RBAC: chat:update (member+)
    const permCheck = requirePermission(v.session, 'chat:update');
    if (!permCheck.allowed) return permCheck.response;

    const { id } = await params;
    const data = await request.json();
    // Field allowlist: prevent overwriting protected fields
    const CHAT_ALLOWED = ['title', 'isPinned', 'folderId', 'model'] as const;
    const updateData: Record<string, unknown> = {};
    for (const field of CHAT_ALLOWED) {
      if (data[field] !== undefined) updateData[field] = data[field];
    }
    const chat = await db.chat.update({
      where: { id, workspaceId: v.session.workspaceId },
      data: updateData,
    });
    return NextResponse.json(chat);
  } catch (error) {
    console.error('Chat PUT error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const v = await validateRequestWithWorkspace(request);
    if (!v.session) return v.response;

    // RBAC: chat:delete (manager+)
    const permCheck = requirePermission(v.session, 'chat:delete');
    if (!permCheck.allowed) return permCheck.response;

    const { id } = await params;
    // Verify workspace ownership before deleting (findFirst + deleteMany pattern for safety)
    const chat = await db.chat.findFirst({ where: { id, workspaceId: v.session.workspaceId } });
    if (!chat) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    await db.chat.delete({ where: { id, workspaceId: v.session.workspaceId } });

    await logAuditEvent({
      userId: v.session.user.id,
      workspaceId: v.session.workspaceId,
      action: 'chat:delete',
      resource: 'chat',
      resourceId: id,
      details: `Deleted chat "${chat.title}"`,
      status: 'success',
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Chat DELETE error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

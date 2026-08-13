import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requirePermission, logAuditEvent } from '@/lib/permissions';
import { validateRequestWithWorkspace } from '@/lib/workspace-scope';

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const v = await validateRequestWithWorkspace(request);
    if (!v.session) return v.response;

    // RBAC: knowledge:delete (manager+)
    const permCheck = requirePermission(v.session, 'knowledge:delete');
    if (!permCheck.allowed) return permCheck.response;

    const { id } = await params;
    // Verify workspace ownership before deleting
    const item = await db.knowledgeBase.findFirst({ where: { id, workspaceId: v.session.workspaceId } });
    if (!item) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    await db.knowledgeBase.delete({ where: { id } });

    await logAuditEvent({
      userId: v.session.user.id,
      workspaceId: v.session.workspaceId,
      action: 'knowledge:delete',
      resource: 'knowledge',
      resourceId: id,
      details: `Deleted knowledge "${item.name}"`,
      status: 'success',
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Knowledge DELETE error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

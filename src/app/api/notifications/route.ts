import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requirePermission } from '@/lib/permissions';
import { validateRequestWithWorkspace } from '@/lib/workspace-scope';

export async function GET(request: NextRequest) {
  try {
    const v = await validateRequestWithWorkspace(request);
    if (!v.session) return v.response;

    const permCheck = requirePermission(v.session, 'workspace:read');
    if (!permCheck.allowed) return permCheck.response;

    const activities = await db.activity.findMany({
      where: { userId: v.session.user.id, workspaceId: v.session.workspaceId },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    return NextResponse.json(activities);
  } catch (error) {
    console.error('Notifications GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const v = await validateRequestWithWorkspace(request);
    if (!v.session) return v.response;

    const permCheck = requirePermission(v.session, 'workspace:read');
    if (!permCheck.allowed) return permCheck.response;

    const { id } = await request.json().catch(() => ({ id: null }));

    if (id) {
      // Mark a single notification as read — verify workspace ownership
      const activity = await db.activity.findUnique({ where: { id } });
      if (!activity || activity.userId !== v.session.user.id || activity.workspaceId !== v.session.workspaceId) {
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
      }
      await db.activity.update({ where: { id }, data: { read: true } });
      return NextResponse.json({ success: true });
    }

    // Mark all notifications as read
    await db.activity.updateMany({
      where: { userId: v.session.user.id, workspaceId: v.session.workspaceId, read: false },
      data: { read: true },
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Notifications PUT error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const v = await validateRequestWithWorkspace(request);
    if (!v.session) return v.response;

    const permCheck = requirePermission(v.session, 'workspace:read');
    if (!permCheck.allowed) return permCheck.response;

    await db.activity.deleteMany({ where: { userId: v.session.user.id, workspaceId: v.session.workspaceId } });
    return NextResponse.json({ success: true, cleared: true });
  } catch (error) {
    console.error('Notifications DELETE error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
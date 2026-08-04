import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { validateSession } from '@/lib/auth';
import { hasMinimumRole } from '@/lib/permissions';

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    // Owner / admin can remove members
    if (!hasMinimumRole(session.memberRole, 'admin')) {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
    }

    const { id: memberId } = await params;

    // Cannot remove yourself
    const member = await db.workspaceMember.findFirst({
      where: { id: memberId, workspaceId: session.workspaceId },
    });
    if (!member) {
      return NextResponse.json({ error: 'Member not found' }, { status: 404 });
    }
    if (member.userId === session.user.id) {
      return NextResponse.json({ error: 'You cannot remove yourself from the workspace' }, { status: 400 });
    }

    // Cannot remove owners
    if (member.role === 'owner') {
      return NextResponse.json({ error: 'Cannot remove a workspace owner' }, { status: 400 });
    }

    await db.workspaceMember.delete({ where: { id: memberId } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Workspace member DELETE error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

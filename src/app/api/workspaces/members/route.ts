import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { validateSession } from '@/lib/auth';
import { hasMinimumRole, type WorkspaceRole } from '@/lib/permissions';

export async function GET(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    const members = await db.workspaceMember.findMany({
      where: { workspaceId: session.workspaceId },
      include: { user: { select: { id: true, email: true, name: true, image: true, role: true, createdAt: true } } },
      orderBy: { joinedAt: 'asc' },
    });

    return NextResponse.json({
      members: members.map((m) => ({
        id: m.id,
        role: m.role,
        joinedAt: m.joinedAt.toISOString(),
        user: m.user,
      })),
    });
  } catch (error) {
    console.error('Workspace members GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

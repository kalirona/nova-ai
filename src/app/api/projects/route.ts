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

    // RBAC: project:read (guest+)
    const permCheck = requirePermission(session, 'project:read');
    if (!permCheck.allowed) return permCheck.response;

    const member = await db.workspaceMember.findFirst({ where: { userId: session.user.id } });
    const projects = await db.project.findMany({
      where: member ? { workspaceId: member.workspaceId } : { chats: { some: { userId: session.user.id } } },
      include: { _count: { select: { chats: true, documents: true, images: true, knowledge: true, agents: true } } },
      orderBy: { updatedAt: 'desc' },
    });
    return NextResponse.json(projects);
  } catch (error) {
    console.error('Projects GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    // RBAC: project:create (member+)
    const permCheck = requirePermission(session, 'project:create');
    if (!permCheck.allowed) return permCheck.response;

    const { name, description, icon, color } = await request.json();
    if (!name) return NextResponse.json({ error: 'Name required' }, { status: 400 });

    const member = await db.workspaceMember.findFirst({ where: { userId: session.user.id } });
    if (!member) return NextResponse.json({ error: 'No workspace' }, { status: 400 });

    const project = await db.project.create({
      data: { name, description, icon, color, workspaceId: member.workspaceId },
      include: { _count: { select: { chats: true, documents: true, images: true, knowledge: true, agents: true } } },
    });

    await db.activity.create({
      data: {
        userId: session.user.id,
        type: 'project_created',
        description: `Created project "${name}"`,
      },
    });

    return NextResponse.json(project, { status: 201 });
  } catch (error) {
    console.error('Projects POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

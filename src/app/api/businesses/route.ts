import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requirePermission } from '@/lib/permissions';
import { validateRequest } from '@/lib/validate-request';

export async function GET(request: NextRequest) {
  try {
    const v = await validateRequest(request);
    if (!v.session) return v.response;

    // RBAC: project:read (guest+)
    const permCheck = requirePermission(v.session, 'project:read');
    if (!permCheck.allowed) return permCheck.response;

    // Use session.workspaceId deterministically — no fallback, no findFirst ambiguity
    const projects = await db.project.findMany({
      where: { workspaceId: v.session.workspaceId, deletedAt: null, status: 'active' },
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
    const v = await validateRequest(request);
    if (!v.session) return v.response;

    // RBAC: project:create (member+)
    const permCheck = requirePermission(v.session, 'project:create');
    if (!permCheck.allowed) return permCheck.response;

    const { name, description, icon, color } = await request.json();
    if (!name) return NextResponse.json({ error: 'Name required' }, { status: 400 });

    const project = await db.project.create({
      data: { name, description, icon, color, workspaceId: v.session.workspaceId },
      include: { _count: { select: { chats: true, documents: true, images: true, knowledge: true, agents: true } } },
    });

    await db.activity.create({
      data: {
        userId: v.session.user.id,
        workspaceId: v.session.workspaceId,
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

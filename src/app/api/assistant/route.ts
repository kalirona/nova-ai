import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requirePermission } from '@/lib/permissions';
import { validateRequest, validateProjectOwnership } from '@/lib/validate-request';

export async function GET(request: NextRequest) {
  try {
    const v = await validateRequest(request);
    if (!v.session) return v.response;

    const permCheck = requirePermission(v.session, 'chat:read');
    if (!permCheck.allowed) return permCheck.response;

    const url = new URL(request.url);
    const projectId = url.searchParams.get('projectId');

    // Validate projectId belongs to this workspace if provided
    if (projectId) {
      const err = await validateProjectOwnership(projectId, v.session.workspaceId);
      if (err) return err;
    }

    const chats = await db.chat.findMany({
      where: {
        userId: v.session.user.id,
        // Workspace-scoped: only chats belonging to projects in this workspace,
        // OR chats with no project (global)
        ...(projectId
          ? { projectId }
          : { project: { workspaceId: v.session.workspaceId } }),
      },
      orderBy: [{ isPinned: 'desc' }, { updatedAt: 'desc' }],
      include: { _count: { select: { messages: true } } },
    });
    return NextResponse.json(chats);
  } catch (error) {
    console.error('Chats GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const v = await validateRequest(request);
    if (!v.session) return v.response;

    const permCheck = requirePermission(v.session, 'chat:create');
    if (!permCheck.allowed) return permCheck.response;

    const { model, projectId, title } = await request.json();

    // IDOR fix: validate projectId belongs to this workspace
    const err = await validateProjectOwnership(projectId || null, v.session.workspaceId);
    if (err) return err;

    const chat = await db.chat.create({
      data: {
        userId: v.session.user.id,
        model: model || '',
        projectId: projectId || null,
        title: title || 'New Chat',
      },
    });
    return NextResponse.json(chat, { status: 201 });
  } catch (error) {
    console.error('Chats POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requirePermission } from '@/lib/permissions';
import { validateRequestWithWorkspace } from '@/lib/workspace-scope';
import { requireProjectInWorkspace } from '@/lib/project-access';

export async function GET(request: NextRequest) {
  try {
    const v = await validateRequestWithWorkspace(request);
    if (!v.session) return v.response;

    const permCheck = requirePermission(v.session, 'chat:read');
    if (!permCheck.allowed) return permCheck.response;

    const url = new URL(request.url);
    const projectId = url.searchParams.get('projectId');

    // Validate projectId belongs to this workspace if provided
    if (projectId) {
      const pv = await requireProjectInWorkspace(projectId, v.session.workspaceId);
      if (!pv.project) return pv.response;
    }

    const chats = await db.chat.findMany({
      where: {
        workspaceId: v.session.workspaceId,
        ...(projectId ? { projectId } : {}),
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
    const v = await validateRequestWithWorkspace(request);
    if (!v.session) return v.response;

    const permCheck = requirePermission(v.session, 'chat:create');
    if (!permCheck.allowed) return permCheck.response;

    const { model, projectId, title } = await request.json();

    // IDOR fix: validate projectId belongs to this workspace
    if (projectId) {
      const pv = await requireProjectInWorkspace(projectId, v.session.workspaceId);
      if (!pv.project) return pv.response;
    }

    const chat = await db.chat.create({
      data: {
        userId: v.session.user.id,
        workspaceId: v.session.workspaceId,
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

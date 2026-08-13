import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requirePermission } from '@/lib/permissions';
import { validateRequestWithWorkspace } from '@/lib/workspace-scope';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const v = await validateRequestWithWorkspace(request);
    if (!v.session) return v.response;

    const permCheck = requirePermission(v.session, 'project:read');
    if (!permCheck.allowed) return permCheck.response;

    const { id } = await params;

    // Verify project belongs to active workspace (never expose cross-workspace data)
    const project = await db.project.findFirst({
      where: { id, workspaceId: v.session.workspaceId },
    });
    if (!project) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    // Count resources — all workspace-scoped, filtered by projectId
    const [chats, documents, knowledge, images, agents, recentActivity] = await Promise.all([
      db.chat.count({ where: { workspaceId: v.session.workspaceId, projectId: id } }),
      db.document.count({ where: { workspaceId: v.session.workspaceId, projectId: id } }),
      db.knowledgeBase.count({ where: { workspaceId: v.session.workspaceId, projectId: id } }),
      db.generatedImage.count({ where: { workspaceId: v.session.workspaceId, projectId: id } }),
      db.agent.count({ where: { workspaceId: v.session.workspaceId, projectId: id } }),
      db.activity.findMany({
        where: { workspaceId: v.session.workspaceId },
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: { id: true, type: true, description: true, createdAt: true },
      }),
    ]);

    return NextResponse.json({
      project: {
        id: project.id,
        name: project.name,
        description: project.description,
        icon: project.icon,
        color: project.color,
        isFavorite: project.isFavorite,
        status: project.status,
        createdAt: project.createdAt,
        updatedAt: project.updatedAt,
        workspaceId: project.workspaceId,
      },
      counts: { chats, documents, knowledge, images, agents },
      recentActivity,
    });
  } catch (error) {
    console.error('Project summary GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

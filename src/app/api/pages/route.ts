import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requirePermission } from '@/lib/permissions';
import { validateRequestWithWorkspace } from '@/lib/workspace-scope';
import { requireProjectInWorkspace } from '@/lib/project-access';

export async function GET(request: NextRequest) {
  try {
    const v = await validateRequestWithWorkspace(request);
    if (!v.session) return v.response;

    const permCheck = requirePermission(v.session, 'document:read');
    if (!permCheck.allowed) return permCheck.response;

    const url = new URL(request.url);
    const projectId = url.searchParams.get('projectId');

    // Validate projectId belongs to this workspace if provided
    if (projectId) {
      const pv = await requireProjectInWorkspace(projectId, v.session.workspaceId);
      if (!pv.project) return pv.response;
    }

    const documents = await db.document.findMany({
      where: {
        workspaceId: v.session.workspaceId,
        ...(projectId ? { projectId } : {}),
      },
      orderBy: { updatedAt: 'desc' },
    });
    return NextResponse.json(documents);
  } catch (error) {
    console.error('Documents GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const v = await validateRequestWithWorkspace(request);
    if (!v.session) return v.response;

    const permCheck = requirePermission(v.session, 'document:create');
    if (!permCheck.allowed) return permCheck.response;

    const { title, content, type, projectId } = await request.json();
    if (!title) return NextResponse.json({ error: 'Title required' }, { status: 400 });

    // IDOR fix: validate projectId belongs to this workspace
    if (projectId) {
      const pv = await requireProjectInWorkspace(projectId, v.session.workspaceId);
      if (!pv.project) return pv.response;
    }

    const doc = await db.document.create({
      data: { userId: v.session.user.id, workspaceId: v.session.workspaceId, title, content: content || '', type: type || 'article', projectId: projectId || null },
    });

    await db.activity.create({ data: { userId: v.session.user.id, workspaceId: v.session.workspaceId, type: 'document_created', description: `Created document "${title}"` } });
    return NextResponse.json(doc, { status: 201 });
  } catch (error) {
    console.error('Documents POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
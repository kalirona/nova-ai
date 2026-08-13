import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requirePermission } from '@/lib/permissions';
import { validateRequestWithWorkspace } from '@/lib/workspace-scope';
import { requireProjectInWorkspace } from '@/lib/project-access';

export async function GET(request: NextRequest) {
  try {
    const v = await validateRequestWithWorkspace(request);
    if (!v.session) return v.response;

    const permCheck = requirePermission(v.session, 'knowledge:read');
    if (!permCheck.allowed) return permCheck.response;

    const items = await db.knowledgeBase.findMany({
      where: {
        workspaceId: v.session.workspaceId,
      },
      orderBy: { updatedAt: 'desc' },
    });
    return NextResponse.json(items);
  } catch (error) {
    console.error('Knowledge GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const v = await validateRequestWithWorkspace(request);
    if (!v.session) return v.response;

    const permCheck = requirePermission(v.session, 'knowledge:create');
    if (!permCheck.allowed) return permCheck.response;

    const { name, content, fileType, fileName, fileSize, projectId } = await request.json();
    if (!name) return NextResponse.json({ error: 'Name required' }, { status: 400 });

    // IDOR fix: validate projectId belongs to this workspace
    if (projectId) {
      const pv = await requireProjectInWorkspace(projectId, v.session.workspaceId);
      if (!pv.project) return pv.response;
    }

    const item = await db.knowledgeBase.create({
      data: { userId: v.session.user.id, workspaceId: v.session.workspaceId, name, content: content || '', fileType: fileType || 'text', fileName, fileSize, projectId: projectId || null },
    });

    await db.activity.create({ data: { userId: v.session.user.id, workspaceId: v.session.workspaceId, type: 'knowledge_uploaded', description: `Uploaded knowledge "${name}"` } });
    return NextResponse.json(item, { status: 201 });
  } catch (error) {
    console.error('Knowledge POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
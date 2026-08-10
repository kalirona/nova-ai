import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requirePermission } from '@/lib/permissions';
import { validateRequest, validateProjectOwnership } from '@/lib/validate-request';

export async function GET(request: NextRequest) {
  try {
    const v = await validateRequest(request);
    if (!v.session) return v.response;

    const permCheck = requirePermission(v.session, 'knowledge:read');
    if (!permCheck.allowed) return permCheck.response;

    const items = await db.knowledgeBase.findMany({
      where: {
        userId: v.session.user.id,
        project: { workspaceId: v.session.workspaceId },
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
    const v = await validateRequest(request);
    if (!v.session) return v.response;

    const permCheck = requirePermission(v.session, 'knowledge:create');
    if (!permCheck.allowed) return permCheck.response;

    const { name, content, fileType, fileName, fileSize, projectId } = await request.json();
    if (!name) return NextResponse.json({ error: 'Name required' }, { status: 400 });

    // IDOR fix: validate projectId belongs to this workspace
    const err = await validateProjectOwnership(projectId || null, v.session.workspaceId);
    if (err) return err;

    const item = await db.knowledgeBase.create({
      data: { userId: v.session.user.id, name, content: content || '', fileType: fileType || 'text', fileName, fileSize, projectId: projectId || null },
    });

    await db.activity.create({ data: { userId: v.session.user.id, type: 'knowledge_uploaded', description: `Uploaded knowledge "${name}"` } });
    return NextResponse.json(item, { status: 201 });
  } catch (error) {
    console.error('Knowledge POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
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

    // RBAC: knowledge:read (guest+)
    const permCheck = requirePermission(session, 'knowledge:read');
    if (!permCheck.allowed) return permCheck.response;

    const items = await db.knowledgeBase.findMany({
      where: { userId: session.user.id },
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
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    // RBAC: knowledge:create (member+)
    const permCheck = requirePermission(session, 'knowledge:create');
    if (!permCheck.allowed) return permCheck.response;

    const { name, content, fileType, fileName, fileSize, projectId } = await request.json();
    if (!name) return NextResponse.json({ error: 'Name required' }, { status: 400 });

    const item = await db.knowledgeBase.create({
      data: { userId: session.user.id, name, content: content || '', fileType: fileType || 'text', fileName, fileSize, projectId: projectId || null },
    });

    await db.activity.create({ data: { userId: session.user.id, type: 'knowledge_uploaded', description: `Uploaded knowledge "${name}"` } });
    return NextResponse.json(item, { status: 201 });
  } catch (error) {
    console.error('Knowledge POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
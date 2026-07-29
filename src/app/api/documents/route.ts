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

    // RBAC: document:read (guest+)
    const permCheck = requirePermission(session, 'document:read');
    if (!permCheck.allowed) return permCheck.response;

    const url = new URL(request.url);
    const projectId = url.searchParams.get('projectId');

    const documents = await db.document.findMany({
      where: { userId: session.user.id, ...(projectId ? { projectId } : {}) },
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
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    // RBAC: document:create (member+)
    const permCheck = requirePermission(session, 'document:create');
    if (!permCheck.allowed) return permCheck.response;

    const { title, content, type, projectId } = await request.json();
    if (!title) return NextResponse.json({ error: 'Title required' }, { status: 400 });

    const doc = await db.document.create({
      data: { userId: session.user.id, title, content: content || '', type: type || 'article', projectId: projectId || null },
    });

    await db.activity.create({ data: { userId: session.user.id, type: 'document_created', description: `Created document "${title}"` } });
    return NextResponse.json(doc, { status: 201 });
  } catch (error) {
    console.error('Documents POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
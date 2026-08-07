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

    // RBAC: chat:read (guest+)
    const permCheck = requirePermission(session, 'chat:read');
    if (!permCheck.allowed) return permCheck.response;

    const url = new URL(request.url);
    const projectId = url.searchParams.get('projectId');

    const chats = await db.chat.findMany({
      where: { userId: session.user.id, ...(projectId ? { projectId } : {}) },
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
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    // RBAC: chat:create (member+)
    const permCheck = requirePermission(session, 'chat:create');
    if (!permCheck.allowed) return permCheck.response;

    const { model, projectId, title } = await request.json();
    // Chat model is now resolved at message time via AI Gateway
    const chat = await db.chat.create({
      data: {
        userId: session.user.id,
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

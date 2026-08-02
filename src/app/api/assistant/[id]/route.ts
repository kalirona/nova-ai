import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { validateSession } from '@/lib/auth';
import { requirePermission } from '@/lib/permissions';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    // RBAC: chat:read (guest+)
    const permCheck = requirePermission(session, 'chat:read');
    if (!permCheck.allowed) return permCheck.response;

    const { id } = await params;
    const chat = await db.chat.findUnique({
      where: { id, userId: session.user.id },
      include: { messages: { orderBy: { createdAt: 'asc' } } },
    });
    if (!chat) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json(chat);
  } catch (error) {
    console.error('Chat GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    // RBAC: chat:update (member+)
    const permCheck = requirePermission(session, 'chat:update');
    if (!permCheck.allowed) return permCheck.response;

    const { id } = await params;
    const data = await request.json();
    // Field allowlist: prevent overwriting protected fields
    const CHAT_ALLOWED = ['title', 'isPinned', 'folderId', 'model'] as const;
    const updateData: Record<string, unknown> = {};
    for (const field of CHAT_ALLOWED) {
      if (data[field] !== undefined) updateData[field] = data[field];
    }
    const chat = await db.chat.update({
      where: { id, userId: session.user.id },
      data: updateData,
    });
    return NextResponse.json(chat);
  } catch (error) {
    console.error('Chat PUT error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    // RBAC: chat:delete (manager+)
    const permCheck = requirePermission(session, 'chat:delete');
    if (!permCheck.allowed) return permCheck.response;

    const { id } = await params;
    await db.chat.delete({ where: { id, userId: session.user.id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Chat DELETE error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

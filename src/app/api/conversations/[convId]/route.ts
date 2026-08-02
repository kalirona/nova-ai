import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { validateSession } from '@/lib/auth';
import { requirePermission } from '@/lib/permissions';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ convId: string }> }
) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    const permCheck = requirePermission(session, 'agent:read');
    if (!permCheck.allowed) return permCheck.response;

    const { convId } = await params;

    const conversation = await db.widgetConversation.findFirst({
      where: {
        id: convId,
        agent: { userId: session.user.id },
      },
      include: {
        agent: { select: { id: true, name: true, avatar: true } },
        messages: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!conversation) return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });

    return NextResponse.json({
      conversation: {
        id: conversation.id,
        visitorId: conversation.visitorId,
        visitorName: conversation.visitorName,
        visitorEmail: conversation.visitorEmail,
        status: conversation.status,
        messageCount: conversation.messageCount,
        lastMessageAt: conversation.lastMessageAt.toISOString(),
        createdAt: conversation.createdAt.toISOString(),
        agent: conversation.agent,
      },
      messages: conversation.messages.map((m) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        createdAt: m.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    console.error('Conversation detail error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ convId: string }> }
) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    const permCheck = requirePermission(session, 'agent:update');
    if (!permCheck.allowed) return permCheck.response;

    const { convId } = await params;
    const body = await request.json();

    const conversation = await db.widgetConversation.findFirst({
      where: {
        id: convId,
        agent: { userId: session.user.id },
      },
    });
    if (!conversation) return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });

    const updateData: Record<string, unknown> = {};
    if (body.status === 'ended') updateData.status = 'ended';
    if (body.status === 'active') updateData.status = 'active';
    if (body.visitorName) updateData.visitorName = body.visitorName;
    if (body.visitorEmail) updateData.visitorEmail = body.visitorEmail;

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 });
    }

    const updated = await db.widgetConversation.update({
      where: { id: convId },
      data: updateData,
    });

    return NextResponse.json({ success: true, conversation: updated });
  } catch (error) {
    console.error('Conversation patch error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { validateSession } from '@/lib/auth';
import { requirePermission } from '@/lib/permissions';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; convId: string }> }
) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    const permCheck = requirePermission(session, 'agent:read');
    if (!permCheck.allowed) return permCheck.response;

    const { id, convId } = await params;

    // Verify agent belongs to user
    const agent = await db.agent.findUnique({ where: { id, userId: session.user.id } });
    if (!agent) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    // Verify conversation belongs to this agent
    const conversation = await db.widgetConversation.findUnique({
      where: { id: convId, agentId: id },
      include: {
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
      },
      messages: conversation.messages.map((m) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        createdAt: m.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    console.error('Widget conversation messages error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// Allow ending a conversation
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; convId: string }> }
) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    const permCheck = requirePermission(session, 'agent:update');
    if (!permCheck.allowed) return permCheck.response;

    const { id, convId } = await params;
    const body = await request.json();

    // Verify agent belongs to user
    const agent = await db.agent.findUnique({ where: { id, userId: session.user.id } });
    if (!agent) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    // Verify conversation belongs to this agent
    const conversation = await db.widgetConversation.findUnique({
      where: { id: convId, agentId: id },
    });
    if (!conversation) return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });

    const updateData: Record<string, unknown> = {};
    if (body.status === 'ended') updateData.status = 'ended';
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
    console.error('Widget conversation patch error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

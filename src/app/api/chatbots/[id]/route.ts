import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { validateSession } from '@/lib/auth';
import { requirePermission, logAuditEvent } from '@/lib/permissions';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    const permCheck = requirePermission(session, 'agent:read');
    if (!permCheck.allowed) return permCheck.response;

    const { id } = await params;
    const agent = await db.agent.findUnique({ where: { id, userId: session.user.id } });
    if (!agent) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json(agent);
  } catch (error) {
    console.error('Agent GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    const permCheck = requirePermission(session, 'agent:update');
    if (!permCheck.allowed) return permCheck.response;

    const { id } = await params;
    const data = await request.json();

    const AGENT_ALLOWED = [
      'name', 'description', 'instructions', 'model', 'temperature', 'avatar', 'isPublic',
      'personality', 'greeting', 'businessContext', 'conversationRules', 'humanHandoff',
      'widgetSettings', 'knowledgeIds', 'status', 'totalConversations', 'totalMessages', 'avgRating',
    ] as const;

    const updateData: Record<string, unknown> = {};
    for (const field of AGENT_ALLOWED) {
      if (data[field] !== undefined) {
        // Serialize JSON fields if they come as objects
        if (['conversationRules', 'humanHandoff', 'widgetSettings', 'knowledgeIds'].includes(field)) {
          updateData[field] = typeof data[field] === 'string' ? data[field] : JSON.stringify(data[field]);
        } else {
          updateData[field] = data[field];
        }
      }
    }

    const agent = await db.agent.update({ where: { id, userId: session.user.id }, data: updateData });

    await logAuditEvent({
      userId: session.user.id,
      workspaceId: session.workspaceId,
      action: 'agent:update',
      resource: 'agent',
      resourceId: id,
      details: `Updated AI Employee "${agent.name}"`,
      request,
    });

    return NextResponse.json(agent);
  } catch (error) {
    console.error('Agent PUT error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    const permCheck = requirePermission(session, 'agent:delete');
    if (!permCheck.allowed) return permCheck.response;

    const { id } = await params;
    const agent = await db.agent.findUnique({ where: { id, userId: session.user.id } });
    if (!agent) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    await db.agent.delete({ where: { id, userId: session.user.id } });

    await logAuditEvent({
      userId: session.user.id,
      workspaceId: session.workspaceId,
      action: 'agent:delete',
      resource: 'agent',
      resourceId: id,
      details: `Deleted AI Employee "${agent.name}"`,
      request,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Agent DELETE error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

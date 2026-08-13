import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requirePermission, logAuditEvent } from '@/lib/permissions';
import { validateRequestWithWorkspace } from '@/lib/workspace-scope';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const v = await validateRequestWithWorkspace(request);
    if (!v.session) return v.response;

    const permCheck = requirePermission(v.session, 'agent:read');
    if (!permCheck.allowed) return permCheck.response;

    const { id } = await params;
    const agent = await db.agent.findFirst({ where: { id, workspaceId: v.session.workspaceId } });
    if (!agent) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json(agent);
  } catch (error) {
    console.error('Agent GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const v = await validateRequestWithWorkspace(request);
    if (!v.session) return v.response;

    const permCheck = requirePermission(v.session, 'agent:update');
    if (!permCheck.allowed) return permCheck.response;

    const { id } = await params;
    const data = await request.json();

    // Verify workspace ownership before updating
    const existing = await db.agent.findFirst({ where: { id, workspaceId: v.session.workspaceId } });
    if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const AGENT_ALLOWED = [
      'name', 'description', 'instructions', 'model', 'temperature', 'avatar', 'isPublic',
      'personality', 'greeting', 'businessContext', 'conversationRules', 'humanHandoff',
      'widgetSettings', 'knowledgeIds', 'status',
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

    const agent = await db.agent.update({ where: { id }, data: updateData });

    await logAuditEvent({
      userId: v.session.user.id,
      workspaceId: v.session.workspaceId,
      action: 'agent:update',
      resource: 'agent',
      resourceId: id,
      details: `Updated AI Employee "${agent.name}"`,
      status: 'success',
    });

    return NextResponse.json(agent);
  } catch (error) {
    console.error('Agent PUT error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const v = await validateRequestWithWorkspace(request);
    if (!v.session) return v.response;

    const permCheck = requirePermission(v.session, 'agent:delete');
    if (!permCheck.allowed) return permCheck.response;

    const { id } = await params;
    const agent = await db.agent.findFirst({ where: { id, workspaceId: v.session.workspaceId } });
    if (!agent) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    await db.agent.delete({ where: { id } });

    await logAuditEvent({
      userId: v.session.user.id,
      workspaceId: v.session.workspaceId,
      action: 'agent:delete',
      resource: 'agent',
      resourceId: id,
      details: `Deleted AI Employee "${agent.name}"`,
      status: 'success',
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Agent DELETE error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
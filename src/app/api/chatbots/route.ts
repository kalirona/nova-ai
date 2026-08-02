import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { validateSession } from '@/lib/auth';
import { requirePermission, logAuditEvent } from '@/lib/permissions';

export async function GET(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    const permCheck = requirePermission(session, 'agent:read');
    if (!permCheck.allowed) return permCheck.response;

    const agents = await db.agent.findMany({
      where: { userId: session.user.id },
      orderBy: { updatedAt: 'desc' },
    });
    return NextResponse.json(agents);
  } catch (error) {
    console.error('Agents GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    const permCheck = requirePermission(session, 'agent:create');
    if (!permCheck.allowed) return permCheck.response;

    const body = await request.json();
    const { name, description, instructions, model, temperature, avatar, projectId,
            personality, greeting, businessContext, conversationRules, humanHandoff,
            widgetSettings, knowledgeIds, status } = body;

    if (!name) return NextResponse.json({ error: 'Name required' }, { status: 400 });

    const agent = await db.agent.create({
      data: {
        userId: session.user.id,
        name,
        description: description || null,
        instructions: instructions || '',
        model: model || 'openai/gpt-4o-mini',
        temperature: temperature ?? 0.7,
        avatar: avatar || null,
        projectId: projectId || null,
        personality: personality || '',
        greeting: greeting || '',
        businessContext: businessContext || '',
        conversationRules: typeof conversationRules === 'string' ? conversationRules : JSON.stringify(conversationRules || {}),
        humanHandoff: typeof humanHandoff === 'string' ? humanHandoff : JSON.stringify(humanHandoff || {}),
        widgetSettings: typeof widgetSettings === 'string' ? widgetSettings : JSON.stringify(widgetSettings || {}),
        knowledgeIds: typeof knowledgeIds === 'string' ? knowledgeIds : JSON.stringify(knowledgeIds || []),
        status: status || 'active',
      },
    });

    await logAuditEvent({
      userId: session.user.id,
      workspaceId: session.workspaceId,
      action: 'agent:create',
      resource: 'agent',
      resourceId: agent.id,
      details: `Created AI Employee "${name}"`,
      status: 'success',
    });

    return NextResponse.json(agent, { status: 201 });
  } catch (error) {
    console.error('Agents POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

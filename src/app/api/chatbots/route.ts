import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requirePermission, logAuditEvent } from '@/lib/permissions';
import { validateRequestWithWorkspace } from '@/lib/workspace-scope';
import { requireProjectInWorkspace } from '@/lib/project-access';

export async function GET(request: NextRequest) {
  try {
    const v = await validateRequestWithWorkspace(request);
    if (!v.session) return v.response;

    const permCheck = requirePermission(v.session, 'agent:read');
    if (!permCheck.allowed) return permCheck.response;

    const agents = await db.agent.findMany({
      where: {
        workspaceId: v.session.workspaceId,
      },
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
    const v = await validateRequestWithWorkspace(request);
    if (!v.session) return v.response;

    const permCheck = requirePermission(v.session, 'agent:create');
    if (!permCheck.allowed) return permCheck.response;

    const body = await request.json();
    const { name, description, instructions, model, temperature, avatar, projectId,
            personality, greeting, businessContext, conversationRules, humanHandoff,
            widgetSettings, knowledgeIds, status } = body;

    if (!name) return NextResponse.json({ error: 'Name required' }, { status: 400 });

    // IDOR fix: validate projectId belongs to this workspace
    if (projectId) {
      const pv = await requireProjectInWorkspace(projectId, v.session.workspaceId);
      if (!pv.project) return pv.response;
    }

    const agent = await db.agent.create({
      data: {
        userId: v.session.user.id,
        workspaceId: v.session.workspaceId,
        name,
        description: description || null,
        instructions: instructions || '',
        model: model || '',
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
      userId: v.session.user.id,
      workspaceId: v.session.workspaceId,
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

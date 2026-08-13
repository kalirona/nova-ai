import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requirePermission, logAuditEvent } from '@/lib/permissions';
import { validateRequestWithWorkspace } from '@/lib/workspace-scope';

export async function GET(request: NextRequest) {
  try {
    const v = await validateRequestWithWorkspace(request);
    if (!v.session) return v.response;

    // RBAC: workflow:read (guest+)
    const permCheck = requirePermission(v.session, 'workflow:read');
    if (!permCheck.allowed) return permCheck.response;

    const workflows = await db.workflow.findMany({
      where: { workspaceId: v.session.workspaceId },
      orderBy: { updatedAt: 'desc' },
    });
    return NextResponse.json(workflows);
  } catch (error) {
    console.error('Workflows GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const v = await validateRequestWithWorkspace(request);
    if (!v.session) return v.response;

    // RBAC: workflow:create (member+)
    const permCheck = requirePermission(v.session, 'workflow:create');
    if (!permCheck.allowed) return permCheck.response;

    const body = await request.json();
    const workflow = await db.workflow.create({
      data: {
        name: body.name || 'Untitled Workflow',
        description: body.description || '',
        status: body.status || 'draft',
        nodes: body.nodes ? JSON.stringify(body.nodes) : '[]',
        userId: v.session.user.id,
        workspaceId: v.session.workspaceId,
      },
    });

    await logAuditEvent({
      userId: v.session.user.id,
      workspaceId: v.session.workspaceId,
      action: 'workflow:create',
      resource: 'workflow',
      resourceId: workflow.id,
      details: `Created workflow "${workflow.name}"`,
      status: 'success',
    });

    return NextResponse.json(workflow, { status: 201 });
  } catch (error) {
    console.error('Workflows POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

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

    // RBAC: agent:read (guest+)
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

    // RBAC: agent:create (member+)
    const permCheck = requirePermission(session, 'agent:create');
    if (!permCheck.allowed) return permCheck.response;

    const { name, description, instructions, model, temperature, avatar, projectId } = await request.json();
    if (!name) return NextResponse.json({ error: 'Name required' }, { status: 400 });

    const agent = await db.agent.create({
      data: { userId: session.user.id, name, description, instructions: instructions || '', model: model || 'openai/gpt-4o-mini', temperature: temperature ?? 0.7, avatar, projectId: projectId || null },
    });

    await db.activity.create({ data: { userId: session.user.id, type: 'agent_created', description: `Created agent "${name}"` } });
    return NextResponse.json(agent, { status: 201 });
  } catch (error) {
    console.error('Agents POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
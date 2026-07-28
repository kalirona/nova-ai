import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { validateSession } from '@/lib/auth';

export async function GET(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    const workflows = await db.workflow.findMany({
      where: { userId: session.user.id },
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
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    const body = await request.json();
    const workflow = await db.workflow.create({
      data: {
        name: body.name || 'Untitled Workflow',
        description: body.description || '',
        status: body.status || 'draft',
        nodes: body.nodes ? JSON.stringify(body.nodes) : '[]',
        userId: session.user.id,
      },
    });
    return NextResponse.json(workflow, { status: 201 });
  } catch (error) {
    console.error('Workflows POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

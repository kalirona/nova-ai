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

    // RBAC: document:read (guest+)
    const permCheck = requirePermission(session, 'document:read');
    if (!permCheck.allowed) return permCheck.response;

    const { id } = await params;
    const doc = await db.document.findUnique({ where: { id, userId: session.user.id } });
    if (!doc) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json(doc);
  } catch (error) {
    console.error('Document GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    // RBAC: document:update (member+)
    const permCheck = requirePermission(session, 'document:update');
    if (!permCheck.allowed) return permCheck.response;

    const { id } = await params;
    const data = await request.json();
    // Field allowlist: prevent overwriting protected fields
    const DOC_ALLOWED = ['title', 'content', 'type', 'status'] as const;
    const updateData: Record<string, unknown> = {};
    for (const field of DOC_ALLOWED) {
      if (data[field] !== undefined) updateData[field] = data[field];
    }
    const doc = await db.document.update({ where: { id, userId: session.user.id }, data: updateData });
    return NextResponse.json(doc);
  } catch (error) {
    console.error('Document PUT error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    // RBAC: document:delete (manager+)
    const permCheck = requirePermission(session, 'document:delete');
    if (!permCheck.allowed) return permCheck.response;

    const { id } = await params;
    await db.document.delete({ where: { id, userId: session.user.id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Document DELETE error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
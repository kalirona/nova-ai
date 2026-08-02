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

    // RBAC: settings:read requires member role
    const permCheck = requirePermission(session, 'settings:read');
    if (!permCheck.allowed) return permCheck.response;

    const user = await db.user.findUnique({ where: { id: session.user.id } });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });
    // Never expose passwordHash to client
    const { passwordHash: _ph, ...safeUser } = user;
    return NextResponse.json(safeUser);
  } catch (error) {
    console.error('Settings GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    // RBAC: settings:update requires member role
    const permCheck = requirePermission(session, 'settings:update');
    if (!permCheck.allowed) return permCheck.response;

    const data = await request.json();
    // Field allowlist: only name and image are updatable
    const ALLOWED_FIELDS = ['name', 'image'] as const;
    const updateData: Record<string, unknown> = {};
    for (const field of ALLOWED_FIELDS) {
      if (data[field] !== undefined) updateData[field] = data[field];
    }
    const user = await db.user.update({
      where: { id: session.user.id },
      data: updateData,
    });
    // Never expose passwordHash to client
    const { passwordHash: _ph, ...safeUser } = user;
    return NextResponse.json(safeUser);
  } catch (error) {
    console.error('Settings PUT error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

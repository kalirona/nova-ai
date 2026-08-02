import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { validateSession } from '@/lib/auth';
import { requirePermission } from '@/lib/permissions';
import { randomBytes } from 'crypto';

export async function GET(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    // RBAC: apikey:read requires manager role
    const permCheck = requirePermission(session, 'apikey:read');
    if (!permCheck.allowed) return permCheck.response;

    const keys = await db.apiKey.findMany({
      where: { userId: session.user.id },
      select: { id: true, name: true, lastUsedAt: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    });
    return NextResponse.json(keys);
  } catch (error) {
    console.error('API Keys GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    // RBAC: apikey:create requires manager role
    const permCheck = requirePermission(session, 'apikey:create');
    if (!permCheck.allowed) return permCheck.response;

    const { name } = await request.json();
    if (!name) return NextResponse.json({ error: 'Name required' }, { status: 400 });

    const key = 'bh_sk_' + randomBytes(24).toString('hex');
    const apiKey = await db.apiKey.create({
      data: { userId: session.user.id, name, key },
    });

    // Return safe fields + plaintext key (shown only once at creation)
    return NextResponse.json({
      id: apiKey.id,
      name: apiKey.name,
      createdAt: apiKey.createdAt,
      key, // only returned at creation time
    }, { status: 201 });
  } catch (error) {
    console.error('API Keys POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    // RBAC: apikey:delete requires admin role
    const permCheck = requirePermission(session, 'apikey:delete');
    if (!permCheck.allowed) return permCheck.response;

    const { id } = await request.json();
    await db.apiKey.deleteMany({ where: { id, userId: session.user.id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('API Keys DELETE error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

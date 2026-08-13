import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requirePermission, logAuditEvent } from '@/lib/permissions';
import { validateRequestWithWorkspace } from '@/lib/workspace-scope';
import { randomBytes } from 'crypto';

export async function GET(request: NextRequest) {
  try {
    const v = await validateRequestWithWorkspace(request);
    if (!v.session) return v.response;

    // RBAC: apikey:read requires manager role
    const permCheck = requirePermission(v.session, 'apikey:read');
    if (!permCheck.allowed) return permCheck.response;

    const keys = await db.apiKey.findMany({
      where: { workspaceId: v.session.workspaceId },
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
    const v = await validateRequestWithWorkspace(request);
    if (!v.session) return v.response;

    // RBAC: apikey:create requires manager role
    const permCheck = requirePermission(v.session, 'apikey:create');
    if (!permCheck.allowed) return permCheck.response;

    const { name } = await request.json();
    if (!name) return NextResponse.json({ error: 'Name required' }, { status: 400 });

    const key = 'bh_sk_' + randomBytes(24).toString('hex');
    const apiKey = await db.apiKey.create({
      data: { userId: v.session.user.id, workspaceId: v.session.workspaceId, name, key },
    });

    await logAuditEvent({
      userId: v.session.user.id,
      workspaceId: v.session.workspaceId,
      action: 'apikey:create',
      resource: 'apikey',
      resourceId: apiKey.id,
      details: `Created API key "${name}"`,
      status: 'success',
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
    const v = await validateRequestWithWorkspace(request);
    if (!v.session) return v.response;

    // RBAC: apikey:delete requires admin role
    const permCheck = requirePermission(v.session, 'apikey:delete');
    if (!permCheck.allowed) return permCheck.response;

    const { id } = await request.json();
    await db.apiKey.deleteMany({ where: { id, workspaceId: v.session.workspaceId } });

    await logAuditEvent({
      userId: v.session.user.id,
      workspaceId: v.session.workspaceId,
      action: 'apikey:delete',
      resource: 'apikey',
      resourceId: id,
      status: 'success',
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('API Keys DELETE error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { validateSession } from '@/lib/auth';
import { requirePermission, logAuditEvent } from '@/lib/permissions';

// ---------------------------------------------------------------------------
// Auth helper
// ---------------------------------------------------------------------------

async function authenticateRead(request: NextRequest) {
  const token = request.headers.get('authorization')?.replace('Bearer ', '');
  if (!token) return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  const session = await validateSession(token);
  if (!session) return { error: NextResponse.json({ error: 'Invalid session' }, { status: 401 }) };
  const perm = requirePermission(session, 'billing:read');
  if (!perm.allowed) return { error: perm.response };
  return { session: perm.ctx };
}

async function authenticateWrite(request: NextRequest) {
  const token = request.headers.get('authorization')?.replace('Bearer ', '');
  if (!token) return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  const session = await validateSession(token);
  if (!session) return { error: NextResponse.json({ error: 'Invalid session' }, { status: 401 }) };
  const perm = requirePermission(session, 'billing:update');
  if (!perm.allowed) return { error: perm.response };
  return { session: perm.ctx };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const SLUG_REGEX = /^[a-z][a-z0-9_]*$/;

function parseEnvironments(raw: unknown): string[] {
  if (!raw) return ['production', 'staging', 'development'];
  if (typeof raw === 'string') {
    try { return JSON.parse(raw); } catch { return [raw]; }
  }
  if (Array.isArray(raw) && raw.every((v: unknown) => typeof v === 'string')) {
    return raw as string[];
  }
  return [];
}

function parseMetadata(raw: unknown): Record<string, unknown> {
  if (!raw) return {};
  if (typeof raw === 'string') {
    try { return JSON.parse(raw) as Record<string, unknown>; } catch { return {}; }
  }
  if (typeof raw === 'object' && raw !== null && !Array.isArray(raw)) {
    return raw as Record<string, unknown>;
  }
  return {};
}

function formatFlag(flag: { id: string; key: string; label: string; description: string; enabled: boolean; environments: string; rolloutPercentage: number; metadata: string; createdAt: Date; updatedAt: Date }) {
  return {
    id: flag.id,
    key: flag.key,
    label: flag.label,
    description: flag.description,
    enabled: flag.enabled,
    environments: parseEnvironments(flag.environments),
    rolloutPercentage: flag.rolloutPercentage,
    metadata: parseMetadata(flag.metadata),
    createdAt: flag.createdAt.toISOString(),
    updatedAt: flag.updatedAt.toISOString(),
  };
}

// ---------------------------------------------------------------------------
// GET /api/admin/feature-flags/[id]
// ---------------------------------------------------------------------------

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await authenticateRead(request);
    if (auth.error) return auth.error;

    const { id } = await params;
    if (!id) {
      return NextResponse.json({ error: 'Feature flag ID is required' }, { status: 400 });
    }

    const flag = await db.featureFlag.findUnique({ where: { id } });
    if (!flag) {
      return NextResponse.json({ error: 'Feature flag not found' }, { status: 404 });
    }

    return NextResponse.json(formatFlag(flag));
  } catch (error) {
    console.error('Admin feature-flags [id] GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// PUT /api/admin/feature-flags/[id]
// ---------------------------------------------------------------------------

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await authenticateWrite(request);
    if (auth.error) return auth.error;

    const { id } = await params;
    if (!id) {
      return NextResponse.json({ error: 'Feature flag ID is required' }, { status: 400 });
    }

    const existing = await db.featureFlag.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Feature flag not found' }, { status: 404 });
    }

    let body: Record<string, unknown>;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    // Validate key if provided
    if (body.key !== undefined) {
      if (typeof body.key !== 'string' || !SLUG_REGEX.test(body.key)) {
        return NextResponse.json({ error: 'key must be a slug (lowercase, starts with letter, alphanumeric/underscores)' }, { status: 400 });
      }
      if (body.key !== existing.key) {
        const duplicate = await db.featureFlag.findUnique({ where: { key: body.key as string } });
        if (duplicate) {
          return NextResponse.json({ error: 'Feature flag key already exists' }, { status: 409 });
        }
      }
    }

    // Validate label
    if (body.label !== undefined && typeof body.label !== 'string') {
      return NextResponse.json({ error: 'label must be a string' }, { status: 400 });
    }

    // Validate description
    if (body.description !== undefined && typeof body.description !== 'string') {
      return NextResponse.json({ error: 'description must be a string' }, { status: 400 });
    }

    // Validate enabled
    if (body.enabled !== undefined && typeof body.enabled !== 'boolean') {
      return NextResponse.json({ error: 'enabled must be a boolean' }, { status: 400 });
    }

    // Validate environments
    if (body.environments !== undefined) {
      if (!Array.isArray(body.environments) || !body.environments.every((v: unknown) => typeof v === 'string')) {
        return NextResponse.json({ error: 'environments must be a JSON array of strings' }, { status: 400 });
      }
    }

    // Validate rolloutPercentage
    if (body.rolloutPercentage !== undefined) {
      const rp = body.rolloutPercentage as number;
      if (!Number.isInteger(rp) || rp < 0 || rp > 100) {
        return NextResponse.json({ error: 'rolloutPercentage must be an integer 0-100' }, { status: 400 });
      }
    }

    // Validate metadata
    if (body.metadata !== undefined) {
      if (typeof body.metadata !== 'object' || body.metadata === null || Array.isArray(body.metadata)) {
        return NextResponse.json({ error: 'metadata must be a JSON object' }, { status: 400 });
      }
    }

    // Build update data
    const updateData: Record<string, unknown> = {};
    if (body.key !== undefined) updateData.key = body.key;
    if (body.label !== undefined) updateData.label = body.label;
    if (body.description !== undefined) updateData.description = body.description;
    if (body.enabled !== undefined) updateData.enabled = body.enabled;
    if (body.environments !== undefined) updateData.environments = JSON.stringify(body.environments);
    if (body.rolloutPercentage !== undefined) updateData.rolloutPercentage = body.rolloutPercentage;
    if (body.metadata !== undefined) updateData.metadata = JSON.stringify(body.metadata);

    const flag = await db.featureFlag.update({
      where: { id },
      data: updateData,
    });

    logAuditEvent({
      userId: auth.session.user.id,
      workspaceId: auth.session.workspaceId,
      action: 'feature_flag.update',
      resource: 'feature_flag',
      resourceId: id,
      details: `Updated feature flag: ${flag.key}`,
      ip: request.headers.get('x-forwarded-for') || undefined,
      userAgent: request.headers.get('user-agent') || undefined,
      status: 'success',
    });

    return NextResponse.json(formatFlag(flag));
  } catch (error) {
    console.error('Admin feature-flags [id] PUT error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// DELETE /api/admin/feature-flags/[id]
// ---------------------------------------------------------------------------

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await authenticateWrite(request);
    if (auth.error) return auth.error;

    const { id } = await params;
    if (!id) {
      return NextResponse.json({ error: 'Feature flag ID is required' }, { status: 400 });
    }

    const existing = await db.featureFlag.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Feature flag not found' }, { status: 404 });
    }

    await db.featureFlag.delete({ where: { id } });

    logAuditEvent({
      userId: auth.session.user.id,
      workspaceId: auth.session.workspaceId,
      action: 'feature_flag.delete',
      resource: 'feature_flag',
      resourceId: id,
      details: `Deleted feature flag: ${existing.key}`,
      ip: request.headers.get('x-forwarded-for') || undefined,
      userAgent: request.headers.get('user-agent') || undefined,
      status: 'success',
    });

    return NextResponse.json({ success: true, deleted: existing.key });
  } catch (error) {
    console.error('Admin feature-flags [id] DELETE error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

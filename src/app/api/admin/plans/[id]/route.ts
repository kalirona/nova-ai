import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { validateSession } from '@/lib/auth';
import { requirePermission, logAuditEvent } from '@/lib/permissions';
import { invalidatePlanCache, formatPlanFromDb } from '@/lib/plan-service';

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
// Validation helpers (same rules as create, but key is optional on update)
// ---------------------------------------------------------------------------

const VALID_BILLING_TYPES = ['subscription', 'lifetime', 'free'] as const;
const VALID_STATUSES = ['active', 'draft', 'archived'] as const;
const KEY_REGEX = /^[a-z0-9_]+$/;

function validatePlanBody(body: Record<string, unknown>): string | null {
  if (body.key !== undefined) {
    if (typeof body.key !== 'string') return 'key must be a string';
    if (body.key.length === 0 || body.key.length > 50) return 'key must be 1-50 characters';
    if (!KEY_REGEX.test(body.key)) return 'key must be lowercase alphanumeric with underscores';
  }

  if (body.name !== undefined) {
    if (typeof body.name !== 'string') return 'name must be a string';
    if (body.name.length < 1 || body.name.length > 100) return 'name must be 1-100 characters';
  }

  if (body.description !== undefined) {
    if (typeof body.description !== 'string') return 'description must be a string';
    if (body.description.length > 500) return 'description must be at most 500 characters';
  }

  if (body.billingType !== undefined) {
    if (!VALID_BILLING_TYPES.includes(body.billingType as typeof VALID_BILLING_TYPES[number])) {
      return 'billingType must be one of: subscription, lifetime, free';
    }
  }

  if (body.monthlyPrice !== undefined) {
    if (!Number.isInteger(body.monthlyPrice) || (body.monthlyPrice as number) < 0) {
      return 'monthlyPrice must be an integer >= 0';
    }
  }

  if (body.annualPrice !== undefined) {
    if (!Number.isInteger(body.annualPrice) || (body.annualPrice as number) < 0) {
      return 'annualPrice must be an integer >= 0';
    }
  }

  if (body.annualSavings !== undefined) {
    if (!Number.isInteger(body.annualSavings) || (body.annualSavings as number) < 0 || (body.annualSavings as number) > 100) {
      return 'annualSavings must be an integer 0-100';
    }
  }

  if (body.monthlyCredits !== undefined) {
    const mc = body.monthlyCredits as number;
    if (!Number.isInteger(mc) || (mc !== -1 && mc < 0)) {
      return 'monthlyCredits must be -1 (unlimited) or >= 0';
    }
  }

  if (body.oneTimeCredits !== undefined) {
    if (!Number.isInteger(body.oneTimeCredits) || (body.oneTimeCredits as number) < 0) {
      return 'oneTimeCredits must be an integer >= 0';
    }
  }

  if (body.storageMb !== undefined) {
    const sm = body.storageMb as number;
    if (!Number.isInteger(sm) || (sm !== -1 && sm < 0)) {
      return 'storageMb must be -1 (unlimited) or >= 0';
    }
  }

  if (body.trialDays !== undefined) {
    if (!Number.isInteger(body.trialDays) || (body.trialDays as number) < 0 || (body.trialDays as number) > 90) {
      return 'trialDays must be an integer 0-90';
    }
  }

  if (body.sortOrder !== undefined) {
    if (!Number.isInteger(body.sortOrder) || (body.sortOrder as number) < 0 || (body.sortOrder as number) > 999) {
      return 'sortOrder must be an integer 0-999';
    }
  }

  if (body.isPopular !== undefined && typeof body.isPopular !== 'boolean') {
    return 'isPopular must be a boolean';
  }

  if (body.status !== undefined) {
    if (!VALID_STATUSES.includes(body.status as typeof VALID_STATUSES[number])) {
      return 'status must be one of: active, draft, archived';
    }
  }

  if (body.allowedModelTypes !== undefined) {
    if (!Array.isArray(body.allowedModelTypes) || !body.allowedModelTypes.every((v: unknown) => typeof v === 'string')) {
      return 'allowedModelTypes must be a JSON array of strings';
    }
  }

  if (body.allowedCapabilities !== undefined) {
    if (!Array.isArray(body.allowedCapabilities) || !body.allowedCapabilities.every((v: unknown) => typeof v === 'string')) {
      return 'allowedCapabilities must be a JSON array of strings';
    }
  }

  if (body.features !== undefined) {
    if (!Array.isArray(body.features)) return 'features must be a JSON array';
    for (const f of body.features) {
      if (!f || typeof f !== 'object') return 'each feature must be an object';
      if (typeof f.key !== 'string' || !f.key) return 'each feature must have a string key';
      if (typeof f.label !== 'string' || !f.label) return 'each feature must have a string label';
    }
  }

  if (body.highlightedFeatures !== undefined) {
    if (!Array.isArray(body.highlightedFeatures) || !body.highlightedFeatures.every((v: unknown) => typeof v === 'string')) {
      return 'highlightedFeatures must be a JSON array of strings';
    }
  }

  if (body.limits !== undefined) {
    if (!Array.isArray(body.limits)) return 'limits must be an array';
    for (const l of body.limits) {
      if (!l || typeof l !== 'object') return 'each limit must be an object';
      if (typeof l.resource !== 'string' || !l.resource) return 'each limit must have a string resource';
      if (!Number.isInteger(l.limitValue)) return 'each limit must have an integer limitValue';
      if (typeof l.label !== 'string') return 'each limit must have a string label';
    }
  }

  if (body.featureFlags !== undefined) {
    if (!Array.isArray(body.featureFlags)) return 'featureFlags must be an array';
    for (const f of body.featureFlags) {
      if (!f || typeof f !== 'object') return 'each featureFlag must be an object';
      if (typeof f.featureKey !== 'string' || !f.featureKey) return 'each featureFlag must have a string featureKey';
      if (typeof f.label !== 'string' || !f.label) return 'each featureFlag must have a string label';
      if (f.description !== undefined && typeof f.description !== 'string') return 'featureFlag description must be a string';
      if (f.enabled !== undefined && typeof f.enabled !== 'boolean') return 'featureFlag enabled must be a boolean';
    }
  }

  return null;
}

// ---------------------------------------------------------------------------
// GET /api/admin/plans/[id]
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
      return NextResponse.json({ error: 'Plan ID is required' }, { status: 400 });
    }

    const plan = await db.plan.findUnique({
      where: { id },
      include: {
        planLimits: true,
        featureFlags: true,
        _count: { select: { subscriptions: true } },
      },
    });

    if (!plan) {
      return NextResponse.json({ error: 'Plan not found' }, { status: 404 });
    }

    return NextResponse.json(formatPlanFromDb(plan));
  } catch (error) {
    console.error('Admin plans [id] GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// PUT /api/admin/plans/[id]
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
      return NextResponse.json({ error: 'Plan ID is required' }, { status: 400 });
    }

    const existing = await db.plan.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Plan not found' }, { status: 404 });
    }

    let body: Record<string, unknown>;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const validationError = validatePlanBody(body);
    if (validationError) {
      return NextResponse.json({ error: validationError }, { status: 400 });
    }

    // Check uniqueness of key if changing
    if (body.key !== undefined && body.key !== existing.key) {
      const existingKey = await db.plan.findUnique({ where: { key: body.key as string } });
      if (existingKey) {
        return NextResponse.json({ error: 'Plan key already exists' }, { status: 409 });
      }
    }

    // Build update data
    const updateData: Record<string, unknown> = {};
    const stringFields = ['key', 'name', 'description', 'billingType', 'status'];
    for (const field of stringFields) {
      if (body[field] !== undefined) updateData[field] = body[field];
    }

    const intFields = ['monthlyPrice', 'annualPrice', 'annualSavings', 'monthlyCredits', 'oneTimeCredits', 'storageMb', 'trialDays', 'sortOrder'];
    for (const field of intFields) {
      if (body[field] !== undefined) updateData[field] = body[field];
    }

    if (body.isPopular !== undefined) updateData.isPopular = body.isPopular;

    // JSON array fields
    if (body.allowedModelTypes !== undefined) updateData.allowedModelTypes = JSON.stringify(body.allowedModelTypes);
    if (body.allowedCapabilities !== undefined) updateData.allowedCapabilities = JSON.stringify(body.allowedCapabilities);
    if (body.features !== undefined) updateData.features = JSON.stringify(body.features);
    if (body.highlightedFeatures !== undefined) updateData.highlightedFeatures = JSON.stringify(body.highlightedFeatures);

    const plan = await db.$transaction(async (tx) => {
      const p = await tx.plan.update({
        where: { id },
        data: updateData,
        include: { planLimits: true, featureFlags: true },
      });

      // Upsert plan limits
      if (body.limits !== undefined) {
        // Delete existing limits not in the new set
        const newResources = (body.limits as Array<{ resource: string }>).map((l) => l.resource);
        if (newResources.length > 0) {
          await tx.planLimit.deleteMany({
            where: { planId: id, resource: { notIn: newResources } },
          });
        } else {
          await tx.planLimit.deleteMany({ where: { planId: id } });
        }

        for (const l of body.limits as Array<{ resource: string; limitValue: number; label: string }>) {
          await tx.planLimit.upsert({
            where: { planId_resource: { planId: id, resource: l.resource } },
            update: { limitValue: l.limitValue, label: l.label },
            create: { planId: id, resource: l.resource, limitValue: l.limitValue, label: l.label },
          });
        }
      }

      // Upsert plan feature flags
      if (body.featureFlags !== undefined) {
        const newKeys = (body.featureFlags as Array<{ featureKey: string }>).map((f) => f.featureKey);
        if (newKeys.length > 0) {
          await tx.planFeatureFlag.deleteMany({
            where: { planId: id, featureKey: { notIn: newKeys } },
          });
        } else {
          await tx.planFeatureFlag.deleteMany({ where: { planId: id } });
        }

        for (const f of body.featureFlags as Array<{ featureKey: string; label: string; description?: string; enabled?: boolean }>) {
          await tx.planFeatureFlag.upsert({
            where: { planId_featureKey: { planId: id, featureKey: f.featureKey } },
            update: { label: f.label, description: f.description || '', enabled: f.enabled ?? true },
            create: { planId: id, featureKey: f.featureKey, label: f.label, description: f.description || '', enabled: f.enabled ?? true },
          });
        }
      }

      return p;
    });

    invalidatePlanCache();

    // Fetch full plan for response
    const fullPlan = await db.plan.findUnique({
      where: { id },
      include: { planLimits: true, featureFlags: true },
    });

    logAuditEvent({
      userId: auth.session.user.id,
      workspaceId: auth.session.workspaceId,
      action: 'plan.update',
      resource: 'plan',
      resourceId: id,
      details: `Updated plan: ${plan.key}`,
      ip: request.headers.get('x-forwarded-for') || undefined,
      userAgent: request.headers.get('user-agent') || undefined,
      status: 'success',
    });

    return NextResponse.json(fullPlan ? formatPlanFromDb(fullPlan) : null);
  } catch (error) {
    console.error('Admin plans [id] PUT error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// DELETE /api/admin/plans/[id] — soft-delete (set status='archived')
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
      return NextResponse.json({ error: 'Plan ID is required' }, { status: 400 });
    }

    const existing = await db.plan.findUnique({
      where: { id },
      include: {
        subscriptions: { where: { status: 'active' } },
      },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Plan not found' }, { status: 404 });
    }

    if (existing.status === 'archived') {
      return NextResponse.json({ error: 'Plan is already archived' }, { status: 400 });
    }

    // Check for active subscriptions
    if (existing.subscriptions && existing.subscriptions.length > 0) {
      return NextResponse.json(
        { error: `Cannot archive plan: ${existing.subscriptions.length} active subscription(s) reference this plan` },
        { status: 409 },
      );
    }

    const plan = await db.plan.update({
      where: { id },
      data: { status: 'archived' },
      include: { planLimits: true, featureFlags: true },
    });

    invalidatePlanCache();

    logAuditEvent({
      userId: auth.session.user.id,
      workspaceId: auth.session.workspaceId,
      action: 'plan.archive',
      resource: 'plan',
      resourceId: id,
      details: `Archived plan: ${plan.key}`,
      ip: request.headers.get('x-forwarded-for') || undefined,
      userAgent: request.headers.get('user-agent') || undefined,
      status: 'success',
    });

    return NextResponse.json(formatPlanFromDb(plan));
  } catch (error) {
    console.error('Admin plans [id] DELETE error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

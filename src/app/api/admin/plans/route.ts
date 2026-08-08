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
// Validation helpers
// ---------------------------------------------------------------------------

const VALID_BILLING_TYPES = ['subscription', 'lifetime', 'free'] as const;
const VALID_STATUSES = ['active', 'draft', 'archived'] as const;
const KEY_REGEX = /^[a-z0-9_]+$/;

function validatePlanBody(body: Record<string, unknown>, isUpdate = false): string | null {
  // key
  if (!isUpdate || body.key !== undefined) {
    const key = body.key;
    if (!isUpdate && (key === undefined || key === null)) return 'key is required';
    if (key !== undefined && key !== null) {
      if (typeof key !== 'string') return 'key must be a string';
      if (key.length === 0 || key.length > 50) return 'key must be 1-50 characters';
      if (!KEY_REGEX.test(key)) return 'key must be lowercase alphanumeric with underscores';
    }
  }

  // name
  if (body.name !== undefined) {
    if (typeof body.name !== 'string') return 'name must be a string';
    if (body.name.length < 1 || body.name.length > 100) return 'name must be 1-100 characters';
  }

  // description
  if (body.description !== undefined) {
    if (typeof body.description !== 'string') return 'description must be a string';
    if (body.description.length > 500) return 'description must be at most 500 characters';
  }

  // billingType
  if (body.billingType !== undefined) {
    if (!VALID_BILLING_TYPES.includes(body.billingType as typeof VALID_BILLING_TYPES[number])) {
      return 'billingType must be one of: subscription, lifetime, free';
    }
  }

  // monthlyPrice
  if (body.monthlyPrice !== undefined) {
    if (!Number.isInteger(body.monthlyPrice) || (body.monthlyPrice as number) < 0) {
      return 'monthlyPrice must be an integer >= 0';
    }
  }

  // annualPrice
  if (body.annualPrice !== undefined) {
    if (!Number.isInteger(body.annualPrice) || (body.annualPrice as number) < 0) {
      return 'annualPrice must be an integer >= 0';
    }
  }

  // annualSavings
  if (body.annualSavings !== undefined) {
    if (!Number.isInteger(body.annualSavings) || (body.annualSavings as number) < 0 || (body.annualSavings as number) > 100) {
      return 'annualSavings must be an integer 0-100';
    }
  }

  // monthlyCredits
  if (body.monthlyCredits !== undefined) {
    const mc = body.monthlyCredits as number;
    if (!Number.isInteger(mc) || (mc !== -1 && mc < 0)) {
      return 'monthlyCredits must be -1 (unlimited) or >= 0';
    }
  }

  // oneTimeCredits
  if (body.oneTimeCredits !== undefined) {
    if (!Number.isInteger(body.oneTimeCredits) || (body.oneTimeCredits as number) < 0) {
      return 'oneTimeCredits must be an integer >= 0';
    }
  }

  // storageMb
  if (body.storageMb !== undefined) {
    const sm = body.storageMb as number;
    if (!Number.isInteger(sm) || (sm !== -1 && sm < 0)) {
      return 'storageMb must be -1 (unlimited) or >= 0';
    }
  }

  // trialDays
  if (body.trialDays !== undefined) {
    if (!Number.isInteger(body.trialDays) || (body.trialDays as number) < 0 || (body.trialDays as number) > 90) {
      return 'trialDays must be an integer 0-90';
    }
  }

  // sortOrder
  if (body.sortOrder !== undefined) {
    if (!Number.isInteger(body.sortOrder) || (body.sortOrder as number) < 0 || (body.sortOrder as number) > 999) {
      return 'sortOrder must be an integer 0-999';
    }
  }

  // isPopular
  if (body.isPopular !== undefined && typeof body.isPopular !== 'boolean') {
    return 'isPopular must be a boolean';
  }

  // status
  if (body.status !== undefined) {
    if (!VALID_STATUSES.includes(body.status as typeof VALID_STATUSES[number])) {
      return 'status must be one of: active, draft, archived';
    }
  }

  // allowedModelTypes
  if (body.allowedModelTypes !== undefined) {
    if (!Array.isArray(body.allowedModelTypes) || !body.allowedModelTypes.every((v: unknown) => typeof v === 'string')) {
      return 'allowedModelTypes must be a JSON array of strings';
    }
  }

  // allowedCapabilities
  if (body.allowedCapabilities !== undefined) {
    if (!Array.isArray(body.allowedCapabilities) || !body.allowedCapabilities.every((v: unknown) => typeof v === 'string')) {
      return 'allowedCapabilities must be a JSON array of strings';
    }
  }

  // features
  if (body.features !== undefined) {
    if (!Array.isArray(body.features)) return 'features must be a JSON array';
    for (const f of body.features) {
      if (!f || typeof f !== 'object') return 'each feature must be an object';
      if (typeof f.key !== 'string' || !f.key) return 'each feature must have a string key';
      if (typeof f.label !== 'string' || !f.label) return 'each feature must have a string label';
    }
  }

  // highlightedFeatures
  if (body.highlightedFeatures !== undefined) {
    if (!Array.isArray(body.highlightedFeatures) || !body.highlightedFeatures.every((v: unknown) => typeof v === 'string')) {
      return 'highlightedFeatures must be a JSON array of strings';
    }
  }

  // limits
  if (body.limits !== undefined) {
    if (!Array.isArray(body.limits)) return 'limits must be an array';
    for (const l of body.limits) {
      if (!l || typeof l !== 'object') return 'each limit must be an object';
      if (typeof l.resource !== 'string' || !l.resource) return 'each limit must have a string resource';
      if (!Number.isInteger(l.limitValue)) return 'each limit must have an integer limitValue';
      if (typeof l.label !== 'string') return 'each limit must have a string label';
    }
  }

  // featureFlags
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
// GET /api/admin/plans
// ---------------------------------------------------------------------------

export async function GET(request: NextRequest) {
  try {
    const auth = await authenticateRead(request);
    if (auth.error) return auth.error;

    const { searchParams } = new URL(request.url);
    const statusFilter = searchParams.get('status');

    const where: Record<string, unknown> = {};
    if (statusFilter && ['active', 'draft', 'archived'].includes(statusFilter)) {
      where.status = statusFilter;
    }

    const plans = await db.plan.findMany({
      where,
      orderBy: { sortOrder: 'asc' },
      include: {
        planLimits: true,
        featureFlags: true,
        _count: { select: { subscriptions: true } },
      },
    });

    return NextResponse.json(plans.map(formatPlanFromDb));
  } catch (error) {
    console.error('Admin plans GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// POST /api/admin/plans
// ---------------------------------------------------------------------------

export async function POST(request: NextRequest) {
  try {
    const auth = await authenticateWrite(request);
    if (auth.error) return auth.error;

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

    // Check uniqueness of key
    const existingKey = await db.plan.findUnique({ where: { key: body.key as string } });
    if (existingKey) {
      return NextResponse.json({ error: 'Plan key already exists' }, { status: 409 });
    }

    // Parse JSON fields safely
    const allowedModelTypes = body.allowedModelTypes ?? [];
    const allowedCapabilities = body.allowedCapabilities ?? [];
    const features = body.features ?? [];
    const highlightedFeatures = body.highlightedFeatures ?? [];
    const limits = (body.limits ?? []) as Array<{ resource: string; limitValue: number; label: string }>;
    const featureFlags = (body.featureFlags ?? []) as Array<{ featureKey: string; label: string; description?: string; enabled?: boolean }>;

    const plan = await db.$transaction(async (tx) => {
      const p = await tx.plan.create({
        data: {
          key: body.key as string,
          name: body.name as string,
          description: (body.description as string) || '',
          billingType: (body.billingType as string) || 'subscription',
          monthlyPrice: (body.monthlyPrice as number) ?? 0,
          annualPrice: (body.annualPrice as number) ?? 0,
          annualSavings: (body.annualSavings as number) ?? 0,
          monthlyCredits: (body.monthlyCredits as number) ?? 0,
          oneTimeCredits: (body.oneTimeCredits as number) ?? 0,
          storageMb: (body.storageMb as number) ?? 0,
          trialDays: (body.trialDays as number) ?? 0,
          sortOrder: (body.sortOrder as number) ?? 0,
          isPopular: (body.isPopular as boolean) ?? false,
          status: (body.status as string) || 'active',
          allowedModelTypes: JSON.stringify(allowedModelTypes),
          allowedCapabilities: JSON.stringify(allowedCapabilities),
          features: JSON.stringify(features),
          highlightedFeatures: JSON.stringify(highlightedFeatures),
        },
        include: { planLimits: true, featureFlags: true },
      });

      // Upsert plan limits
      for (const l of limits) {
        await tx.planLimit.upsert({
          where: { planId_resource: { planId: p.id, resource: l.resource } },
          update: { limitValue: l.limitValue, label: l.label },
          create: { planId: p.id, resource: l.resource, limitValue: l.limitValue, label: l.label },
        });
      }

      // Upsert plan feature flags
      for (const f of featureFlags) {
        await tx.planFeatureFlag.upsert({
          where: { planId_featureKey: { planId: p.id, featureKey: f.featureKey } },
          update: { label: f.label, description: f.description || '', enabled: f.enabled ?? true },
          create: { planId: p.id, featureKey: f.featureKey, label: f.label, description: f.description || '', enabled: f.enabled ?? true },
        });
      }

      return p;
    });

    invalidatePlanCache();

    // Fetch the full plan with relations for response
    const fullPlan = await db.plan.findUnique({
      where: { id: plan.id },
      include: { planLimits: true, featureFlags: true },
    });

    logAuditEvent({
      userId: auth.session.user.id,
      workspaceId: auth.session.workspaceId,
      action: 'plan.create',
      resource: 'plan',
      resourceId: plan.id,
      details: `Created plan: ${plan.key}`,
      ip: request.headers.get('x-forwarded-for') || undefined,
      userAgent: request.headers.get('user-agent') || undefined,
      status: 'success',
    });

    return NextResponse.json(fullPlan ? formatPlanFromDb(fullPlan) : null, { status: 201 });
  } catch (error) {
    console.error('Admin plans POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

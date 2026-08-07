import { NextRequest, NextResponse } from 'next/server';
import { validateSession } from '@/lib/auth';
import { requirePermission, logAuditEvent } from '@/lib/permissions';
import { paypalProvider } from '@/lib/payment';
import type { PlanKey } from '@/lib/payment';
import { getPlanByKey, getActivePlans } from '@/lib/plan-service';

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

export async function POST(request: NextRequest) {
  try {
    // Auth
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    // RBAC
    const permCheck = requirePermission(session, 'billing:update');
    if (!permCheck.allowed) return permCheck.response;

    // Parse body
    const body = (await request.json()) as {
      plan?: string;
      billingCycle?: string;
    };
    const plan = body.plan;
    const billingCycle = body.billingCycle as 'monthly' | 'annual' | undefined;

    if (!billingCycle || !['monthly', 'annual'].includes(billingCycle)) {
      return NextResponse.json(
        { error: 'Invalid billingCycle. Must be monthly or annual.' },
        { status: 400 }
      );
    }

    // Validate plan exists and is active in the database
    const activePlans = await getActivePlans();
    const activePlanKeys = new Set(activePlans.map((p) => p.key));
    const dbPlan = plan && activePlanKeys.has(plan) ? await getPlanByKey(plan) : null;

    if (!plan || !dbPlan) {
      return NextResponse.json(
        { error: 'Invalid plan. Please select a valid plan.' },
        { status: 400 }
      );
    }

    // Cannot subscribe to free plan via checkout
    if (dbPlan.billingType === 'free') {
      return NextResponse.json(
        { error: 'Cannot subscribe to free plan via checkout.' },
        { status: 400 }
      );
    }

    // Enterprise (custom pricing): contact support
    if (dbPlan.monthlyPrice === 0 && dbPlan.billingType === 'subscription') {
      return NextResponse.json(
        { error: 'Enterprise plan requires contacting support. Please reach out to sales@businesshub.ai' },
        { status: 400 }
      );
    }

    // Cannot subscribe to current plan
    if (session.workspace.plan === plan) {
      return NextResponse.json(
        { error: `You are already on the ${dbPlan.name} plan.` },
        { status: 400 }
      );
    }

    const returnUrl = `${APP_URL}/api/billing/checkout/success`;
    const cancelUrl = `${APP_URL}/api/billing/checkout/cancel`;

    const result = await paypalProvider.createSubscription({
      workspaceId: session.workspaceId,
      plan: plan as PlanKey,
      userId: session.user.id,
      billingCycle,
      returnUrl,
      cancelUrl,
    });

    await logAuditEvent({
      userId: session.user.id,
      workspaceId: session.workspaceId,
      action: 'billing:checkout_initiated',
      resource: 'payment',
      resourceId: result.paymentId,
      details: `Plan: ${plan}, Cycle: ${billingCycle}`,
      status: 'success',
    });

    return NextResponse.json({
      approvalUrl: result.approvalUrl,
      paymentId: result.paymentId,
    });
  } catch (error) {
    console.error('Billing checkout error:', error);
    // SECURITY: Do not leak internal error details
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

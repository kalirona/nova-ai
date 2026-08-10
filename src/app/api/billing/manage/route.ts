import { NextRequest, NextResponse } from 'next/server';
import { validateSession } from '@/lib/auth';
import { requirePermission, hasMinimumRole, logAuditEvent } from '@/lib/permissions';
import { paypalProvider } from '@/lib/payment';
import { db } from '@/lib/db';

export async function POST(request: NextRequest) {
  try {
    // Auth
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    // RBAC: billing:update requires owner
    const permCheck = requirePermission(session, 'billing:update');
    if (!permCheck.allowed) return permCheck.response;

    // Parse body
    const body = (await request.json()) as { action?: string };
    const { action } = body;

    if (!action) {
      return NextResponse.json({ error: 'action is required' }, { status: 400 });
    }

    switch (action) {
      case 'cancel':
        return await handleCancel(session);
      default:
        return NextResponse.json(
          { error: `Unknown action: ${action}. Supported: cancel` },
          { status: 400 }
        );
    }
  } catch (error) {
    console.error('Billing manage error:', error);
    // SECURITY: Do not leak internal error details
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

async function handleCancel(session: {
  user: { id: string; email: string };
  workspaceId: string;
  memberRole: string;
}) {
  // Only owner/admin can cancel
  if (!hasMinimumRole(session.memberRole as 'owner' | 'admin' | 'manager' | 'member' | 'guest', 'owner')) {
    return NextResponse.json(
      { error: 'Only workspace owners can cancel subscriptions' },
      { status: 403 }
    );
  }

  // Find active subscription
  const subscription = await db.subscription.findUnique({
    where: { workspaceId: session.workspaceId },
  });

  if (!subscription) {
    return NextResponse.json(
      { error: 'No active subscription found' },
      { status: 404 }
    );
  }

  if (subscription.status !== 'active') {
    return NextResponse.json(
      { error: `Subscription is already ${subscription.status}` },
      { status: 400 }
    );
  }

  // Cancel via provider
  if (subscription.providerSubId) {
    await paypalProvider.cancelSubscription(subscription.providerSubId);
  }

  // Update DB — subscription stays active until currentPeriodEnd
  await db.subscription.update({
    where: { id: subscription.id },
    data: {
      status: 'cancelled',
      cancelledAt: new Date(),
    },
  });

  await logAuditEvent({
    userId: session.user.id,
    workspaceId: session.workspaceId,
    action: 'billing:subscription_cancelled',
    resource: 'subscription',
    resourceId: subscription.id,
    details: `Cancelled ${subscription.planKey} subscription. Active until ${subscription.currentPeriodEnd?.toISOString() || 'end of period'}`,
    status: 'success',
  });

  return NextResponse.json({
    message: 'Subscription cancelled. Your plan remains active until the end of the current billing period.',
    currentPeriodEnd: subscription.currentPeriodEnd,
  });
}

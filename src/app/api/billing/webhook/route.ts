import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { paypalProvider } from '@/lib/payment';
import { PLAN_CREDITS } from '@/lib/payment';
import type { PlanKey } from '@/lib/payment';

export async function POST(request: NextRequest) {
  try {
    const body = await request.text();
    const headers: Record<string, string> = {};
    request.headers.forEach((value, key) => {
      headers[key] = value;
    });

    // Verify webhook signature
    const event = await paypalProvider.verifyWebhook(body, headers);

    console.log(`[PayPal Webhook] Received: ${event.type}`);

    switch (event.type) {
      case 'PAYMENT.SALE.COMPLETED':
        await handlePaymentCompleted(event);
        break;

      case 'BILLING.SUBSCRIPTION.ACTIVATED':
        await handleSubscriptionActivated(event);
        break;

      case 'BILLING.SUBSCRIPTION.CANCELLED':
        await handleSubscriptionCancelled(event);
        break;

      case 'BILLING.SUBSCRIPTION.EXPIRED':
        await handleSubscriptionExpired(event);
        break;

      default:
        console.log(`[PayPal Webhook] Unhandled event: ${event.type}`);
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error('Webhook processing error:', error);
    // Return 200 to prevent PayPal from retrying
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 200 });
  }
}

// ---------------------------------------------------------------------------
// Handlers
// ---------------------------------------------------------------------------

async function handlePaymentCompleted(event: {
  providerPaymentId?: string;
  providerSubscriptionId?: string;
  status?: string;
  amount?: number;
  currency?: string;
  raw: unknown;
}) {
  if (!event.providerPaymentId) return;

  // Find the payment by PayPal order ID
  const payment = await db.payment.findUnique({
    where: { providerPayId: event.providerPaymentId },
  });

  if (!payment) {
    // Try finding by ID directly (test mode may not set providerPayId)
    console.log(`[Webhook] Payment not found for providerPayId: ${event.providerPaymentId}`);
    return;
  }

  if (payment.status === 'completed') return; // already processed

  // Update payment status
  await db.payment.update({
    where: { id: payment.id },
    data: {
      status: 'completed',
      metadata: JSON.stringify(event.raw),
    },
  });

  // Check if this is a credit purchase (no subscription link)
  const isCreditPurchase = !payment.subscriptionId && payment.description?.includes('Credits');

  if (isCreditPurchase) {
    const creditMatch = payment.description?.match(/(\d+)/);
    const creditAmount = creditMatch ? parseInt(creditMatch[1], 10) : 0;
    if (creditAmount > 0) {
      await db.user.update({
        where: { id: payment.userId },
        data: { credits: { increment: creditAmount } },
      });
      await db.activity.create({
        data: {
          userId: payment.userId,
          type: 'credits_purchased',
          description: `Purchased ${creditAmount} credits`,
        },
      });
    }
  }
}

async function handleSubscriptionActivated(event: {
  providerSubscriptionId?: string;
  raw: unknown;
}) {
  if (!event.providerSubscriptionId) return;

  // Find subscription by provider ID
  const subscription = await db.subscription.findUnique({
    where: { providerSubId: event.providerSubscriptionId },
  });

  if (subscription) {
    // Update existing subscription
    await db.subscription.update({
      where: { id: subscription.id },
      data: {
        status: 'active',
        cancelledAt: null,
      },
    });
  } else {
    // Subscription might have been created via the success redirect already.
    // Look for a payment with this providerSubId and create subscription if needed.
    const rawEvent = event.raw as Record<string, unknown>;
    const resource = rawEvent['resource'] as Record<string, unknown> | undefined;
    const customId = (resource?.['custom_id'] as string) || undefined;

    if (customId) {
      // Find workspace by custom_id
      const workspace = await db.workspace.findUnique({ where: { id: customId } });
      if (workspace) {
        const existingSub = await db.subscription.findUnique({ where: { workspaceId: workspace.id } });
        if (existingSub) {
          await db.subscription.update({
            where: { id: existingSub.id },
            data: {
              status: 'active',
              providerSubId: event.providerSubscriptionId,
              cancelledAt: null,
            },
          });
        }
      }
    }
  }
}

async function handleSubscriptionCancelled(event: {
  providerSubscriptionId?: string;
}) {
  if (!event.providerSubscriptionId) return;

  const subscription = await db.subscription.findUnique({
    where: { providerSubId: event.providerSubscriptionId },
  });

  if (!subscription) return;

  await db.subscription.update({
    where: { id: subscription.id },
    data: {
      status: 'cancelled',
      cancelledAt: new Date(),
    },
  });

  // Note: workspace plan stays active until currentPeriodEnd
  // A scheduled job would handle the actual downgrade
}

async function handleSubscriptionExpired(event: {
  providerSubscriptionId?: string;
}) {
  if (!event.providerSubscriptionId) return;

  const subscription = await db.subscription.findUnique({
    where: { providerSubId: event.providerSubscriptionId },
  });

  if (!subscription) return;

  // Downgrade workspace to free
  await db.subscription.update({
    where: { id: subscription.id },
    data: { status: 'cancelled' },
  });

  await db.workspace.update({
    where: { id: subscription.workspaceId },
    data: { plan: 'free' },
  });

  // Reset credits to free tier
  const freeCredits = PLAN_CREDITS.free;
  // Find the workspace owner to update credits
  const members = await db.workspaceMember.findMany({
    where: { workspaceId: subscription.workspaceId, role: 'owner' },
  });
  for (const member of members) {
    await db.user.update({
      where: { id: member.userId },
      data: { credits: Math.max(freeCredits, 0) },
    });
  }
}
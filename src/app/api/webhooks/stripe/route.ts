import { NextRequest, NextResponse } from 'next/server';
import { verifyWebhook, logWebhookEvent, updateWebhookEventStatus, withRetry, getActiveProviders } from '@/lib/payment-provider-service';
import { db } from '@/lib/db';
import { logAuditEvent } from '@/lib/permissions';

export async function POST(request: NextRequest) {
  const startMs = Date.now();
  const clientIp = request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || undefined;

  try {
    const body = await request.text();
    const headers: Record<string, string> = {};
    request.headers.forEach((v, k) => { headers[k] = v; });

    // Verify webhook signature
    const verification = await verifyWebhook('stripe', body, headers);

    if (!verification.valid) {
      // Log the failed verification
      await logWebhookEvent({
        provider: 'stripe',
        providerEventId: verification.providerEventId,
        eventType: verification.eventType || 'unknown',
        status: 'failed',
        payload: body,
        signature: headers['stripe-signature'],
        processingNote: verification.error,
        ip: clientIp,
        processingMs: Date.now() - startMs,
      });

      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
    }

    // Get provider config for retry settings
    const activeProviders = await getActiveProviders();
    const stripeConfig = activeProviders.find((p) => p.provider === 'stripe');
    const retryConfig = {
      maxAttempts: stripeConfig?.retryMaxAttempts ?? 3,
      baseDelayMs: stripeConfig?.retryBaseDelayMs ?? 1000,
      maxDelayMs: stripeConfig?.retryMaxDelayMs ?? 30000,
    };

    // Log received event
    const eventId = await logWebhookEvent({
      provider: 'stripe',
      providerEventId: verification.providerEventId,
      eventType: verification.eventType,
      status: 'received',
      payload: body,
      signature: headers['stripe-signature'],
      ip: clientIp,
      providerConfigId: stripeConfig?.id,
    });

    // Process with retry
    try {
      await withRetry(
        async () => {
          const parsed = JSON.parse(body) as {
            type: string;
            id: string;
            data?: { object?: Record<string, unknown> };
            livemode?: boolean;
            metadata?: Record<string, string>;
          };

          await handleStripeEvent(parsed);
        },
        retryConfig,
        (attempt, err) => {
          console.error(`[Stripe Webhook] Retry ${attempt}: ${err.message}`);
        }
      );

      await updateWebhookEventStatus(eventId, 'processed', 'Successfully processed', Date.now() - startMs);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Processing failed';
      await updateWebhookEventStatus(eventId, 'failed', msg, Date.now() - startMs);
      console.error(`[Stripe Webhook] Failed after retries: ${msg}`);
    }

    // Always return 200 to prevent Stripe retries (we handle retries ourselves)
    return NextResponse.json({ received: true });
  } catch (error) {
    console.error('[Stripe Webhook] Fatal error:', error);
    return NextResponse.json({ error: 'Webhook processing error' }, { status: 200 });
  }
}

// ---- Stripe Event Handlers ----

async function handleStripeEvent(event: {
  type: string;
  id: string;
  data?: { object?: Record<string, unknown> };
  metadata?: Record<string, string>;
}) {
  const obj = event.data?.object;
  if (!obj) {
    console.log(`[Stripe Webhook] Event ${event.type} has no data object, skipping`);
    return;
  }

  switch (event.type) {
    case 'checkout.session.completed': {
      // One-time payment or subscription created
      const subId = obj.subscription as string | undefined;
      const metadata = obj.metadata as Record<string, string> | undefined;
      const workspaceId = metadata?.workspace_id;
      const planKey = metadata?.plan_key;

      if (subId && workspaceId && planKey) {
        await db.subscription.upsert({
          where: { workspaceId },
          create: {
            workspaceId,
            planKey,
            provider: 'stripe',
            providerSubId: subId,
            providerCustId: obj.customer as string | undefined,
            status: 'active',
          },
          update: {
            planKey,
            provider: 'stripe',
            providerSubId: subId,
            providerCustId: obj.customer as string | undefined,
            status: 'active',
          },
        });

        await db.workspace.update({
          where: { id: workspaceId },
          data: { plan: planKey },
        });
      }
      break;
    }

    case 'invoice.paid': {
      // Subscription renewal
      const subId = obj.subscription as string | undefined;
      if (subId) {
        const sub = await db.subscription.findUnique({ where: { providerSubId: subId } });
        if (sub) {
          await db.subscription.update({
            where: { id: sub.id },
            data: { status: 'active' },
          });
        }
      }
      break;
    }

    case 'invoice.payment_failed': {
      const subId = obj.subscription as string | undefined;
      if (subId) {
        const sub = await db.subscription.findUnique({ where: { providerSubId: subId } });
        if (sub) {
          await db.subscription.update({
            where: { id: sub.id },
            data: { status: 'past_due' },
          });
        }
      }
      break;
    }

    case 'customer.subscription.deleted': {
      const subId = obj.id as string;
      const sub = await db.subscription.findUnique({ where: { providerSubId: subId } });
      if (sub) {
        await db.subscription.update({
          where: { id: sub.id },
          data: { status: 'cancelled', cancelledAt: new Date() },
        });
      }
      break;
    }

    default:
      console.log(`[Stripe Webhook] Unhandled event: ${event.type}`);
  }
}

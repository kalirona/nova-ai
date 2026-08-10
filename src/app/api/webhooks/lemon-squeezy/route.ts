import { NextRequest, NextResponse } from 'next/server';
import { verifyWebhook, logWebhookEvent, updateWebhookEventStatus, withRetry, getActiveProviders } from '@/lib/payment-provider-service';
import { db } from '@/lib/db';

export async function POST(request: NextRequest) {
  const startMs = Date.now();
  const clientIp = request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || undefined;

  try {
    const body = await request.text();
    const headers: Record<string, string> = {};
    request.headers.forEach((v, k) => { headers[k] = v; });

    const verification = await verifyWebhook('lemon_squeezy', body, headers);

    if (!verification.valid) {
      await logWebhookEvent({
        provider: 'lemon_squeezy',
        providerEventId: verification.providerEventId,
        eventType: verification.eventType || 'unknown',
        status: 'failed',
        payload: body,
        signature: headers['x-signature'],
        processingNote: verification.error,
        ip: clientIp,
        processingMs: Date.now() - startMs,
      });
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
    }

    const activeProviders = await getActiveProviders();
    const lsConfig = activeProviders.find((p) => p.provider === 'lemon_squeezy');
    const retryConfig = {
      maxAttempts: lsConfig?.retryMaxAttempts ?? 3,
      baseDelayMs: lsConfig?.retryBaseDelayMs ?? 1000,
      maxDelayMs: lsConfig?.retryMaxDelayMs ?? 30000,
    };

    const eventId = await logWebhookEvent({
      provider: 'lemon_squeezy',
      providerEventId: verification.providerEventId,
      eventType: verification.eventType,
      status: 'received',
      payload: body,
      signature: headers['x-signature'],
      ip: clientIp,
      providerConfigId: lsConfig?.id,
    });

    try {
      await withRetry(
        async () => {
          const parsed = JSON.parse(body) as {
            meta?: { event_name?: string; custom_data?: Record<string, string> };
            data?: Record<string, unknown>;
          };
          await handleLemonSqueezyEvent(parsed);
        },
        retryConfig,
        (attempt, err) => console.error(`[Lemon Squeezy Webhook] Retry ${attempt}: ${err.message}`),
      );

      await updateWebhookEventStatus(eventId, 'processed', 'Successfully processed', Date.now() - startMs);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Processing failed';
      await updateWebhookEventStatus(eventId, 'failed', msg, Date.now() - startMs);
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error('[Lemon Squeezy Webhook] Fatal error:', error);
    return NextResponse.json({ error: 'Webhook processing error' }, { status: 200 });
  }
}

async function handleLemonSqueezyEvent(event: {
  meta?: { event_name?: string; custom_data?: Record<string, string> };
  data?: Record<string, unknown>;
}) {
  const eventName = event.meta?.event_name;
  const data = event.data;
  if (!data) return;

  const customData = event.meta?.custom_data || {};
  const workspaceId = customData.workspace_id;
  const planKey = customData.plan_key;

  switch (eventName) {
    case 'subscription_created':
    case 'subscription_resumed': {
      if (workspaceId && planKey) {
        await db.subscription.upsert({
          where: { workspaceId },
          create: {
            workspaceId,
            planKey,
            provider: 'lemon_squeezy',
            providerSubId: (data.id as string) || undefined,
            status: 'active',
          },
          update: {
            planKey,
            provider: 'lemon_squeezy',
            providerSubId: (data.id as string) || undefined,
            status: 'active',
          },
        });
        await db.workspace.update({ where: { id: workspaceId }, data: { plan: planKey } });
      }
      break;
    }

    case 'subscription_cancelled': {
      const subId = data.id as string;
      const sub = await db.subscription.findFirst({ where: { providerSubId: subId, provider: 'lemon_squeezy' } });
      if (sub) {
        await db.subscription.update({ where: { id: sub.id }, data: { status: 'cancelled', cancelledAt: new Date() } });
      }
      break;
    }

    case 'subscription_expired': {
      const subId = data.id as string;
      const sub = await db.subscription.findFirst({ where: { providerSubId: subId, provider: 'lemon_squeezy' } });
      if (sub) {
        await db.subscription.update({ where: { id: sub.id }, data: { status: 'cancelled' } });
        await db.workspace.update({ where: { id: sub.workspaceId }, data: { plan: 'free' } });
      }
      break;
    }

    case 'order_created': {
      // One-time credit pack purchase
      if (workspaceId && data.total !== undefined) {
        await db.payment.create({
          data: {
            workspaceId,
            userId: customData.user_id || '',
            amount: data.total as number,
            currency: 'USD',
            status: 'completed',
            provider: 'lemon_squeezy',
            providerPayId: (data.id as string) || '',
            description: `Lemon Squeezy Order: ${(data as Record<string, unknown>)?.first_order_item ? String(((data as Record<string, Record<string, unknown>>).first_order_item?.product_name) || 'credits') : 'credits'}`,
          },
        });
      }
      break;
    }

    default:
      console.log(`[Lemon Squeezy Webhook] Unhandled event: ${eventName}`);
  }
}

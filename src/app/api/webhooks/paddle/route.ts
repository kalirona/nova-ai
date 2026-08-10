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

    const verification = await verifyWebhook('paddle', body, headers);

    if (!verification.valid) {
      await logWebhookEvent({
        provider: 'paddle',
        providerEventId: verification.providerEventId,
        eventType: verification.eventType || 'unknown',
        status: 'failed',
        payload: body,
        signature: headers['paddle-signature'],
        processingNote: verification.error,
        ip: clientIp,
        processingMs: Date.now() - startMs,
      });
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
    }

    const activeProviders = await getActiveProviders();
    const paddleConfig = activeProviders.find((p) => p.provider === 'paddle');
    const retryConfig = {
      maxAttempts: paddleConfig?.retryMaxAttempts ?? 3,
      baseDelayMs: paddleConfig?.retryBaseDelayMs ?? 1000,
      maxDelayMs: paddleConfig?.retryMaxDelayMs ?? 30000,
    };

    const eventId = await logWebhookEvent({
      provider: 'paddle',
      providerEventId: verification.providerEventId,
      eventType: verification.eventType,
      status: 'received',
      payload: body,
      signature: headers['paddle-signature'],
      ip: clientIp,
      providerConfigId: paddleConfig?.id,
    });

    try {
      await withRetry(
        async () => {
          const parsed = JSON.parse(body) as {
            event_id: string;
            event_type: string;
            data?: Record<string, unknown>;
          };
          await handlePaddleEvent(parsed);
        },
        retryConfig,
        (attempt, err) => console.error(`[Paddle Webhook] Retry ${attempt}: ${err.message}`),
      );

      await updateWebhookEventStatus(eventId, 'processed', 'Successfully processed', Date.now() - startMs);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Processing failed';
      await updateWebhookEventStatus(eventId, 'failed', msg, Date.now() - startMs);
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error('[Paddle Webhook] Fatal error:', error);
    return NextResponse.json({ error: 'Webhook processing error' }, { status: 200 });
  }
}

async function handlePaddleEvent(event: {
  event_id: string;
  event_type: string;
  data?: Record<string, unknown>;
}) {
  const data = event.data;
  if (!data) return;

  switch (event.event_type) {
    case 'subscription.created':
    case 'subscription.resumed': {
      const subId = data.id as string;
      const customData = data.custom_data as Record<string, string> | undefined;
      const workspaceId = customData?.workspace_id;
      const planKey = customData?.plan_key;

      if (workspaceId && planKey) {
        await db.subscription.upsert({
          where: { workspaceId },
          create: {
            workspaceId,
            planKey,
            provider: 'paddle',
            providerSubId: subId,
            status: 'active',
          },
          update: {
            planKey,
            provider: 'paddle',
            providerSubId: subId,
            status: 'active',
          },
        });
        await db.workspace.update({ where: { id: workspaceId }, data: { plan: planKey } });
      }
      break;
    }

    case 'subscription.canceled': {
      const subId = data.id as string;
      const sub = await db.subscription.findFirst({ where: { providerSubId: subId, provider: 'paddle' } });
      if (sub) {
        await db.subscription.update({ where: { id: sub.id }, data: { status: 'cancelled', cancelledAt: new Date() } });
      }
      break;
    }

    case 'subscription.past_due': {
      const subId = data.id as string;
      const sub = await db.subscription.findFirst({ where: { providerSubId: subId, provider: 'paddle' } });
      if (sub) {
        await db.subscription.update({ where: { id: sub.id }, data: { status: 'past_due' } });
      }
      break;
    }

    case 'payment.completed': {
      // Record one-time payments
      const customData = data.custom_data as Record<string, string> | undefined;
      if (customData?.workspace_id) {
        await db.payment.create({
          data: {
            workspaceId: customData.workspace_id,
            userId: customData.user_id || '',
            amount: (data.amount as string) ? parseFloat(data.amount as string) : 0,
            currency: (data.currency_code as string) || 'USD',
            status: 'completed',
            provider: 'paddle',
            providerPayId: data.id as string,
            description: `Paddle payment: ${(data as Record<string, Record<string, unknown>>)?.details?.line_items?.[0]?.description || 'payment'}`,
          },
        });
      }
      break;
    }

    default:
      console.log(`[Paddle Webhook] Unhandled event: ${event.event_type}`);
  }
}

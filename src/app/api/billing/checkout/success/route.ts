import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { PLAN_CREDITS } from '@/lib/payment';
import type { PlanKey } from '@/lib/payment';

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const mode = searchParams.get('mode');
    const paymentId = searchParams.get('paymentId');
    const plan = searchParams.get('plan');
    const credits = searchParams.get('credits');
    const type = searchParams.get('type');
    const billingCycle = searchParams.get('billingCycle') || 'monthly';

    if (!paymentId) {
      return NextResponse.redirect(`${APP_URL}/?billing=error&reason=missing_payment_id`);
    }

    // Find the payment record
    const payment = await db.payment.findUnique({
      where: { id: paymentId },
    });

    if (!payment) {
      return NextResponse.redirect(`${APP_URL}/?billing=error&reason=payment_not_found`);
    }

    if (payment.status === 'completed') {
      // Already processed — idempotent redirect
      const redirectPlan = plan || payment.description || '';
      return NextResponse.redirect(`${APP_URL}/?billing=success&plan=${redirectPlan}`);
    }

    if (mode === 'test') {
      // -------------------------------------------------------------------
      // Test mode: directly activate
      // -------------------------------------------------------------------
      return await handleTestSuccess(payment, plan, credits, type, billingCycle);
    }

    // -------------------------------------------------------------------
    // Real PayPal mode: capture the order
    // -------------------------------------------------------------------
    const token = searchParams.get('token');
    if (!token) {
      return NextResponse.redirect(`${APP_URL}/?billing=error&reason=missing_token`);
    }

    const paypalToken = await getPayPalAccessToken();
    const captureRes = await fetch(
      `${getPayPalBaseUrl()}/v2/checkout/orders/${token}/capture`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${paypalToken}`,
          'Content-Type': 'application/json',
        },
      }
    );

    if (!captureRes.ok) {
      return NextResponse.redirect(`${APP_URL}/?billing=error&reason=capture_failed`);
    }

    const captureData = (await captureRes.json()) as {
      id: string;
      status: string;
      purchase_units: Array<{
        reference_id: string;
        payments: {
          captures: Array<{
            id: string;
            status: string;
            amount: { currency_code: string; value: string };
          }>;
        };
      }>;
    };

    if (captureData.status !== 'COMPLETED') {
      return NextResponse.redirect(`${APP_URL}/?billing=error&reason=not_completed`);
    }

    // Update payment record
    await db.payment.update({
      where: { id: paymentId },
      data: {
        status: 'completed',
        providerPayId: captureData.id,
        metadata: JSON.stringify(captureData),
      },
    });

    // Handle subscription or credit purchase based on payment description
    const desc = payment.description || '';
    const isCredits = desc.includes('Credits Pack');

    if (isCredits) {
      const creditMatch = desc.match(/(\d+)/);
      const creditAmount = creditMatch ? parseInt(creditMatch[1], 10) : 0;
      if (creditAmount > 0) {
        await db.user.update({
          where: { id: payment.userId },
          data: { credits: { increment: creditAmount } },
        });
      }
      await db.activity.create({
        data: {
          userId: payment.userId,
          type: 'credits_purchased',
          description: `Purchased ${creditAmount} credits`,
        },
      });
      return NextResponse.redirect(`${APP_URL}/?billing=success&type=credits`);
    }

    // Subscription activation
    const planKey = (plan || 'pro') as PlanKey;
    await activateSubscription(payment.workspaceId, payment.userId, planKey, billingCycle as 'monthly' | 'annual');

    return NextResponse.redirect(`${APP_URL}/?billing=success&plan=${planKey}`);
  } catch (error) {
    console.error('Checkout success error:', error);
    return NextResponse.redirect(`${APP_URL}/?billing=error&reason=server_error`);
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function handleTestSuccess(
  payment: { id: string; workspaceId: string; userId: string; description: string | null },
  plan: string | null,
  credits: string | null,
  type: string | null,
  billingCycle: string
) {
  // Mark payment as completed
  await db.payment.update({
    where: { id: payment.id },
    data: { status: 'completed' },
  });

  if (type === 'credits' && credits) {
    // Credit pack purchase
    const creditAmount = parseInt(credits, 10);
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
    return NextResponse.redirect(`${APP_URL}/?billing=success&type=credits`);
  }

  // Subscription activation
  const planKey = (plan || 'pro') as PlanKey;
  await activateSubscription(payment.workspaceId, payment.userId, planKey, billingCycle as 'monthly' | 'annual');

  return NextResponse.redirect(`${APP_URL}/?billing=success&plan=${planKey}`);
}

async function activateSubscription(
  workspaceId: string,
  userId: string,
  plan: PlanKey,
  billingCycle: 'monthly' | 'annual'
) {
  const periodMonths = billingCycle === 'annual' ? 12 : 1;
  const currentPeriodEnd = new Date();
  currentPeriodEnd.setMonth(currentPeriodEnd.getMonth() + periodMonths);

  // Upsert subscription
  const planRecord = await db.plan.findUnique({ where: { key: plan } });
  await db.subscription.upsert({
    where: { workspaceId },
    create: {
      workspaceId,
      planKey: plan,
      planId: planRecord?.id,
      status: 'active',
      provider: 'paypal',
      currentPeriodEnd,
    },
    update: {
      planKey: plan,
      planId: planRecord?.id,
      status: 'active',
      currentPeriodEnd,
      cancelledAt: null,
    },
  });

  // Update workspace plan
  await db.workspace.update({
    where: { id: workspaceId },
    data: { plan },
  });

  // Add credits
  const planCredits = PLAN_CREDITS[plan];
  if (planCredits > 0) {
    await db.user.update({
      where: { id: userId },
      data: { credits: { increment: planCredits } },
    });
  }

  // Log activity
  await db.activity.create({
    data: {
      userId,
      type: 'plan_upgraded',
      description: `Upgraded to ${plan} plan (${billingCycle})`,
      metadata: JSON.stringify({ plan, billingCycle }),
    },
  });
}

// ---------------------------------------------------------------------------
// Real PayPal helpers (only used outside test mode)
// ---------------------------------------------------------------------------

function isTestMode(): boolean {
  return !process.env.PAYPAL_CLIENT_ID;
}

function getPayPalBaseUrl(): string {
  return process.env.PAYPAL_MODE === 'live'
    ? 'https://api-m.paypal.com'
    : 'https://api-m.sandbox.paypal.com';
}

let cachedAccessToken: { token: string; expiresAt: number } | null = null;

async function getPayPalAccessToken(): Promise<string> {
  if (isTestMode()) return 'test';

  if (cachedAccessToken && Date.now() < cachedAccessToken.expiresAt) {
    return cachedAccessToken.token;
  }

  const auth = Buffer.from(
    `${process.env.PAYPAL_CLIENT_ID}:${process.env.PAYPAL_CLIENT_SECRET}`
  ).toString('base64');

  const res = await fetch(`${getPayPalBaseUrl()}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });

  if (!res.ok) throw new Error(`PayPal auth failed: ${res.status}`);

  const data = (await res.json()) as { access_token: string; expires_in: number };
  cachedAccessToken = {
    token: data.access_token,
    expiresAt: Date.now() + (data.expires_in - 60) * 1000,
  };

  return data.access_token;
}

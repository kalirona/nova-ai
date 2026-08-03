import { db } from '@/lib/db';
import type {
  PaymentProvider,
  CheckoutResult,
  CreditPackResult,
  WebhookEvent,
  PlanKey,
  SubscriptionStatus,
} from './types';
import { PLAN_PRICES } from './types';

// ---------------------------------------------------------------------------
// Environment detection
// ---------------------------------------------------------------------------

const isTestMode = !process.env.PAYPAL_CLIENT_ID;

const PAYPAL_BASE_URL = isTestMode
  ? ''
  : process.env.PAYPAL_MODE === 'live'
    ? 'https://api-m.paypal.com'
    : 'https://api-m.sandbox.paypal.com';

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

// ---------------------------------------------------------------------------
// Access token cache (real mode only)
// ---------------------------------------------------------------------------

let cachedToken: { token: string; expiresAt: number } | null = null;

async function getPayPalAccessToken(): Promise<string> {
  if (isTestMode) return 'test_token';

  if (cachedToken && Date.now() < cachedToken.expiresAt) {
    return cachedToken.token;
  }

  const auth = Buffer.from(
    `${process.env.PAYPAL_CLIENT_ID}:${process.env.PAYPAL_CLIENT_SECRET}`
  ).toString('base64');

  const res = await fetch(`${PAYPAL_BASE_URL}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`PayPal auth failed: ${res.status} ${text}`);
  }

  const data = (await res.json()) as { access_token: string; expires_in: number };
  cachedToken = {
    token: data.access_token,
    expiresAt: Date.now() + (data.expires_in - 60) * 1000,
  };

  return data.access_token;
}

// ---------------------------------------------------------------------------
// PayPal Plan IDs mapping (real mode would use actual PayPal plan IDs)
// ---------------------------------------------------------------------------

const PAYPAL_PLAN_IDS: Record<string, Record<string, string>> = {
  monthly: {
    pro: process.env.PAYPAL_PRO_MONTHLY_PLAN_ID || 'P-PRO-MONTHLY',
    business: process.env.PAYPAL_BUSINESS_MONTHLY_PLAN_ID || 'P-BIZ-MONTHLY',
    enterprise: process.env.PAYPAL_ENTERPRISE_MONTHLY_PLAN_ID || 'P-ENT-MONTHLY',
  },
  annual: {
    pro: process.env.PAYPAL_PRO_ANNUAL_PLAN_ID || 'P-PRO-ANNUAL',
    business: process.env.PAYPAL_BUSINESS_ANNUAL_PLAN_ID || 'P-BIZ-ANNUAL',
    enterprise: process.env.PAYPAL_ENTERPRISE_ANNUAL_PLAN_ID || 'P-ENT-ANNUAL',
  },
};

// ---------------------------------------------------------------------------
// PayPalProvider
// ---------------------------------------------------------------------------

export class PayPalProvider implements PaymentProvider {
  name = 'paypal';

  // -----------------------------------------------------------------------
  // createSubscription
  // -----------------------------------------------------------------------

  async createSubscription(params: {
    workspaceId: string;
    plan: PlanKey;
    userId: string;
    billingCycle: 'monthly' | 'annual';
    returnUrl: string;
    cancelUrl: string;
  }): Promise<CheckoutResult> {
    const { workspaceId, plan, userId, billingCycle, returnUrl, cancelUrl } = params;

    const price = PLAN_PRICES[plan];
    if (billingCycle === 'annual') {
      // Already stored as monthly price; annual is 10 months
    }

    if (isTestMode) {
      return this.testCreateSubscription(params);
    }

    // Real PayPal: create subscription via /v1/billing/subscriptions
    const accessToken = await getPayPalAccessToken();
    const planId = PAYPAL_PLAN_IDS[billingCycle]?.[plan];

    if (!planId) {
      throw new Error(`No PayPal plan configured for ${plan}/${billingCycle}`);
    }

    const res = await fetch(`${PAYPAL_BASE_URL}/v1/billing/subscriptions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        'PayPal-Request-Id': `sub_${workspaceId}_${Date.now()}`,
      },
      body: JSON.stringify({
        plan_id: planId,
        custom_id: workspaceId,
        subscriber: {
          name: { given_name: 'BusinessHub', surname: 'User' },
          email_address: '', // populated from user record if available
        },
        application_context: {
          brand_name: 'BusinessHub AI',
          locale: 'en-US',
          shipping_preference: 'NO_SHIPPING',
          user_action: 'SUBSCRIBE_NOW',
          return_url: returnUrl,
          cancel_url: cancelUrl,
        },
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`PayPal subscription creation failed: ${res.status} ${text}`);
    }

    const data = (await res.json()) as {
      id: string;
      links: Array<{ rel: string; href: string }>;
    };

    const approveLink = data.links.find((l) => l.rel === 'approve');
    if (!approveLink) {
      throw new Error('PayPal subscription response missing approve link');
    }

    // Create a pending Payment record
    const payment = await db.payment.create({
      data: {
        workspaceId,
        userId,
        amount: billingCycle === 'annual' ? price * 10 : price,
        currency: 'USD',
        status: 'pending',
        provider: 'paypal',
        providerPayId: data.id,
        description: `${plan} plan subscription (${billingCycle})`,
      },
    });

    return {
      approvalUrl: approveLink.href,
      paymentId: payment.id,
      sessionId: data.id,
    };
  }

  // -----------------------------------------------------------------------
  // createCreditPurchase
  // -----------------------------------------------------------------------

  async createCreditPurchase(params: {
    workspaceId: string;
    userId: string;
    credits: number;
    amount: number;
    returnUrl: string;
    cancelUrl: string;
  }): Promise<CreditPackResult> {
    if (isTestMode) {
      return this.testCreateCreditPurchase(params);
    }

    // Real PayPal: create order via /v2/checkout/orders
    const accessToken = await getPayPalAccessToken();
    const { workspaceId, userId, credits, amount, returnUrl, cancelUrl } = params;

    const res = await fetch(`${PAYPAL_BASE_URL}/v2/checkout/orders`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        'PayPal-Request-Id': `credit_${workspaceId}_${Date.now()}`,
      },
      body: JSON.stringify({
        intent: 'CAPTURE',
        purchase_units: [
          {
            reference_id: `${workspaceId}:credits:${credits}`,
            amount: {
              currency_code: 'USD',
              value: amount.toFixed(2),
            },
            description: `${credits} AI Credits Pack`,
          },
        ],
        application_context: {
          brand_name: 'BusinessHub AI',
          locale: 'en-US',
          shipping_preference: 'NO_SHIPPING',
          user_action: 'PAY_NOW',
          return_url: returnUrl,
          cancel_url: cancelUrl,
        },
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`PayPal order creation failed: ${res.status} ${text}`);
    }

    const data = (await res.json()) as {
      id: string;
      links: Array<{ rel: string; href: string }>;
    };

    const approveLink = data.links.find((l) => l.rel === 'approve');
    if (!approveLink) {
      throw new Error('PayPal order response missing approve link');
    }

    const payment = await db.payment.create({
      data: {
        workspaceId,
        userId,
        amount,
        currency: 'USD',
        status: 'pending',
        provider: 'paypal',
        providerPayId: data.id,
        description: `${credits} Credits Pack`,
      },
    });

    return {
      approvalUrl: approveLink.href,
      paymentId: payment.id,
      sessionId: data.id,
    };
  }

  // -----------------------------------------------------------------------
  // verifyWebhook
  // -----------------------------------------------------------------------

  async verifyWebhook(body: string, headers: Record<string, string>): Promise<WebhookEvent> {
    if (isTestMode) {
      const parsed = JSON.parse(body) as Record<string, unknown>;
      return {
        type: (parsed.event_type as string) || 'UNKNOWN',
        providerPaymentId: (parsed.resource?.id as string) || undefined,
        providerSubscriptionId: (parsed.resource?.subscription_id as string) || undefined,
        status: (parsed.resource?.state as string) || undefined,
        amount: (parsed.resource?.amount?.value as number)
          ? Number(parsed.resource.amount.value)
          : undefined,
        currency: (parsed.resource?.amount?.currency_code as string) || undefined,
        raw: parsed,
      };
    }

    // Real PayPal: verify webhook signature
    const accessToken = await getPayPalAccessToken();
    const webhookId = process.env.PAYPAL_WEBHOOK_ID;
    if (!webhookId) {
      throw new Error('PAYPAL_WEBHOOK_ID not configured');
    }

    const verifyRes = await fetch(
      `${PAYPAL_BASE_URL}/v1/notifications/verify-webhook-signature`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          auth_algo: headers['paypal-auth-algo'],
          cert_url: headers['paypal-cert-url'],
          transmission_id: headers['paypal-transmission-id'],
          transmission_sig: headers['paypal-transmission-sig'],
          transmission_time: headers['paypal-transmission-time'],
          webhook_id: webhookId,
          webhook_event: JSON.parse(body),
        }),
      }
    );

    if (!verifyRes.ok) {
      throw new Error(`Webhook verification failed: ${verifyRes.status}`);
    }

    const verifyData = (await verifyRes.json()) as { verification_status: string };
    if (verifyData.verification_status !== 'SUCCESS') {
      throw new Error('Webhook signature verification failed');
    }

    const event = JSON.parse(body) as Record<string, unknown>;
    return {
      type: (event.event_type as string) || 'UNKNOWN',
      providerPaymentId: (event.resource?.id as string) || undefined,
      providerSubscriptionId: (event.resource?.subscription_id as string) || undefined,
      status: (event.resource?.state as string) || undefined,
      amount:
        event.resource?.amount && typeof event.resource.amount === 'object'
          ? Number((event.resource.amount as Record<string, unknown>).value)
          : undefined,
      currency:
        event.resource?.amount && typeof event.resource.amount === 'object'
          ? ((event.resource.amount as Record<string, unknown>).currency_code as string)
          : undefined,
      raw: event,
    };
  }

  // -----------------------------------------------------------------------
  // cancelSubscription
  // -----------------------------------------------------------------------

  async cancelSubscription(providerSubId: string): Promise<void> {
    if (isTestMode) {
      // In test mode, just update the DB subscription status
      return;
    }

    const accessToken = await getPayPalAccessToken();

    const res = await fetch(
      `${PAYPAL_BASE_URL}/v1/billing/subscriptions/${providerSubId}/cancel`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          reason: 'Customer cancelled subscription',
        }),
      }
    );

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`PayPal cancel failed: ${res.status} ${text}`);
    }
  }

  // -----------------------------------------------------------------------
  // getSubscriptionStatus
  // -----------------------------------------------------------------------

  async getSubscriptionStatus(providerSubId: string): Promise<SubscriptionStatus> {
    if (isTestMode) {
      const sub = await db.subscription.findFirst({
        where: { providerSubId },
      });
      return (sub?.status as SubscriptionStatus) || 'active';
    }

    const accessToken = await getPayPalAccessToken();

    const res = await fetch(
      `${PAYPAL_BASE_URL}/v1/billing/subscriptions/${providerSubId}`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      }
    );

    if (!res.ok) {
      throw new Error(`PayPal get subscription failed: ${res.status}`);
    }

    const data = (await res.json()) as { status: string };

    // Map PayPal statuses to our SubscriptionStatus
    switch (data.status) {
      case 'ACTIVE':
        return 'active';
      case 'CANCELLED':
        return 'cancelled';
      case 'SUSPENDED':
        return 'past_due';
      default:
        return 'active';
    }
  }

  // -----------------------------------------------------------------------
  // Test mode helpers
  // -----------------------------------------------------------------------

  private async testCreateSubscription(params: {
    workspaceId: string;
    plan: PlanKey;
    userId: string;
    billingCycle: 'monthly' | 'annual';
    returnUrl: string;
    cancelUrl: string;
  }): Promise<CheckoutResult> {
    const { workspaceId, plan, userId, billingCycle } = params;

    const price = PLAN_PRICES[plan];
    const finalAmount = billingCycle === 'annual' ? price * 10 : price;

    const payment = await db.payment.create({
      data: {
        workspaceId,
        userId,
        amount: finalAmount,
        currency: 'USD',
        status: 'pending',
        provider: 'paypal',
        description: `${plan} plan subscription (${billingCycle})`,
      },
    });

    const approvalUrl = `${APP_URL}/api/billing/checkout/success?mode=test&plan=${plan}&paymentId=${payment.id}&billingCycle=${billingCycle}`;

    return {
      approvalUrl,
      paymentId: payment.id,
    };
  }

  private async testCreateCreditPurchase(params: {
    workspaceId: string;
    userId: string;
    credits: number;
    amount: number;
    returnUrl: string;
    cancelUrl: string;
  }): Promise<CreditPackResult> {
    const { workspaceId, userId, credits, amount } = params;

    const payment = await db.payment.create({
      data: {
        workspaceId,
        userId,
        amount,
        currency: 'USD',
        status: 'pending',
        provider: 'paypal',
        description: `${credits} Credits Pack`,
      },
    });

    const approvalUrl = `${APP_URL}/api/billing/checkout/success?mode=test&credits=${credits}&paymentId=${payment.id}&type=credits`;

    return {
      approvalUrl,
      paymentId: payment.id,
    };
  }
}

// Singleton instance
export const paypalProvider = new PayPalProvider();

export type PlanKey = 'free' | 'pro' | 'business' | 'enterprise';
export type SubscriptionStatus = 'active' | 'cancelled' | 'past_due' | 'trialing';
export type PaymentStatus = 'pending' | 'completed' | 'failed' | 'refunded';

export interface CheckoutResult {
  approvalUrl: string;
  paymentId: string;
  sessionId?: string;
}

export interface CreditPackResult {
  approvalUrl: string;
  paymentId: string;
  sessionId?: string;
}

export interface WebhookEvent {
  type: string;
  providerPaymentId?: string;
  providerSubscriptionId?: string;
  status?: string;
  amount?: number;
  currency?: string;
  raw: unknown;
}

export interface PaymentProvider {
  name: string;
  createSubscription(params: {
    workspaceId: string;
    plan: PlanKey;
    userId: string;
    billingCycle: 'monthly' | 'annual';
    returnUrl: string;
    cancelUrl: string;
  }): Promise<CheckoutResult>;
  createCreditPurchase(params: {
    workspaceId: string;
    userId: string;
    credits: number;
    amount: number;
    returnUrl: string;
    cancelUrl: string;
  }): Promise<CreditPackResult>;
  verifyWebhook(body: string, headers: Record<string, string>): Promise<WebhookEvent>;
  cancelSubscription(providerSubId: string): Promise<void>;
  getSubscriptionStatus(providerSubId: string): Promise<SubscriptionStatus>;
}

export const PLAN_PRICES: Record<PlanKey, number> = {
  free: 0,
  pro: 49,
  business: 149,
  enterprise: 0, // custom
};

export const PLAN_CREDITS: Record<PlanKey, number> = {
  free: 100,
  pro: 5000,
  business: 25000,
  enterprise: -1, // unlimited
};

export const CREDIT_PACKS = [
  { id: 'pack-500', credits: 500, price: 9.99, label: '500 Credits', popular: false },
  { id: 'pack-2000', credits: 2000, price: 29.99, label: '2,000 Credits', popular: true },
  { id: 'pack-5000', credits: 5000, price: 59.99, label: '5,000 Credits', popular: false },
  { id: 'pack-10000', credits: 10000, price: 99.99, label: '10,000 Credits', popular: false },
] as const;

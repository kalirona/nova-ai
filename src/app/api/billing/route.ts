import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { validateSession } from '@/lib/auth';
import { requirePermission } from '@/lib/permissions';
import { PLAN_PRICES, PLAN_CREDITS, CREDIT_PACKS } from '@/lib/payment';

export async function GET(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    // RBAC: billing:read requires admin role
    const permCheck = requirePermission(session, 'billing:read');
    if (!permCheck.allowed) return permCheck.response;

    const member = await db.workspaceMember.findFirst({
      where: { userId: session.user.id },
      include: { workspace: true },
    });

    const plan = member?.workspace?.plan || 'free';

    // Fetch subscription info
    const subscription = await db.subscription.findUnique({
      where: { workspaceId: session.workspaceId },
    });

    // Fetch recent payments (last 20)
    const recentPayments = await db.payment.findMany({
      where: { workspaceId: session.workspaceId },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    // Derive invoices from completed payments
    const invoices = recentPayments
      .filter((p) => p.status === 'completed')
      .map((p, idx) => ({
        id: `INV-${String(recentPayments.length - idx).padStart(4, '0')}`,
        amount: p.amount,
        currency: p.currency,
        status: p.status,
        description: p.description,
        date: p.createdAt.toISOString(),
        paymentId: p.id,
      }));

    // PayPal billing agreement status
    let billingAgreementStatus: string | null = null;
    if (subscription?.providerSubId) {
      billingAgreementStatus = subscription.status;
    }

    return NextResponse.json({
      plan,
      credits: session.user.credits,
      planDetails: {
        free: {
          name: 'Free',
          price: 0,
          credits: 100,
          features: [
            '100 AI credits/month',
            '5 projects',
            'Basic AI models',
            'Community support',
          ],
        },
        pro: {
          name: 'Pro',
          price: PLAN_PRICES.pro,
          credits: PLAN_CREDITS.pro,
          features: [
            `${PLAN_CREDITS.pro.toLocaleString()} AI credits/month`,
            '50 projects',
            'All AI models',
            'Priority support',
            'API access',
          ],
        },
        business: {
          name: 'Business',
          price: PLAN_PRICES.business,
          credits: PLAN_CREDITS.business,
          features: [
            `${PLAN_CREDITS.business.toLocaleString()} AI credits/month`,
            'Unlimited projects',
            'All AI models',
            'Dedicated support',
            'API access',
            'Custom integrations',
            'Team collaboration',
          ],
        },
        enterprise: {
          name: 'Enterprise',
          price: 0,
          credits: -1,
          features: [
            'Unlimited credits',
            'Unlimited projects',
            'All AI models',
            '24/7 dedicated support',
            'Full API access',
            'Custom integrations',
            'SSO/SAML',
            'SLA guarantee',
          ],
        },
      },
      subscription: subscription
        ? {
            id: subscription.id,
            plan: subscription.plan,
            status: subscription.status,
            provider: subscription.provider,
            currentPeriodEnd: subscription.currentPeriodEnd?.toISOString() || null,
            cancelledAt: subscription.cancelledAt?.toISOString() || null,
          }
        : null,
      billingAgreementStatus,
      recentPayments: recentPayments.map((p) => ({
        id: p.id,
        amount: p.amount,
        currency: p.currency,
        status: p.status,
        description: p.description,
        createdAt: p.createdAt.toISOString(),
      })),
      invoices,
      creditPacks: CREDIT_PACKS,
      usage: {
        chats: await db.chat.count({ where: { userId: session.user.id } }),
        documents: await db.document.count({ where: { userId: session.user.id } }),
        images: await db.generatedImage.count({ where: { userId: session.user.id } }),
        agents: await db.agent.count({ where: { userId: session.user.id } }),
      },
    });
  } catch (error) {
    console.error('Billing GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

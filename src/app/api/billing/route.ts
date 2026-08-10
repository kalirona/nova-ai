import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { validateSession } from '@/lib/auth';
import { requirePermission } from '@/lib/permissions';
import { CREDIT_PACKS } from '@/lib/payment';
import { getActivePlans } from '@/lib/plan-service';

export async function GET(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    // RBAC: billing:read requires admin role
    const permCheck = requirePermission(session, 'billing:read');
    if (!permCheck.allowed) return permCheck.response;

    const workspace = await db.workspace.findUnique({
      where: { id: session.workspaceId },
      select: { plan: true },
    });
    const plan = workspace?.plan || 'free';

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
      planDetails: Object.fromEntries(
        (await getActivePlans()).map((p) => [
          p.key,
          {
            name: p.name,
            price: p.monthlyPrice,
            annualPrice: p.annualPrice,
            annualSavings: p.annualSavings,
            credits: p.monthlyCredits,
            storageMb: p.storageMb,
            billingType: p.billingType,
            trialDays: p.trialDays,
            isPopular: p.isPopular,
            limits: p.limits,
            featureFlags: p.featureFlags,
            features: p.features,
          },
        ])
      ),
      subscription: subscription
        ? {
            id: subscription.id,
            plan: subscription.planKey,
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

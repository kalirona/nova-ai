import { NextRequest, NextResponse } from 'next/server';
import { validateSession } from '@/lib/auth';
import { requirePermission, logAuditEvent } from '@/lib/permissions';
import { paypalProvider, CREDIT_PACKS } from '@/lib/payment';

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

export async function POST(request: NextRequest) {
  try {
    // Auth
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    // RBAC
    const permCheck = requirePermission(session, 'billing:update');
    if (!permCheck.allowed) return permCheck.response;

    // Parse body
    const body = (await request.json()) as { packId?: string };
    const packId = body.packId;

    if (!packId) {
      return NextResponse.json({ error: 'packId is required' }, { status: 400 });
    }

    const pack = CREDIT_PACKS.find((p) => p.id === packId);
    if (!pack) {
      return NextResponse.json(
        { error: 'Invalid credit pack. Choose from: ' + CREDIT_PACKS.map((p) => p.id).join(', ') },
        { status: 400 }
      );
    }

    const returnUrl = `${APP_URL}/api/billing/checkout/success`;
    const cancelUrl = `${APP_URL}/api/billing/checkout/cancel`;

    const result = await paypalProvider.createCreditPurchase({
      workspaceId: session.workspaceId,
      userId: session.user.id,
      credits: pack.credits,
      amount: pack.price,
      returnUrl,
      cancelUrl,
    });

    await logAuditEvent({
      userId: session.user.id,
      workspaceId: session.workspaceId,
      action: 'billing:credits_purchase_initiated',
      resource: 'payment',
      resourceId: result.paymentId,
      details: `Pack: ${pack.label}, Credits: ${pack.credits}, Price: $${pack.price}`,
      status: 'success',
    });

    return NextResponse.json({
      approvalUrl: result.approvalUrl,
      paymentId: result.paymentId,
    });
  } catch (error) {
    console.error('Credit purchase error:', error);
    // SECURITY: Do not leak internal error details
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

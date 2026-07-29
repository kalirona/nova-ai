import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { validateSession } from '@/lib/auth';
import { requirePermission } from '@/lib/permissions';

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

    return NextResponse.json({
      plan,
      credits: session.user.credits,
      planDetails: {
        free: { name: 'Free', price: 0, credits: 100, features: ['100 AI credits/month', '5 projects', 'Basic AI models', 'Community support'] },
        pro: { name: 'Pro', price: 29, credits: 1000, features: ['1,000 AI credits/month', '50 projects', 'All AI models', 'Priority support', 'API access'] },
        business: { name: 'Business', price: 99, credits: 5000, features: ['5,000 AI credits/month', 'Unlimited projects', 'All AI models', 'Dedicated support', 'API access', 'Custom integrations', 'Team collaboration'] },
        enterprise: { name: 'Enterprise', price: 0, credits: -1, features: ['Unlimited credits', 'Unlimited projects', 'All AI models', '24/7 dedicated support', 'Full API access', 'Custom integrations', 'SSO/SAML', 'SLA guarantee'] },
      },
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

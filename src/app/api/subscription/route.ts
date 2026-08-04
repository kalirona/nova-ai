import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { validateSession } from '@/lib/auth';

export async function GET(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    // Find the user's workspace membership to get the workspace
    const membership = await db.workspaceMember.findFirst({
      where: { userId: session.user.id },
      include: { workspace: { include: { subscription: { select: { trialEndsAt: true, status: true } } } } },
    });

    if (!membership?.workspace?.subscription) {
      return NextResponse.json({ trialEndsAt: null, status: null });
    }

    return NextResponse.json({
      trialEndsAt: membership.workspace.subscription.trialEndsAt,
      status: membership.workspace.subscription.status,
    });
  } catch (error) {
    console.error('Subscription GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

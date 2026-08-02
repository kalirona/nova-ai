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

    const permCheck = requirePermission(session, 'agent:read');
    if (!permCheck.allowed) return permCheck.response;

    const [activeCount, total] = await Promise.all([
      db.widgetConversation.count({
        where: {
          agent: { userId: session.user.id },
          status: 'active',
        },
      }),
      db.widgetConversation.count({
        where: {
          agent: { userId: session.user.id },
        },
      }),
    ]);

    return NextResponse.json({ activeCount, total });
  } catch (error) {
    console.error('Conversations count error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

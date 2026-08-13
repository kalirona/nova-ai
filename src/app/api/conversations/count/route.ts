import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requirePermission } from '@/lib/permissions';
import { validateRequestWithWorkspace } from '@/lib/workspace-scope';

export async function GET(request: NextRequest) {
  try {
    const v = await validateRequestWithWorkspace(request);
    if (!v.session) return v.response;

    const permCheck = requirePermission(v.session, 'agent:read');
    if (!permCheck.allowed) return permCheck.response;

    const [activeCount, total] = await Promise.all([
      db.widgetConversation.count({
        where: {
          agent: { workspaceId: v.session.workspaceId },
          status: 'active',
        },
      }),
      db.widgetConversation.count({
        where: {
          agent: { workspaceId: v.session.workspaceId },
        },
      }),
    ]);

    return NextResponse.json({ activeCount, total });
  } catch (error) {
    console.error('Conversations count error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
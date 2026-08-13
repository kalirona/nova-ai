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

    const url = new URL(request.url);
    const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10));
    const limit = Math.min(50, Math.max(1, parseInt(url.searchParams.get('limit') || '20', 10)));
    const status = url.searchParams.get('status');
    const search = url.searchParams.get('search');
    const agentId = url.searchParams.get('agentId');

    const where: Record<string, unknown> = {
      agent: { workspaceId: v.session.workspaceId },
    };
    if (status) (where as Record<string, unknown>).status = status;
    if (agentId) (where as Record<string, unknown>).agentId = agentId;
    if (search) {
      (where as Record<string, unknown>).OR = [
        { visitorName: { contains: search } },
        { visitorEmail: { contains: search } },
        { agent: { name: { contains: search } } },
      ];
    }

    const [conversations, total] = await Promise.all([
      db.widgetConversation.findMany({
        where,
        orderBy: { lastMessageAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          agent: { select: { id: true, name: true, avatar: true } },
          _count: { select: { messages: true } },
          messages: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: { role: true, content: true, createdAt: true },
          },
        },
      }),
      db.widgetConversation.count({ where }),
    ]);

    return NextResponse.json({
      conversations: conversations.map((c) => ({
        id: c.id,
        visitorId: c.visitorId,
        visitorName: c.visitorName || null,
        visitorEmail: c.visitorEmail || null,
        status: c.status,
        messageCount: c._count.messages,
        lastMessage: c.messages[0] || null,
        lastMessageAt: c.lastMessageAt.toISOString(),
        createdAt: c.createdAt.toISOString(),
        agent: c.agent,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Global conversations list error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

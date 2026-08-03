import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { validateSession } from '@/lib/auth';

function requireAdmin(session: { user: { role: string } }) {
  return ['owner', 'admin'].includes(session.user.role);
}

// GET: platform-wide statistics
export async function GET(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });
    if (!requireAdmin(session)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const [
      totalUsers,
      activeUsersToday,
      totalChats,
      totalMessages,
      totalAgents,
      totalDocuments,
      totalImages,
      totalKnowledge,
      totalWorkflows,
      totalConversations,
      recentSignups,
      topModels,
      roleDistribution,
      planDistribution,
    ] = await Promise.all([
      db.user.count(),
      db.user.count({ where: { updatedAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } } }),
      db.chat.count(),
      db.message.count(),
      db.agent.count(),
      db.document.count(),
      db.generatedImage.count(),
      db.knowledgeBase.count(),
      db.workflow.count(),
      db.widgetConversation.count(),
      db.user.count({
        where: { createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } },
      }),
      // Top AI models used (from chat model field)
      db.chat.groupBy({ by: ['model'], _count: true, orderBy: { _count: { model: 'desc' } }, take: 5 }),
      // Role distribution
      db.user.groupBy({ by: ['role'], _count: true }),
      // Plan distribution from workspaces
      db.workspace.groupBy({ by: ['plan'], _count: true }),
    ]);

    // Credits stats
    const creditStats = await db.user.aggregate({
      _sum: { credits: true },
      _avg: { credits: true },
      _min: { credits: true },
      _max: { credits: true },
    });

    return NextResponse.json({
      users: { total: totalUsers, activeToday: activeUsersToday, recentSignups },
      content: { chats: totalChats, messages: totalMessages, agents: totalAgents, documents: totalDocuments, images: totalImages, knowledge: totalKnowledge, workflows: totalWorkflows, widgetConversations: totalConversations },
      credits: creditStats,
      topModels,
      roleDistribution,
      planDistribution,
    });
  } catch (error) {
    console.error('Admin stats GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

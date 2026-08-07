import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { validateSession } from '@/lib/auth';
import { requirePermission } from '@/lib/permissions';

export async function POST(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    // RBAC: user:export requires member role
    const permCheck = requirePermission(session, 'user:export');
    if (!permCheck.allowed) return permCheck.response;

    const userId = session.user.id;

    // Get user's workspaces via membership (sanitized)
    const workspaceMembers = await db.workspaceMember.findMany({
      where: { userId },
      include: { workspace: { select: { id: true, name: true, slug: true, image: true, plan: true, createdAt: true } } },
    });

    const workspaceIds = workspaceMembers.map((m) => m.workspaceId);

    // Fetch all user-associated data in parallel
    const [
      user,
      chats,
      documents,
      knowledgeBases,
      generatedImages,
      agents,
      apiKeys,
      activities,
    ] = await Promise.all([
      db.user.findUniqueOrThrow({
        where: { id: userId },
        select: { id: true, email: true, name: true, image: true, role: true, credits: true, createdAt: true, updatedAt: true },
      }),
      db.chat.findMany({
        where: { userId },
        include: {
          messages: { select: { id: true, role: true, content: true, tokens: true, model: true, createdAt: true }, orderBy: { createdAt: 'asc' } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      db.document.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
      }),
      db.knowledgeBase.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
      }),
      db.generatedImage.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
      }),
      db.agent.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
      }),
      db.apiKey.findMany({
        where: { userId },
        select: { id: true, name: true, lastUsedAt: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
      }),
      db.activity.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    // Fetch projects in user's workspaces
    const projects = workspaceIds.length
      ? await db.project.findMany({
          where: { workspaceId: { in: workspaceIds } },
          orderBy: { createdAt: 'desc' },
        })
      : [];

    return NextResponse.json({
      user,
      workspaces: workspaceMembers.map((m) => m.workspace),
      workspaceMembers,
      projects,
      chats,
      documents,
      knowledgeBases,
      generatedImages,
      agents,
      apiKeys,
      activities,
      exportedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error('User export error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

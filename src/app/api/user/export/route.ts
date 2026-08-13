import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requirePermission } from '@/lib/permissions';
import { validateRequestWithWorkspace } from '@/lib/workspace-scope';

export async function POST(request: NextRequest) {
  try {
    const v = await validateRequestWithWorkspace(request);
    if (!v.session) return v.response;

    const permCheck = requirePermission(v.session, 'user:export');
    if (!permCheck.allowed) return permCheck.response;

    const userId = v.session.user.id;
    const workspaceId = v.session.workspaceId;

    // Fetch all data scoped to the ACTIVE workspace only (no cross-workspace leakage)
    // Uses direct workspaceId on all models — never trusts userId alone
    const [
      user,
      workspace,
      workspaceMember,
      projects,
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
      db.workspace.findUniqueOrThrow({
        where: { id: workspaceId },
        select: { id: true, name: true, slug: true, image: true, plan: true, createdAt: true },
      }),
      db.workspaceMember.findFirst({
        where: { userId, workspaceId },
      }),
      db.project.findMany({
        where: { workspaceId, deletedAt: null },
        orderBy: { createdAt: 'desc' },
      }),
      db.chat.findMany({
        where: { workspaceId },
        include: { messages: { select: { id: true, role: true, content: true, tokens: true, model: true, createdAt: true }, orderBy: { createdAt: 'asc' } } },
        orderBy: { createdAt: 'desc' },
      }),
      db.document.findMany({
        where: { workspaceId },
        orderBy: { createdAt: 'desc' },
      }),
      db.knowledgeBase.findMany({
        where: { workspaceId },
        orderBy: { createdAt: 'desc' },
      }),
      db.generatedImage.findMany({
        where: { workspaceId },
        orderBy: { createdAt: 'desc' },
      }),
      db.agent.findMany({
        where: { workspaceId },
        orderBy: { createdAt: 'desc' },
      }),
      db.apiKey.findMany({
        where: { workspaceId },
        select: { id: true, name: true, lastUsedAt: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
      }),
      db.activity.findMany({
        where: { workspaceId },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    return NextResponse.json({
      user,
      workspace,
      workspaceMember,
      projects,
      chats,
      documents,
      knowledgeBases,
      generatedImages,
      agents,
      apiKeys,
      activities,
      exportedAt: new Date().toISOString(),
      note: 'Data is scoped to the active workspace only.',
    });
  } catch (error) {
    console.error('User export error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

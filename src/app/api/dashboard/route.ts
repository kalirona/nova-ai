import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { validateSession } from '@/lib/auth';

export async function GET(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    const userId = session.user.id;
    const member = await db.workspaceMember.findFirst({
      where: { userId },
      include: { workspace: true },
    });
    const workspaceId = member?.workspaceId;

    const [totalProjects, totalChats, totalDocuments, totalImages, recentActivities, projects] =
      await Promise.all([
        db.project.count({ where: workspaceId ? { workspaceId } : { chats: { some: { userId } } } }),
        db.chat.count({ where: { userId } }),
        db.document.count({ where: { userId } }),
        db.generatedImage.count({ where: { userId } }),
        db.activity.findMany({
          where: { userId },
          orderBy: { createdAt: 'desc' },
          take: 10,
        }),
        db.project.findMany({
          where: workspaceId ? { workspaceId } : { chats: { some: { userId } } },
          include: { _count: { select: { chats: true, documents: true, images: true, knowledge: true, agents: true } } },
          orderBy: { updatedAt: 'desc' },
          take: 20,
        }),
      ]);

    const favoriteProjects = projects.filter((p) => p.isFavorite);

    return NextResponse.json({
      totalProjects,
      totalChats,
      totalDocuments,
      totalImages,
      creditsUsed: 100 - session.user.credits,
      creditsRemaining: session.user.credits,
      recentActivities,
      favoriteProjects,
    });
  } catch (error) {
    console.error('Dashboard error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

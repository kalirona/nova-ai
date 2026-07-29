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

    // RBAC: user:delete requires owner role
    const permCheck = requirePermission(session, 'user:delete');
    if (!permCheck.allowed) return permCheck.response;

    const userId = session.user.id;

    // Get all chat IDs for this user to delete messages first
    const userChats = await db.chat.findMany({
      where: { userId },
      select: { id: true },
    });
    const chatIds = userChats.map((c) => c.id);

    // Delete in order to respect foreign key constraints
    // 1. Messages (children of Chats)
    if (chatIds.length > 0) {
      await db.message.deleteMany({ where: { chatId: { in: chatIds } } });
    }

    // 2. Chats
    await db.chat.deleteMany({ where: { userId } });

    // 3. Documents
    await db.document.deleteMany({ where: { userId } });

    // 4. KnowledgeBase
    await db.knowledgeBase.deleteMany({ where: { userId } });

    // 5. GeneratedImage
    await db.generatedImage.deleteMany({ where: { userId } });

    // 6. Agent
    await db.agent.deleteMany({ where: { userId } });

    // 7. ApiKey
    await db.apiKey.deleteMany({ where: { userId } });

    // 8. Activity
    await db.activity.deleteMany({ where: { userId } });

    // 9. WorkspaceMember
    await db.workspaceMember.deleteMany({ where: { userId } });

    // 10. Session (including the current one)
    await db.session.deleteMany({ where: { userId } });

    // 11. User
    await db.user.delete({ where: { id: userId } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('User delete error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

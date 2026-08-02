import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { validateSession } from '@/lib/auth';
import { requirePermission, logAuditEvent } from '@/lib/permissions';

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    // RBAC: check message:create permission
    const permCheck = requirePermission(session, 'message:create');
    if (!permCheck.allowed) return permCheck.response;

    const { id } = await params;
    const { messages, model } = await request.json();

    // IDOR fix: verify chat belongs to the requesting user
    const chat = await db.chat.findFirst({ where: { id, userId: session.user.id } });
    if (!chat) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const userMessage = messages[messages.length - 1];
    await db.message.create({
      data: { chatId: id, role: 'user', content: userMessage.content },
    });

    // Update chat title from first user message
    if (chat.title === 'New Chat' && userMessage.content) {
      const title = userMessage.content.slice(0, 60) + (userMessage.content.length > 60 ? '...' : '');
      await db.chat.update({ where: { id }, data: { title } });
    }

    // Call AI via SDK (non-streaming for reliability)
    const ZAI = (await import('z-ai-web-dev-sdk')).default;
    const zai = await ZAI.create();
    const result = await zai.chat.completions.create({
      model: model || 'openai/gpt-4o-mini',
      messages: messages.map((m: { role: string; content: string }) => ({ role: m.role, content: m.content })),
      stream: false,
      thinking: { type: 'disabled' },
    });

    const aiContent = result?.choices?.[0]?.message?.content || '';
    if (!aiContent) {
      return NextResponse.json({ error: 'AI returned an empty response' }, { status: 502 });
    }

    // Log audit event
    await logAuditEvent({
      userId: session.user.id,
      workspaceId: session.workspaceId,
      action: 'message:create',
      resource: 'chat',
      resourceId: id,
      details: `User sent a message in chat ${id}`,
      status: 'success',
    });

    // Atomic credit check + deduct (prevent race condition)
    const updatedUser = await db.user.updateMany({
      where: { id: session.user.id, credits: { gt: 0 } },
      data: { credits: { decrement: 1 } },
    });
    if (updatedUser.count === 0) {
      return NextResponse.json({ error: 'Insufficient credits' }, { status: 402 });
    }

    // Save assistant message to DB
    await db.message.create({
      data: { chatId: id, role: 'assistant', content: aiContent, model: model || 'openai/gpt-4o-mini' },
    });
    await db.chat.update({ where: { id }, data: { updatedAt: new Date() } });

    // Return as SSE stream
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ content: aiContent })}\n\n`));
        controller.enqueue(encoder.encode('data: [DONE]\n\n'));
        controller.close();
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    });
  } catch (error) {
    console.error('Chat messages error:', error);
    return NextResponse.json({ error: 'Failed to generate response' }, { status: 500 });
  }
}

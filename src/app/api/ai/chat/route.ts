import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { validateSession } from '@/lib/auth';

export async function POST(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    const { messages, model } = await request.json();

    if (session.user.credits <= 0) {
      return NextResponse.json({ error: 'Insufficient credits' }, { status: 402 });
    }

    await db.user.update({
      where: { id: session.user.id },
      data: { credits: { decrement: 1 } },
    });

    await db.activity.create({
      data: {
        userId: session.user.id,
        type: 'chat_message',
        description: 'Sent an AI chat message',
      },
    });

    const { llmChat } = await import('z-ai-web-dev-sdk');
    const result = await llmChat({
      model: model || 'openai/gpt-4o-mini',
      messages,
      stream: true,
    });

    if (result instanceof ReadableStream || (result && typeof result === 'object' && 'getReader' in result)) {
      return new Response(result as ReadableStream, {
        headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'Connection': 'keep-alive' },
      });
    }

    return NextResponse.json({ content: result });
  } catch (error) {
    console.error('AI Chat error:', error);
    return NextResponse.json({ error: 'Failed to generate response' }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { validateSession } from '@/lib/auth';
import { requirePermission, logAuditEvent } from '@/lib/permissions';
import { resolveModel } from '@/lib/ai-infra/resolve-model';

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    const permCheck = requirePermission(session, 'message:create');
    if (!permCheck.allowed) return permCheck.response;

    const { id } = await params;
    const { messages, model: requestedModel } = await request.json();

    const chat = await db.chat.findFirst({ where: { id, userId: session.user.id } });
    if (!chat) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const userMessage = messages[messages.length - 1];
    await db.message.create({
      data: { chatId: id, role: 'user', content: userMessage.content },
    });

    if (chat.title === 'New Chat' && userMessage.content) {
      const title = userMessage.content.slice(0, 60) + (userMessage.content.length > 60 ? '...' : '');
      await db.chat.update({ where: { id }, data: { title } });
    }

    // ── Resolve model via AI Gateway ──
    let resolved;
    try {
      resolved = await resolveModel({
        workspaceId: session.workspaceId,
        useCase: 'chat',
        requestedModel: requestedModel || chat.model || undefined,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Model resolution failed';
      return NextResponse.json({ error: msg }, { status: 503 });
    }

    // ── Call provider directly ──
    const baseUrl = resolved.baseUrl.replace(/\/+$/, '');
    const isAnthropic = resolved.providerType === 'anthropic';
    const isGemini = resolved.providerType === 'google-gemini';

    let aiContent = '';
    try {
      if (isAnthropic) {
        const res = await fetch(`${baseUrl}/messages`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-api-key': resolved.apiKey, 'anthropic-version': '2023-06-01' },
          body: JSON.stringify({ model: resolved.modelId, max_tokens: 4096, messages: messages.map((m: { role: string; content: string }) => ({ role: m.role, content: m.content })) }),
        });
        const data = await res.json();
        aiContent = data?.content?.[0]?.text || '';
      } else if (isGemini) {
        // SECURITY: Pass API key in header, not URL
        const res = await fetch(`${baseUrl}/models/${resolved.modelId}:generateContent`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': resolved.apiKey },
          body: JSON.stringify({ contents: messages.map((m: { role: string; content: string }) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })), generationConfig: { maxOutputTokens: 4096 } }),
        });
        const data = await res.json();
        aiContent = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      } else {
        const res = await fetch(`${baseUrl}/chat/completions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${resolved.apiKey}` },
          body: JSON.stringify({ model: resolved.modelId, messages, max_tokens: 4096 }),
        });
        const data = await res.json();
        aiContent = data?.choices?.[0]?.message?.content || '';
      }
    } catch {
      return NextResponse.json({ error: 'AI service unavailable' }, { status: 502 });
    }

    if (!aiContent) {
      return NextResponse.json({ error: 'AI returned an empty response' }, { status: 502 });
    }

    await logAuditEvent({
      userId: session.user.id, workspaceId: session.workspaceId,
      action: 'message:create', resource: 'chat', resourceId: id,
      details: `Message via ${resolved.providerType}/${resolved.modelId} (${resolved.source})`,
      status: 'success',
    });

    const updatedUser = await db.user.updateMany({
      where: { id: session.user.id, credits: { gt: 0 } },
      data: { credits: { decrement: 1 } },
    });
    if (updatedUser.count === 0) {
      return NextResponse.json({ error: 'Insufficient credits' }, { status: 402 });
    }

    await db.message.create({
      data: { chatId: id, role: 'assistant', content: aiContent, model: resolved.modelId },
    });
    await db.chat.update({ where: { id }, data: { updatedAt: new Date(), model: resolved.modelId } });

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ content: aiContent })}\n\n`));
        controller.enqueue(encoder.encode('data: [DONE]\n\n'));
        controller.close();
      },
    });

    return new Response(stream, {
      headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'Connection': 'keep-alive' },
    });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to generate response' }, { status: 500 });
  }
}

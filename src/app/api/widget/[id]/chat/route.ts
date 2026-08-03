import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { isOpenRouterEnabled } from '@/lib/platform-settings';

// Simple in-memory rate limiter for widget endpoints
const widgetRateLimitMap = new Map<string, { count: number; resetAt: number }>();
const WIDGET_RATE_WINDOW = 60 * 1000; // 1 minute
const WIDGET_RATE_MAX = 20; // 20 messages per minute per employee ID

function checkWidgetRateLimit(employeeId: string): { allowed: boolean; retryAfter?: number } {
  const now = Date.now();
  const entry = widgetRateLimitMap.get(employeeId);
  if (!entry || now > entry.resetAt) {
    widgetRateLimitMap.set(employeeId, { count: 1, resetAt: now + WIDGET_RATE_WINDOW });
    return { allowed: true };
  }
  if (entry.count >= WIDGET_RATE_MAX) {
    return { allowed: false, retryAfter: Math.ceil((entry.resetAt - now) / 1000) };
  }
  entry.count++;
  return { allowed: true };
}

// Clean up old entries periodically
if (typeof globalThis !== 'undefined') {
  setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of widgetRateLimitMap) {
      if (now > entry.resetAt) widgetRateLimitMap.delete(key);
    }
  }, 60 * 1000);
}

let _zai: any = null;
async function getZAI() {
  if (!_zai) {
    const ZAI = (await import('z-ai-web-dev-sdk')).default;
    _zai = await ZAI.create();
  }
  return _zai;
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    if (!id || id.length < 5) {
      return NextResponse.json({ error: 'Invalid employee ID' }, { status: 400 });
    }

    // Rate limit per employee
    const rateCheck = checkWidgetRateLimit(id);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: 'Rate limit exceeded. Please wait before sending more messages.' },
        { status: 429, headers: { 'Retry-After': String(rateCheck.retryAfter || 60) } }
      );
    }

    // Look up agent
    const agent = await db.agent.findUnique({ where: { id } });
    if (!agent || agent.status !== 'active') {
      return NextResponse.json({ error: 'Employee not found or inactive' }, { status: 404 });
    }

    // Parse request body
    let body: { messages?: unknown; conversationId?: string; visitorId?: string; visitorName?: string; visitorEmail?: string };
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
    }

    const { messages, conversationId, visitorId, visitorName, visitorEmail } = body;

    // Validate messages
    if (
      !Array.isArray(messages) ||
      messages.length === 0 ||
      !messages.every(
        (m: unknown) =>
          m && typeof m === 'object' &&
          typeof (m as Record<string, unknown>).role === 'string' &&
          typeof (m as Record<string, unknown>).content === 'string'
      )
    ) {
      return NextResponse.json({ error: 'Invalid messages format' }, { status: 400 });
    }

    // Extract the latest user message
    const lastUserMsg = messages.filter(
      (m: Record<string, unknown>) => m.role === 'user'
    ).pop() as Record<string, unknown> | undefined;
    const userContent = String(lastUserMsg?.content || '');

    // Build system prompt from employee config
    let systemPrompt = agent.instructions || 'You are a helpful AI assistant.';
    if (agent.personality) {
      systemPrompt += `\n\nYour personality traits: ${agent.personality}`;
    }
    if (agent.businessContext) {
      try {
        const bc = JSON.parse(agent.businessContext);
        const parts: string[] = [];
        if (bc.companyName) parts.push(`Company: ${bc.companyName}`);
        if (bc.industry) parts.push(`Industry: ${bc.industry}`);
        if (bc.companyDescription) parts.push(`About: ${bc.companyDescription}`);
        if (bc.products) parts.push(`Products/Services: ${bc.products}`);
        if (bc.targetAudience) parts.push(`Target Audience: ${bc.targetAudience}`);
        if (parts.length > 0) systemPrompt += '\n\nBusiness Context:\n' + parts.join('\n');
      } catch {}
    }
    if (agent.conversationRules) {
      try {
        const rules = JSON.parse(agent.conversationRules);
        const ruleParts: string[] = [];
        if (rules.maxMessagesPerConversation > 0) ruleParts.push(`Max ${rules.maxMessagesPerConversation} messages per conversation`);
        if (rules.language) ruleParts.push(`Respond in ${rules.language}`);
        if (rules.tonePreset) ruleParts.push(`Tone: ${rules.tonePreset}`);
        if (Array.isArray(rules.allowedTopics) && rules.allowedTopics.length > 0) ruleParts.push(`Allowed topics: ${rules.allowedTopics.join(', ')}`);
        if (Array.isArray(rules.blockedWords) && rules.blockedWords.length > 0) ruleParts.push(`Never use these words: ${rules.blockedWords.join(', ')}`);
        if (ruleParts.length > 0) systemPrompt += '\n\nConversation Rules:\n' + ruleParts.join('\n');
      } catch {}
    }

    // Add system message at the beginning
    const allMessages = [
      { role: 'system', content: systemPrompt },
      ...messages,
    ];

    // ── Persist: Save user message to DB ──
    let activeConversationId = conversationId || '';
    const effectiveVisitorId = visitorId || 'anonymous';

    if (!activeConversationId) {
      // Create a new conversation
      const conv = await db.widgetConversation.create({
        data: {
          agentId: id,
          visitorId: effectiveVisitorId,
          visitorName: visitorName || null,
          visitorEmail: visitorEmail || null,
          status: 'active',
          messageCount: 1,
          lastMessageAt: new Date(),
        },
      });
      activeConversationId = conv.id;

      // Save the user message
      await db.widgetMessage.create({
        data: {
          conversationId: conv.id,
          role: 'user',
          content: userContent,
        },
      });
    } else {
      // Update existing conversation
      await db.widgetConversation.update({
        where: { id: activeConversationId },
        data: {
          messageCount: { increment: 1 },
          lastMessageAt: new Date(),
          visitorName: visitorName || undefined,
          visitorEmail: visitorEmail || undefined,
        },
      }).catch(() => {
        // Conversation might not exist (expired/invalid), silently ignore
      });

      // Save the user message
      await db.widgetMessage.create({
        data: {
          conversationId: activeConversationId,
          role: 'user',
          content: userContent,
        },
      }).catch(() => {
        // If conversation doesn't exist, the message will fail too
      });
    }

    // Call AI provider (OpenRouter or ZAI SDK)
    const openrouter = await isOpenRouterEnabled();
    let content = '';
    const modelToUse = agent.model || 'openai/gpt-4o-mini';

    try {
      if (openrouter.enabled) {
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${openrouter.apiKey}`,
        };
        if (openrouter.siteUrl) headers['HTTP-Referer'] = openrouter.siteUrl;
        if (openrouter.siteName) headers['X-Title'] = openrouter.siteName;
        const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers,
          body: JSON.stringify({ model: modelToUse, messages: allMessages, stream: false }),
        });
        if (!res.ok) throw new Error(`OpenRouter ${res.status}`);
        const data = await res.json();
        content = data?.choices?.[0]?.message?.content || '';
      } else {
        const zai = await getZAI();
        const result = await zai.chat.completions.create({
          model: modelToUse,
          messages: allMessages,
          stream: false,
          thinking: { type: 'disabled' },
        });
        content = result?.choices?.[0]?.message?.content || result?.choices?.[0]?.delta?.content || '';
      }
    } catch (aiErr) {
      console.error('Widget AI error:', aiErr);
      return NextResponse.json({ error: 'Failed to generate response' }, { status: 502 });
    }

    if (!content) {
      return NextResponse.json({ error: 'No response generated' }, { status: 502 });
    }

    // ── Persist: Save assistant message to DB ──
    await db.widgetMessage.create({
      data: {
        conversationId: activeConversationId,
        role: 'assistant',
        content,
      },
    }).catch(() => {});

    // Update agent stats (fire and forget)
    db.agent.update({
      where: { id },
      data: {
        totalConversations: { increment: !conversationId ? 1 : 0 },
        totalMessages: { increment: 2 },
      },
    }).catch(() => {});

    // Return as SSE stream (single event) — include conversationId in first data payload
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ content, conversationId: activeConversationId })}\n\n`));
        controller.enqueue(encoder.encode('data: [DONE]\n\n'));
        controller.close();
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'X-Accel-Buffering': 'no',
        'Access-Control-Allow-Origin': '*',
      },
    });
  } catch (error) {
    console.error('Widget chat error:', error);
    return NextResponse.json({ error: 'Failed to generate response' }, { status: 500 });
  }
}

// Handle CORS preflight
export async function OPTIONS() {
  return new NextResponse(null, {
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
    },
  });
}
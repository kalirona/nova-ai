import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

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
    let body: { messages?: unknown };
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
    }

    const { messages } = body;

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
      return NextResponse.json(
        { error: 'Invalid messages format' },
        { status: 400 }
      );
    }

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

    // Call AI SDK
    const { llmChat } = await import('z-ai-web-dev-sdk');
    const result = await llmChat({
      model: agent.model || 'openai/gpt-4o-mini',
      messages: allMessages,
      stream: true,
    });

    // Update stats (fire and forget)
    db.agent.update({
      where: { id },
      data: {
        totalConversations: { increment: 1 },
        totalMessages: { increment: 2 },
      },
    }).catch(() => {});

    // Stream the response as SSE
    if (result instanceof ReadableStream || (result && typeof result === 'object' && 'getReader' in result)) {
      const reader = (result as ReadableStream<Uint8Array>).getReader();
      const encoder = new TextEncoder();
      const decoder = new TextDecoder();

      const stream = new ReadableStream<Uint8Array>({
        async pull(controller) {
          try {
            const { done, value } = await reader.read();
            if (done) {
              controller.enqueue(encoder.encode('data: [DONE]\n\n'));
              controller.close();
              return;
            }
            const chunk = decoder.decode(value, { stream: true });
            const lines = chunk.split('\n').filter((l) => l.trim().length > 0);
            for (const line of lines) {
              try {
                const parsed = JSON.parse(line);
                let content = '';
                if (parsed.choices?.[0]?.delta?.content) content = parsed.choices[0].delta.content;
                else if (parsed.content) content = parsed.content;
                else if (parsed.delta?.content) content = parsed.delta.content;
                else if (typeof parsed === 'string' && parsed.length > 0) content = parsed;
                if (content) {
                  controller.enqueue(encoder.encode(`data: ${JSON.stringify({ content })}\n\n`));
                }
              } catch {}
            }
          } catch {
            controller.enqueue(encoder.encode('data: [DONE]\n\n'));
            controller.close();
          }
        },
        cancel() { reader.cancel(); },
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
    }

    // Non-streaming fallback
    const content = typeof result === 'string' ? result : JSON.stringify(result);
    const encoder = new TextEncoder();
    const fallback = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ content })}\n\n`));
        controller.enqueue(encoder.encode('data: [DONE]\n\n'));
        controller.close();
      },
    });

    return new Response(fallback, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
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
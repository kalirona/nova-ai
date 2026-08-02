import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { validateSession, checkRateLimit } from '@/lib/auth';
import { requirePermission } from '@/lib/permissions';

const SUPPORTED_MODELS = [
  'openai/gpt-4o-mini',
  'openai/gpt-4o',
  'openai/gpt-4.1-mini',
  'openai/gpt-4.1-nano',
  'anthropic/claude-3.5-sonnet',
  'anthropic/claude-3-haiku',
  'google/gemini-2.0-flash',
  'google/gemini-2.5-flash-preview',
  'deepseek/deepseek-chat',
  'deepseek/deepseek-reasoner',
] as const;

type SupportedModel = (typeof SUPPORTED_MODELS)[number];

function isValidModel(model: string): model is SupportedModel {
  return (SUPPORTED_MODELS as readonly string[]).includes(model);
}

function isValidMessages(messages: unknown): messages is Array<{ role: string; content: string }> {
  return (
    Array.isArray(messages) &&
    messages.length > 0 &&
    messages.every(
      (m) =>
        m &&
        typeof m === 'object' &&
        typeof m.role === 'string' &&
        typeof m.content === 'string'
    )
  );
}

function createSSEStream(
  readable: ReadableStream<Uint8Array>
): ReadableStream<Uint8Array> {
  const reader = readable.getReader();
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { done, value } = await reader.read();
        if (done) {
          // Send SSE done event
          controller.enqueue(encoder.encode('data: [DONE]\n\n'));
          controller.close();
          return;
        }

        const chunk = decoder.decode(value, { stream: true });

        // Try to parse as NDJSON (common SDK format)
        const lines = chunk.split('\n').filter((l) => l.trim().length > 0);
        for (const line of lines) {
          try {
            const parsed = JSON.parse(line);
            // Handle various SDK response shapes
            if (parsed.choices?.[0]?.delta?.content) {
              // OpenAI-compatible format
              const content = parsed.choices[0].delta.content;
              if (content) {
                const sseData = JSON.stringify({ content });
                controller.enqueue(encoder.encode(`data: ${sseData}\n\n`));
              }
            } else if (parsed.content) {
              // Simple content format
              const sseData = JSON.stringify({ content: parsed.content });
              controller.enqueue(encoder.encode(`data: ${sseData}\n\n`));
            } else if (parsed.delta?.content) {
              // Delta content format
              const sseData = JSON.stringify({ content: parsed.delta.content });
              controller.enqueue(encoder.encode(`data: ${sseData}\n\n`));
            } else if (typeof parsed === 'string' && parsed.length > 0) {
              // Raw string content
              const sseData = JSON.stringify({ content: parsed });
              controller.enqueue(encoder.encode(`data: ${sseData}\n\n`));
            }
            // Skip unrecognized shapes silently
          } catch {
            // Not JSON — might be raw text content, emit as-is
            if (line.trim().length > 0) {
              const sseData = JSON.stringify({ content: line });
              controller.enqueue(encoder.encode(`data: ${sseData}\n\n`));
            }
          }
        }
      } catch (err) {
        // Stream read error — send error event then close
        const errorMsg = JSON.stringify({
          error: true,
          message: 'Stream read failed',
        });
        controller.enqueue(encoder.encode(`data: ${errorMsg}\n\n`));
        controller.enqueue(encoder.encode('data: [DONE]\n\n'));
        controller.close();
      }
    },

    cancel() {
      reader.cancel();
    },
  });
}

function createErrorSSEStream(status: number, message: string): Response {
  const encoder = new TextEncoder();
  const errorPayload = JSON.stringify({ error: true, status, message });
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode(`data: ${errorPayload}\n\n`));
      controller.enqueue(encoder.encode('data: [DONE]\n\n'));
      controller.close();
    },
  });
  return new Response(stream, {
    status,
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}

export async function POST(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return createErrorSSEStream(401, 'Unauthorized — missing auth token');

    const session = await validateSession(token);
    if (!session) return createErrorSSEStream(401, 'Invalid or expired session');

    // RBAC: message:create (member+)
    const permCheck = requirePermission(session, 'message:create');
    if (!permCheck.allowed) return permCheck.response;

    // Rate limit: 30 requests per minute per user
    const rateCheck = checkRateLimit(`chat:${session.user.id}`);
    if (!rateCheck.allowed) {
      return createErrorSSEStream(429, `Rate limit exceeded. Try again in ${rateCheck.retryAfter || 60}s.`);
    }

    let body: { messages?: unknown; model?: string };
    try {
      body = await request.json();
    } catch {
      return createErrorSSEStream(400, 'Invalid JSON body');
    }

    const { messages, model: requestedModel } = body;

    if (!isValidMessages(messages)) {
      return createErrorSSEStream(
        400,
        'Invalid messages format — expected array of { role: string, content: string }'
      );
    }

    const model = requestedModel && isValidModel(requestedModel) ? requestedModel : 'openai/gpt-4o-mini';

    // Atomic credit check + deduct (prevent race condition)
    const updatedUser = await db.user.updateMany({
      where: { id: session.user.id, credits: { gt: 0 } },
      data: { credits: { decrement: 1 } },
    });
    if (updatedUser.count === 0) {
      return createErrorSSEStream(402, 'Insufficient credits — please upgrade your plan');
    }

    // Log activity
    await db.activity.create({
      data: {
        userId: session.user.id,
        type: 'chat_message',
        description: `Sent an AI chat message using ${model}`,
      },
    });

    // Call the AI SDK
    let result: unknown;
    try {
      const { llmChat } = await import('z-ai-web-dev-sdk');
      result = await llmChat({
        model,
        messages,
        stream: true,
      });
    } catch (sdkErr) {
      console.error('z-ai-web-dev-sdk llmChat error:', sdkErr);
      return createErrorSSEStream(
        502,
        'AI service unavailable — please try again later'
      );
    }

    // Handle streaming response
    if (result instanceof ReadableStream || (result && typeof result === 'object' && 'getReader' in result)) {
      const sseStream = createSSEStream(result as ReadableStream<Uint8Array>);
      return new Response(sseStream, {
        headers: {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          'Connection': 'keep-alive',
          'X-Accel-Buffering': 'no',
        },
      });
    }

    // Handle non-streaming response — wrap in SSE
    const content = typeof result === 'string' ? result : JSON.stringify(result);
    const encoder = new TextEncoder();
    const oneShotStream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ content })}\n\n`));
        controller.enqueue(encoder.encode('data: [DONE]\n\n'));
        controller.close();
      },
    });

    return new Response(oneShotStream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'X-Accel-Buffering': 'no',
      },
    });
  } catch (error) {
    console.error('AI Chat error:', error);
    return createErrorSSEStream(
      500,
      'Failed to generate response'
    );
  }
}

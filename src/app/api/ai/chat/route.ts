import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { validateSession, checkRateLimit } from '@/lib/auth';
import { requirePermission } from '@/lib/permissions';
import { isOpenRouterEnabled, getPlatformSetting } from '@/lib/platform-settings';

const SUPPORTED_MODELS = [
  'openai/gpt-4o-mini',
  'openai/gpt-4o',
  'openai/gpt-4.1-mini',
  'openai/gpt-4.1-nano',
  'anthropic/claude-3.5-sonnet',
  'anthropic/claude-3-haiku',
  'anthropic/claude-sonnet-4',
  'google/gemini-2.0-flash',
  'google/gemini-2.5-flash',
  'google/gemini-2.5-flash-preview',
  'google/gemini-2.5-pro',
  'deepseek/deepseek-chat',
  'deepseek/deepseek-reasoner',
  'meta-llama/llama-4-maverick',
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

const SSE_HEADERS: Record<string, string> = {
  'Content-Type': 'text/event-stream',
  'Cache-Control': 'no-cache',
  'Connection': 'keep-alive',
  'X-Accel-Buffering': 'no',
};

// ── OpenRouter non-streaming call ──
async function callOpenRouter(
  model: string,
  messages: Array<{ role: string; content: string }>,
  apiKey: string,
  siteUrl: string,
  siteName: string,
): Promise<string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${apiKey}`,
  };
  if (siteUrl) headers['HTTP-Referer'] = siteUrl;
  if (siteName) headers['X-Title'] = siteName;

  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers,
    body: JSON.stringify({ model, messages, stream: false }),
  });

  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    console.error('OpenRouter API error:', res.status, errBody);
    throw new Error(`OpenRouter returned ${res.status}`);
  }

  const data = await res.json();
  return data?.choices?.[0]?.message?.content || '';
}

// ── OpenRouter streaming call — returns async iterable of token strings ──
async function streamOpenRouter(
  model: string,
  messages: Array<{ role: string; content: string }>,
  apiKey: string,
  siteUrl: string,
  siteName: string,
): Promise<AsyncIterable<string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${apiKey}`,
  };
  if (siteUrl) headers['HTTP-Referer'] = siteUrl;
  if (siteName) headers['X-Title'] = siteName;

  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers,
    body: JSON.stringify({ model, messages, stream: true }),
  });

  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    console.error('OpenRouter streaming API error:', res.status, errBody);
    throw new Error(`OpenRouter returned ${res.status}`);
  }

  if (!res.body) {
    throw new Error('OpenRouter streaming response has no body');
  }

  // Parse the SSE stream from OpenRouter and yield token strings
  async function* parseSSE(): AsyncGenerator<string> {
    const reader = res.body!.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        // Keep the last (possibly incomplete) line in the buffer
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || !trimmed.startsWith('data:')) continue;

          const data = trimmed.slice(5).trim();
          if (data === '[DONE]') return;

          try {
            const parsed = JSON.parse(data);
            const token = parsed?.choices?.[0]?.delta?.content;
            if (token) yield token;
          } catch {
            // Skip malformed JSON lines
          }
        }
      }

      // Process any remaining buffer
      if (buffer.trim()) {
        const trimmed = buffer.trim();
        if (trimmed.startsWith('data:')) {
          const data = trimmed.slice(5).trim();
          if (data !== '[DONE]') {
            try {
              const parsed = JSON.parse(data);
              const token = parsed?.choices?.[0]?.delta?.content;
              if (token) yield token;
            } catch {
              // Skip
            }
          }
        }
      }
    } finally {
      reader.releaseLock();
    }
  }

  return parseSSE();
}

// ── ZAI SDK non-streaming call (default) ──
async function callZaiSdk(
  model: string,
  messages: Array<{ role: 'user' | 'assistant' | 'system'; content: string }>,
): Promise<string> {
  const ZAI = (await import('z-ai-web-dev-sdk')).default;
  const zai = await ZAI.create();
  const result = await zai.chat.completions.create({
    model,
    messages,
    stream: false,
    thinking: { type: 'disabled' },
  });
  return result?.choices?.[0]?.message?.content || '';
}

// ── ZAI SDK streaming call — returns async iterable of token strings ──
async function streamZaiSdk(
  model: string,
  messages: Array<{ role: 'user' | 'assistant' | 'system'; content: string }>,
): Promise<AsyncIterable<string>> {
  const ZAI = (await import('z-ai-web-dev-sdk')).default;
  const zai = await ZAI.create();
  const stream = await zai.chat.completions.create({
    model,
    messages,
    stream: true,
    thinking: { type: 'disabled' },
  });
  return stream;
}

// ── Build a real SSE ReadableStream from an async iterable of tokens ──
function createTokenStream(
  tokenIterable: AsyncIterable<string>,
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const token of tokenIterable) {
          // The SDK or our parser already extracts the string token
          // Handle both: raw string tokens and chunk objects with choices
          let content = '';
          if (typeof token === 'string') {
            content = token;
          } else if (token && typeof token === 'object') {
            // In case the SDK yields chunk objects instead of strings
            const obj = token as { choices?: Array<{ delta?: { content?: string } }> };
            content = obj?.choices?.[0]?.delta?.content || '';
          }
          if (content) {
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify({ content })}\n\n`),
            );
          }
        }
        controller.enqueue(encoder.encode('data: [DONE]\n\n'));
      } catch (err) {
        console.error('Token stream error:', err);
        const errMsg =
          err instanceof Error ? err.message : 'Stream interrupted';
        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({ error: true, message: errMsg })}\n\n`,
          ),
        );
        controller.enqueue(encoder.encode('data: [DONE]\n\n'));
      } finally {
        controller.close();
      }
    },
  });
}

// ── Build a one-shot SSE stream (backward compatible, non-streaming) ──
function createOneShotStream(content: string): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(
        encoder.encode(`data: ${JSON.stringify({ content })}\n\n`),
      );
      controller.enqueue(encoder.encode('data: [DONE]\n\n'));
      controller.close();
    },
  });
}

export async function POST(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return createErrorSSEStream(401, 'Unauthorized — missing auth token');

    const session = await validateSession(token);
    if (!session)
      return createErrorSSEStream(401, 'Invalid or expired session');

    // RBAC: message:create (member+)
    const permCheck = requirePermission(session, 'message:create');
    if (!permCheck.allowed) return permCheck.response;

    // Rate limit: 30 requests per minute per user (configurable by admin)
    const rateCheck = checkRateLimit(`chat:${session.user.id}`);
    if (!rateCheck.allowed) {
      return createErrorSSEStream(
        429,
        `Rate limit exceeded. Try again in ${rateCheck.retryAfter || 60}s.`,
      );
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
        'Invalid messages format — expected array of { role: string, content: string }',
      );
    }

    const defaultModelStr = await getPlatformSetting('default_model');
    const defaultModel =
      defaultModelStr && isValidModel(defaultModelStr)
        ? defaultModelStr
        : 'openai/gpt-4o-mini';
    const model =
      requestedModel && isValidModel(requestedModel) ? requestedModel : defaultModel;

    // Check if real streaming is requested
    const { searchParams } = new URL(request.url);
    const wantStream = searchParams.get('stream') === 'true';

    // Atomic credit check + deduct (prevent race condition)
    const updatedUser = await db.user.updateMany({
      where: { id: session.user.id, credits: { gt: 0 } },
      data: { credits: { decrement: 1 } },
    });
    if (updatedUser.count === 0) {
      return createErrorSSEStream(
        402,
        'Insufficient credits — please upgrade your plan',
      );
    }

    // Log activity
    await db.activity.create({
      data: {
        userId: session.user.id,
        type: 'chat_message',
        description: `Sent an AI chat message using ${model}`,
      },
    });

    // Determine AI provider
    const openrouter = await isOpenRouterEnabled();
    const typedMessages =
      messages as Array<{
        role: 'user' | 'assistant' | 'system';
        content: string;
      }>;

    if (wantStream) {
      // ── Real token-by-token streaming ──
      try {
        let tokenIterable: AsyncIterable<string>;

        if (openrouter.enabled) {
          tokenIterable = await streamOpenRouter(
            model,
            messages,
            openrouter.apiKey,
            openrouter.siteUrl,
            openrouter.siteName,
          );
        } else {
          tokenIterable = await streamZaiSdk(model, typedMessages);
        }

        return new Response(createTokenStream(tokenIterable), {
          headers: SSE_HEADERS,
        });
      } catch (aiErr) {
        console.error('AI streaming provider error:', aiErr);
        return createErrorSSEStream(
          502,
          'AI service unavailable — please try again later',
        );
      }
    } else {
      // ── Non-streaming (one-shot, backward compatible) ──
      let content = '';

      try {
        if (openrouter.enabled) {
          content = await callOpenRouter(
            model,
            messages,
            openrouter.apiKey,
            openrouter.siteUrl,
            openrouter.siteName,
          );
        } else {
          content = await callZaiSdk(model, typedMessages);
        }
      } catch (aiErr) {
        console.error('AI provider error:', aiErr);
        return createErrorSSEStream(
          502,
          'AI service unavailable — please try again later',
        );
      }

      if (!content) {
        return createErrorSSEStream(502, 'AI returned an empty response');
      }

      return new Response(createOneShotStream(content), {
        headers: SSE_HEADERS,
      });
    }
  } catch (error) {
    console.error('AI Chat error:', error);
    return createErrorSSEStream(500, 'Failed to generate response');
  }
}

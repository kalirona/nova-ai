import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { checkRateLimit } from '@/lib/auth';
import { requirePermission } from '@/lib/permissions';
import { resolveModel, type ResolvedModel } from '@/lib/ai-infra/resolve-model';
import { validateRequestWithWorkspace } from '@/lib/workspace-scope';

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

// ── Direct provider call (OpenAI-compatible) using resolved credentials ──
async function callProvider(
  resolved: ResolvedModel,
  messages: Array<{ role: string; content: string }>,
  stream: boolean,
): Promise<Response | string> {
  const isAnthropic = resolved.providerType === 'anthropic';
  const isGemini = resolved.providerType === 'google-gemini';
  const baseUrl = resolved.baseUrl.replace(/\/+$/, '');

  let url = '';
  let headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  let body: Record<string, unknown>;

  if (isAnthropic) {
    url = `${baseUrl}/messages`;
    headers['x-api-key'] = resolved.apiKey;
    headers['anthropic-version'] = '2023-06-01';
    body = {
      model: resolved.modelId,
      max_tokens: 4096,
      messages: messages.map(m => ({ role: m.role, content: m.content })),
      stream,
    };
  } else if (isGemini) {
    // SECURITY: Pass API key in header, not URL (avoids logging in access/proxy logs)
    url = `${baseUrl}/models/${resolved.modelId}:streamGenerateContent?alt=sse`;
    headers['x-goog-api-key'] = resolved.apiKey;
    body = {
      contents: messages.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
      generationConfig: { maxOutputTokens: 4096 },
    };
  } else {
    // OpenAI-compatible (OpenAI, OpenRouter, Groq, Together, Fireworks, DeepSeek, xAI, Mistral, Ollama, LM Studio, Cerebras, Azure, custom)
    url = `${baseUrl}/chat/completions`;
    headers['Authorization'] = `Bearer ${resolved.apiKey}`;
    body = {
      model: resolved.modelId,
      messages,
      stream,
      max_tokens: 4096,
    };
  }

  const res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) });

  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    throw new Error(`Provider returned ${res.status}: ${errBody.slice(0, 200)}`);
  }

  if (!stream) {
    if (isAnthropic) {
      const data = await res.json();
      return data?.content?.[0]?.text || '';
    }
    const data = await res.json();
    return data?.choices?.[0]?.message?.content || '';
  }

  // For streaming, return the raw response and let the caller handle SSE parsing
  return res;
}

// ── Parse SSE stream from provider response into token strings ──
async function* parseProviderSSE(response: Response): AsyncGenerator<string> {
  if (!response.body) throw new Error('Streaming response has no body');
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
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
        } catch { /* skip malformed */ }
      }
    }
    if (buffer.trim()) {
      const trimmed = buffer.trim();
      if (trimmed.startsWith('data:') && trimmed.slice(5).trim() !== '[DONE]') {
        try {
          const parsed = JSON.parse(trimmed.slice(5).trim());
          const token = parsed?.choices?.[0]?.delta?.content;
          if (token) yield token;
        } catch { /* skip */ }
      }
    }
  } finally {
    reader.releaseLock();
  }
}

// ── Build SSE ReadableStream from async iterable of tokens ──
function createTokenStream(tokenIterable: AsyncIterable<string>): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const token of tokenIterable) {
          let content = '';
          if (typeof token === 'string') {
            content = token;
          } else if (token && typeof token === 'object') {
            const obj = token as { choices?: Array<{ delta?: { content?: string } }> };
            content = obj?.choices?.[0]?.delta?.content || '';
          }
          if (content) {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({ content })}\n\n`));
          }
        }
        controller.enqueue(encoder.encode('data: [DONE]\n\n'));
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : 'Stream interrupted';
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: true, message: errMsg })}\n\n`));
        controller.enqueue(encoder.encode('data: [DONE]\n\n'));
      } finally {
        controller.close();
      }
    },
  });
}

function createOneShotStream(content: string): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode(`data: ${JSON.stringify({ content })}\n\n`));
      controller.enqueue(encoder.encode('data: [DONE]\n\n'));
      controller.close();
    },
  });
}

export async function POST(request: NextRequest) {
  try {
    const v = await validateRequestWithWorkspace(request);
    if (!v.session) {
      // validateRequestWithWorkspace returns NextResponse, but we need SSE error
      const status = v.response.status;
      const msg = status === 403 ? 'No active workspace' : 'Unauthorized';
      return createErrorSSEStream(status, msg);
    }
    const session = v.session;

    const permCheck = requirePermission(session, 'message:create');
    if (!permCheck.allowed) return permCheck.response;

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
      return createErrorSSEStream(400, 'Invalid messages format');
    }

    // ── Resolve model via AI Gateway (capability-based routing) ──
    let resolved: ResolvedModel;
    try {
      resolved = await resolveModel({
        workspaceId: session.workspaceId,
        useCase: 'chat',
        requestedModel: requestedModel || undefined,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Model resolution failed';
      return createErrorSSEStream(503, msg);
    }

    const { searchParams } = new URL(request.url);
    const wantStream = searchParams.get('stream') === 'true';

    // Atomic credit check + deduct
    const updatedUser = await db.user.updateMany({
      where: { id: session.user.id, credits: { gt: 0 } },
      data: { credits: { decrement: 1 } },
    });
    if (updatedUser.count === 0) {
      return createErrorSSEStream(402, 'Insufficient credits');
    }

    await db.activity.create({
      data: {
        userId: session.user.id,
        workspaceId: session.workspaceId,
        type: 'chat_message',
        description: `AI chat via ${resolved.providerType}/${resolved.modelId} (${resolved.source})`,
      },
    });

    const typedMessages = messages as Array<{ role: 'user' | 'assistant' | 'system'; content: string }>;

    try {
      if (wantStream) {
        const result = await callProvider(resolved, typedMessages, true);
        if (typeof result === 'string') {
          return new Response(createOneShotStream(result), { headers: SSE_HEADERS });
        }
        return new Response(createTokenStream(parseProviderSSE(result)), { headers: SSE_HEADERS });
      } else {
        const content = await callProvider(resolved, typedMessages, false) as string;
        if (!content) {
          return createErrorSSEStream(502, 'AI returned an empty response');
        }
        return new Response(createOneShotStream(content), { headers: SSE_HEADERS });
      }
    } catch (aiErr) {
      return createErrorSSEStream(502, 'AI service unavailable — please try again later');
    }
  } catch (error) {
    return createErrorSSEStream(500, 'Failed to generate response');
  }
}

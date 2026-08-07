import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { validateSession } from '@/lib/auth';
import { USE_CASE_TO_CAPABILITY_FIELD } from '@/lib/ai-infra/capability-router';

/**
 * GET /api/ai-infra/models/available
 *
 * Creator-facing endpoint: returns ONLY enabled, verified models.
 * This is what the chat UI, agent creator, and model selector should use.
 *
 * Query params:
 *   ?capability=vision       — filter by model capability field
 *   ?useCase=chat            — filter by use case (maps to capability field)
 *   ?search=gpt-4            — search by modelId or modelName
 *
 * SECURITY: Never exposes API keys, provider secrets, internal routing,
 * provider priorities, raw provider IDs, or disabled models.
 */
export async function GET(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const capability = searchParams.get('capability');
    const useCase = searchParams.get('useCase');
    const search = searchParams.get('search')?.trim() || undefined;

    const where: Record<string, unknown> = {
      workspaceId: session.workspaceId,
      isEnabled: true,
      providerStatus: 'available',
    };

    // UseCase-based filtering: map useCase to the corresponding model capability field
    const resolvedCapability = useCase
      ? USE_CASE_TO_CAPABILITY_FIELD[useCase]
      : capability || undefined;

    if (resolvedCapability) {
      (where as Record<string, boolean>)[resolvedCapability] = true;
    }

    if (search) {
      where.OR = [
        { modelId: { contains: search } },
        { modelName: { contains: search } },
      ];
    }

    const models = await db.aiDiscoveredModel.findMany({
      where,
      orderBy: { modelName: 'asc' },
      select: {
        id: true,
        modelId: true,
        modelName: true,
        providerType: true,
        contextWindow: true,
        inputCost: true,
        outputCost: true,
        maxOutputTokens: true,
        visionSupport: true,
        functionCalling: true,
        reasoning: true,
        streaming: true,
        jsonSupport: true,
        imageSupport: true,
        videoSupport: true,
        audioSupport: true,
        embeddingSupport: true,
        isDefault: true,
        health: true,
        latencyMs: true,
        lastTestedAt: true,
      },
      take: 200,
    });

    const formatted = models.map((m) => ({
      id: m.modelId,
      name: m.modelName,
      provider: m.providerType,
      contextLength: m.contextWindow,
      capabilities: {
        vision: m.visionSupport,
        functionCalling: m.functionCalling,
        reasoning: m.reasoning,
        streaming: m.streaming,
        json: m.jsonSupport,
        image: m.imageSupport,
        video: m.videoSupport,
        audio: m.audioSupport,
        embedding: m.embeddingSupport,
      },
      isDefault: m.isDefault,
      health: m.health,
      latencyMs: m.latencyMs,
      lastTestedAt: m.lastTestedAt?.toISOString() || null,
      pricing: {
        input: m.inputCost > 0 ? `$${m.inputCost.toFixed(2)}/1M` : null,
        output: m.outputCost > 0 ? `$${m.outputCost.toFixed(2)}/1M` : null,
      },
    }));

    return NextResponse.json({ models: formatted });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

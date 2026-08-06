import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { validateSession } from '@/lib/auth';
import { requirePermission, logAuditEvent } from '@/lib/permissions';
import { USE_CASES } from '@/lib/ai-infra/providers';

const VALID_USE_CASES = USE_CASES.map(u => u.id);

export async function GET(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });
    const perm = requirePermission(session, 'settings:read');
    if (!perm.allowed) return perm.response;

    const defaults = await db.aiDefaultModel.findMany({ 
      where: { workspaceId: session.workspaceId } 
    });
    return NextResponse.json({ defaults });
  } catch (error) {
    console.error('Defaults GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });
    const perm = requirePermission(session, 'settings:update');
    if (!perm.allowed) return perm.response;

    const body = await request.json();
    const { useCase, providerId, modelId } = body;

    if (!useCase || !VALID_USE_CASES.includes(useCase)) {
      return NextResponse.json({ error: `Invalid use case. Must be one of: ${VALID_USE_CASES.join(', ')}` }, { status: 400 });
    }
    if (!modelId) {
      return NextResponse.json({ error: 'modelId is required' }, { status: 400 });
    }

    // Verify the model exists, is enabled, and belongs to this workspace
    const model = await db.aiDiscoveredModel.findFirst({
      where: { 
        workspaceId: session.workspaceId,
        modelId,
        isEnabled: true,
      },
    });

    if (!model) {
      return NextResponse.json(
        { error: 'Model not found, not enabled, or does not belong to this workspace. Only enabled models can be set as defaults.' },
        { status: 400 },
      );
    }

    // Get the previous default for this use case
    const previous = await db.aiDefaultModel.findUnique({
      where: { workspaceId_useCase: { workspaceId: session.workspaceId, useCase } },
    });

    // Upsert: exactly ONE default per use case
    const result = await db.aiDefaultModel.upsert({
      where: { workspaceId_useCase: { workspaceId: session.workspaceId, useCase } },
      create: { workspaceId: session.workspaceId, useCase, providerId: providerId || model.providerId, modelId },
      update: { providerId: providerId || model.providerId, modelId },
    });

    // Unset the previous default's isDefault flag on AiDiscoveredModel if different
    if (previous && previous.modelId !== modelId) {
      await db.aiDiscoveredModel.updateMany({
        where: { modelId: previous.modelId, isDefault: true, workspaceId: session.workspaceId },
        data: { isDefault: false },
      });
      // Set the new default's isDefault flag
      await db.aiDiscoveredModel.updateMany({
        where: { modelId, workspaceId: session.workspaceId },
        data: { isDefault: true },
      });
    } else if (!previous) {
      await db.aiDiscoveredModel.updateMany({
        where: { modelId, workspaceId: session.workspaceId },
        data: { isDefault: true },
      });
    }

    logAuditEvent({
      userId: session.user.id,
      workspaceId: session.workspaceId,
      action: 'ai_default_model:change',
      resource: 'ai_default_model',
      resourceId: result.id,
      details: `Changed default for "${useCase}": ${previous?.modelId || 'none'} → ${modelId}`,
      status: 'success',
    });

    return NextResponse.json({ default: result });
  } catch (error) {
    console.error('Defaults PUT error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { validateSession } from '@/lib/auth';

// Helper: mask API key, show only last 4 characters
function maskApiKey(key: string): string {
  if (!key || key.length <= 4) return '****';
  const prefix = key.slice(0, 3);
  const suffix = key.slice(-4);
  return `${prefix}...${suffix}`;
}

// Helper: format provider for response (never expose full API key)
function formatProvider(provider: {
  id: string;
  workspaceId: string;
  name: string;
  provider: string;
  apiKey: string;
  baseUrl: string;
  selectedModel: string;
  isActive: boolean;
  models: string;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: provider.id,
    workspaceId: provider.workspaceId,
    name: provider.name,
    provider: provider.provider,
    apiKey: maskApiKey(provider.apiKey),
    baseUrl: provider.baseUrl,
    selectedModel: provider.selectedModel,
    isActive: provider.isActive,
    models: provider.models,
    createdAt: provider.createdAt.toISOString(),
    updatedAt: provider.updatedAt.toISOString(),
  };
}

// Helper: extract session from request or return error response
async function getSession(request: NextRequest) {
  const token = request.headers.get('authorization')?.replace('Bearer ', '');
  if (!token) return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  const session = await validateSession(token);
  if (!session) return { error: NextResponse.json({ error: 'Invalid session' }, { status: 401 }) };
  return { session };
}

// GET - List all AI providers for the workspace
export async function GET(request: NextRequest) {
  try {
    const result = await getSession(request);
    if ('error' in result) return result.error;

    const providers = await db.aiProvider.findMany({
      where: { workspaceId: result.session.workspaceId },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ providers: providers.map(formatProvider) });
  } catch (error) {
    console.error('AI Providers GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST - Create a new AI provider
export async function POST(request: NextRequest) {
  try {
    const result = await getSession(request);
    if ('error' in result) return result.error;

    const body = await request.json();
    const { name, provider, apiKey, baseUrl } = body;

    if (!name || !provider || !apiKey) {
      return NextResponse.json(
        { error: 'name, provider, and apiKey are required' },
        { status: 400 },
      );
    }

    const created = await db.aiProvider.create({
      data: {
        workspaceId: result.session.workspaceId,
        name,
        provider,
        apiKey,
        baseUrl: baseUrl || '',
      },
    });

    return NextResponse.json({ provider: formatProvider(created) }, { status: 201 });
  } catch (error) {
    console.error('AI Providers POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// PUT - Update an AI provider
export async function PUT(request: NextRequest) {
  try {
    const result = await getSession(request);
    if ('error' in result) return result.error;

    const body = await request.json();
    const { id, name, provider, apiKey, baseUrl, selectedModel, isActive, models } = body;

    if (!id) {
      return NextResponse.json({ error: 'id is required' }, { status: 400 });
    }

    // Verify the provider belongs to this workspace
    const existing = await db.aiProvider.findUnique({ where: { id } });
    if (!existing || existing.workspaceId !== result.session.workspaceId) {
      return NextResponse.json({ error: 'Provider not found' }, { status: 404 });
    }

    // Build update data - if apiKey is empty string, keep the existing one
    const updateData: Record<string, unknown> = {};
    if (name !== undefined) updateData.name = name;
    if (provider !== undefined) updateData.provider = provider;
    if (apiKey !== undefined && apiKey !== '') updateData.apiKey = apiKey;
    if (baseUrl !== undefined) updateData.baseUrl = baseUrl;
    if (selectedModel !== undefined) updateData.selectedModel = selectedModel;
    if (models !== undefined) updateData.models = models;

    // If setting this provider as active, deactivate all others first
    if (isActive === true) {
      await db.aiProvider.updateMany({
        where: {
          workspaceId: result.session.workspaceId,
          id: { not: id },
        },
        data: { isActive: false },
      });
      updateData.isActive = true;
    } else if (isActive === false) {
      updateData.isActive = false;
    }

    const updated = await db.aiProvider.update({
      where: { id },
      data: updateData,
    });

    return NextResponse.json({ provider: formatProvider(updated) });
  } catch (error) {
    console.error('AI Providers PUT error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// DELETE - Delete an AI provider
export async function DELETE(request: NextRequest) {
  try {
    const result = await getSession(request);
    if ('error' in result) return result.error;

    const body = await request.json();
    const { id } = body;

    if (!id) {
      return NextResponse.json({ error: 'id is required' }, { status: 400 });
    }

    // Verify the provider belongs to this workspace
    const existing = await db.aiProvider.findUnique({ where: { id } });
    if (!existing || existing.workspaceId !== result.session.workspaceId) {
      return NextResponse.json({ error: 'Provider not found' }, { status: 404 });
    }

    await db.aiProvider.delete({ where: { id } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('AI Providers DELETE error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

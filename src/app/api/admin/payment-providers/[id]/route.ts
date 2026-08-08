import { NextRequest, NextResponse } from 'next/server';
import { validateSession } from '@/lib/auth';
import { hasPermission, logAuditEvent } from '@/lib/permissions';
import {
  getProviderConfig,
  updateProviderConfig,
  deleteProviderConfig,
} from '@/lib/payment-provider-service';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    if (!hasPermission(session.memberRole, 'billing:read')) {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
    }

    const { id } = await params;
    const config = await getProviderConfig(id);
    if (!config) {
      return NextResponse.json({ error: 'Provider config not found' }, { status: 404 });
    }

    return NextResponse.json({ provider: config });
  } catch (error) {
    console.error('Get payment provider error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    if (!hasPermission(session.memberRole, 'billing:update')) {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
    }

    const { id } = await params;
    const body = (await request.json()) as {
      displayName?: string;
      mode?: string;
      isActive?: boolean;
      isDefault?: boolean;
      credentials?: Record<string, string>;
      configMeta?: Record<string, unknown>;
      retryMaxAttempts?: number;
      retryBaseDelayMs?: number;
      retryMaxDelayMs?: number;
    };

    if (body.mode && !['sandbox', 'live'].includes(body.mode)) {
      return NextResponse.json({ error: 'Invalid mode. Must be sandbox or live.' }, { status: 400 });
    }

    // Validate retry config bounds (same as POST)
    if (body.retryMaxAttempts !== undefined && (body.retryMaxAttempts < 0 || body.retryMaxAttempts > 10)) {
      return NextResponse.json({ error: 'retryMaxAttempts must be between 0 and 10' }, { status: 400 });
    }
    if (body.retryBaseDelayMs !== undefined && (body.retryBaseDelayMs < 100 || body.retryBaseDelayMs > 60000)) {
      return NextResponse.json({ error: 'retryBaseDelayMs must be between 100 and 60000' }, { status: 400 });
    }
    if (body.retryMaxDelayMs !== undefined && (body.retryMaxDelayMs < 1000 || body.retryMaxDelayMs > 120000)) {
      return NextResponse.json({ error: 'retryMaxDelayMs must be between 1000 and 120000' }, { status: 400 });
    }

    // Validate input lengths
    if (body.displayName !== undefined && body.displayName.length > 255) {
      return NextResponse.json({ error: 'displayName must be 255 characters or fewer' }, { status: 400 });
    }
    if (body.credentials) {
      for (const [key, val] of Object.entries(body.credentials)) {
        if (val.length > 5000) {
          return NextResponse.json({ error: `Credential '${key}' exceeds 5000 characters` }, { status: 400 });
        }
      }
    }

    const updateData: Parameters<typeof updateProviderConfig>[1] = {};
    if (body.displayName !== undefined) updateData.displayName = body.displayName;
    if (body.mode !== undefined) updateData.mode = body.mode as 'sandbox' | 'live';
    if (body.isActive !== undefined) updateData.isActive = body.isActive;
    if (body.isDefault !== undefined) updateData.isDefault = body.isDefault;
    if (body.credentials !== undefined) updateData.credentials = body.credentials;
    if (body.configMeta !== undefined) updateData.configMeta = body.configMeta;
    if (body.retryMaxAttempts !== undefined) updateData.retryMaxAttempts = body.retryMaxAttempts;
    if (body.retryBaseDelayMs !== undefined) updateData.retryBaseDelayMs = body.retryBaseDelayMs;
    if (body.retryMaxDelayMs !== undefined) updateData.retryMaxDelayMs = body.retryMaxDelayMs;

    const config = await updateProviderConfig(id, updateData);

    await logAuditEvent({
      userId: session.user.id,
      workspaceId: session.workspaceId,
      action: 'payment_provider:updated',
      resource: 'payment_provider',
      resourceId: id,
      details: `Provider: ${config.provider}, Changes: ${Object.keys(updateData).join(', ')}`,
      status: 'success',
      ip: request.headers.get('x-forwarded-for') || undefined,
      userAgent: request.headers.get('user-agent') || undefined,
    });

    return NextResponse.json({ provider: config });
  } catch (error) {
    console.error('Update payment provider error:', error);
    const msg = error instanceof Error ? error.message : 'Internal server error';
    if (msg.includes('not found')) {
      return NextResponse.json({ error: 'Provider config not found' }, { status: 404 });
    }
    if (msg.includes('Missing required') || msg.includes('Invalid')) {
      return NextResponse.json({ error: msg }, { status: 400 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    if (!hasPermission(session.memberRole, 'billing:update')) {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
    }

    const { id } = await params;
    const existing = await getProviderConfig(id);
    if (!existing) {
      return NextResponse.json({ error: 'Provider config not found' }, { status: 404 });
    }

    await deleteProviderConfig(id);

    await logAuditEvent({
      userId: session.user.id,
      workspaceId: session.workspaceId,
      action: 'payment_provider:deleted',
      resource: 'payment_provider',
      resourceId: id,
      details: `Provider: ${existing.provider}, Mode: ${existing.mode}`,
      status: 'success',
      ip: request.headers.get('x-forwarded-for') || undefined,
      userAgent: request.headers.get('user-agent') || undefined,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete payment provider error:', error);
    const msg = error instanceof Error ? error.message : 'Internal server error';
    if (msg.includes('not found')) {
      return NextResponse.json({ error: 'Provider config not found' }, { status: 404 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

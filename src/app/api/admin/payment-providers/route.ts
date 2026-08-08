import { NextRequest, NextResponse } from 'next/server';
import { validateSession } from '@/lib/auth';
import { hasPermission, logAuditEvent } from '@/lib/permissions';
import { listProviderConfigs, createProviderConfig, PROVIDER_TYPES } from '@/lib/payment-provider-service';
import type { PaymentProviderType } from '@/lib/payment-provider-service';

export async function GET(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    if (!hasPermission(session.memberRole, 'billing:read')) {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
    }

    const configs = await listProviderConfigs();

    return NextResponse.json({
      providers: configs,
      providerTypes: PROVIDER_TYPES.map((p) => ({
        id: p.id,
        name: p.name,
        icon: p.icon,
        color: p.color,
        requiredFields: p.requiredFields.map((f) => ({
          key: f.key,
          label: f.label,
          type: f.type,
          placeholder: f.placeholder,
          helpText: f.helpText,
        })),
      })),
    });
  } catch (error) {
    console.error('List payment providers error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    if (!hasPermission(session.memberRole, 'billing:update')) {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
    }

    const body = (await request.json()) as {
      provider?: string;
      displayName?: string;
      mode?: string;
      credentials?: Record<string, string>;
      configMeta?: Record<string, unknown>;
      retryMaxAttempts?: number;
      retryBaseDelayMs?: number;
      retryMaxDelayMs?: number;
    };

    if (!body.provider || !body.credentials || typeof body.credentials !== 'object') {
      return NextResponse.json({
        error: 'Missing required fields: provider, credentials',
      }, { status: 400 });
    }

    const validProviders = new Set<string>(PROVIDER_TYPES.map((p) => p.id));
    if (!validProviders.has(body.provider)) {
      return NextResponse.json({
        error: `Invalid provider. Must be one of: ${Array.from(validProviders).join(', ')}`,
      }, { status: 400 });
    }

    if (body.mode && !['sandbox', 'live'].includes(body.mode)) {
      return NextResponse.json({ error: 'Invalid mode. Must be sandbox or live.' }, { status: 400 });
    }

    // Validate retry config bounds
    if (body.retryMaxAttempts !== undefined && (body.retryMaxAttempts < 0 || body.retryMaxAttempts > 10)) {
      return NextResponse.json({ error: 'retryMaxAttempts must be between 0 and 10' }, { status: 400 });
    }
    if (body.retryBaseDelayMs !== undefined && (body.retryBaseDelayMs < 100 || body.retryBaseDelayMs > 60000)) {
      return NextResponse.json({ error: 'retryBaseDelayMs must be between 100 and 60000' }, { status: 400 });
    }
    if (body.retryMaxDelayMs !== undefined && (body.retryMaxDelayMs < 1000 || body.retryMaxDelayMs > 120000)) {
      return NextResponse.json({ error: 'retryMaxDelayMs must be between 1000 and 120000' }, { status: 400 });
    }

    const config = await createProviderConfig({
      provider: body.provider as PaymentProviderType,
      displayName: body.displayName,
      mode: body.mode as 'sandbox' | 'live' | undefined,
      credentials: body.credentials,
      configMeta: body.configMeta,
      retryMaxAttempts: body.retryMaxAttempts,
      retryBaseDelayMs: body.retryBaseDelayMs,
      retryMaxDelayMs: body.retryMaxDelayMs,
    });

    await logAuditEvent({
      userId: session.user.id,
      workspaceId: session.workspaceId,
      action: 'payment_provider:created',
      resource: 'payment_provider',
      resourceId: config.id,
      details: `Provider: ${config.provider}, Mode: ${config.mode}, Name: ${config.displayName}`,
      status: 'success',
      ip: request.headers.get('x-forwarded-for') || undefined,
      userAgent: request.headers.get('user-agent') || undefined,
    });

    return NextResponse.json({ provider: config }, { status: 201 });
  } catch (error) {
    console.error('Create payment provider error:', error);
    const msg = error instanceof Error ? error.message : 'Internal server error';
    // Don't leak credential details
    if (msg.includes('Missing required fields') || msg.includes('Unknown provider') || msg.includes('Invalid')) {
      return NextResponse.json({ error: msg }, { status: 400 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

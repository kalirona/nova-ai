/**
 * BusinessHub AI — Payment Provider Service (Phase 3.3)
 *
 * Unified service for managing payment provider configurations.
 * Handles:
 *   - CRUD for PaymentProviderConfig
 *   - Encrypted credential storage/retrieval
 *   - Real connection testing against provider APIs
 *   - Provider resolution (get active/default provider)
 *   - Webhook signature verification for all 4 providers
 *   - Retry logic with exponential backoff
 *   - Webhook event deduplication and logging
 */

import { db } from '@/lib/db';
import { encrypt, decrypt, maskSecret, timingSafeEqualStr } from '@/lib/crypto';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type PaymentProviderType = 'stripe' | 'paypal' | 'lemon_squeezy' | 'paddle';
export type ProviderMode = 'sandbox' | 'live';

export const PROVIDER_TYPES: Array<{
  id: PaymentProviderType;
  name: string;
  icon: string;
  color: string;
  docsUrl: string;
  requiredFields: Array<{ key: string; label: string; type: 'secret' | 'text'; placeholder: string; helpText: string }>;
  webhookDocsUrl: string;
}> = [
  {
    id: 'stripe',
    name: 'Stripe',
    icon: 'stripe',
    color: '#635BFF',
    docsUrl: 'https://stripe.com/docs/api',
    webhookDocsUrl: 'https://stripe.com/docs/webhooks',
    requiredFields: [
      { key: 'secretKey', label: 'Secret Key', type: 'secret', placeholder: 'sk_test_... or sk_live_...', helpText: 'Found in Stripe Dashboard → Developers → API Keys' },
      { key: 'publishableKey', label: 'Publishable Key', type: 'text', placeholder: 'pk_test_... or pk_live_...', helpText: 'Safe to expose client-side' },
      { key: 'webhookSecret', label: 'Webhook Signing Secret', type: 'secret', placeholder: 'whsec_...', helpText: 'Created in Stripe Dashboard → Developers → Webhooks → Signing secret' },
    ],
  },
  {
    id: 'paypal',
    name: 'PayPal',
    icon: 'paypal',
    color: '#003087',
    docsUrl: 'https://developer.paypal.com/docs/api/',
    webhookDocsUrl: 'https://developer.paypal.com/docs/api/webhooks/v1/',
    requiredFields: [
      { key: 'clientId', label: 'Client ID', type: 'text', placeholder: 'AW...', helpText: 'Found in PayPal Developer Dashboard → Apps & Credentials' },
      { key: 'clientSecret', label: 'Client Secret', type: 'secret', placeholder: 'EL...', helpText: 'Found in PayPal Developer Dashboard → Apps & Credentials' },
      { key: 'webhookId', label: 'Webhook ID', type: 'text', placeholder: 'WH-...', helpText: 'Found in PayPal Developer Dashboard → Webhooks' },
    ],
  },
  {
    id: 'lemon_squeezy',
    name: 'Lemon Squeezy',
    icon: 'lemon',
    color: '#F5C542',
    docsUrl: 'https://docs.lemonsqueezy.com/api',
    webhookDocsUrl: 'https://docs.lemonsqueezy.com/help/webhooks',
    requiredFields: [
      { key: 'apiKey', label: 'API Key', type: 'secret', placeholder: 'lsq_...', helpText: 'Found in Lemon Squeezy → Settings → API → API Keys' },
      { key: 'webhookSecret', label: 'Webhook Signing Secret', type: 'secret', placeholder: 'Signing secret from webhook settings', helpText: 'Found in Lemon Squeezy → Settings → Webhooks → Signing secret' },
      { key: 'storeId', label: 'Store ID', type: 'text', placeholder: 'Store ID (from Lemon Squeezy URL)', helpText: 'Found in Lemon Squeezy → Stores → click store → ID in URL' },
    ],
  },
  {
    id: 'paddle',
    name: 'Paddle',
    icon: 'paddle',
    color: '#2D2D2D',
    docsUrl: 'https://developer.paddle.com/api-reference',
    webhookDocsUrl: 'https://developer.paddle.com/webhooks',
    requiredFields: [
      { key: 'apiKey', label: 'API Key', type: 'secret', placeholder: 'pdl_ntf...', helpText: 'Found in Paddle Dashboard → Developer Tools → Authentication' },
      { key: 'webhookSecret', label: 'Webhook Signing Secret', type: 'secret', placeholder: 'pdl_ntf...', helpText: 'Found in Paddle Dashboard → Developer Tools → Notifications → Webhook signing secret' },
    ],
  },
];

export interface ProviderCredentials {
  [key: string]: string;
}

export interface ConnectionTestResult {
  success: boolean;
  latencyMs: number;
  message: string;
  details?: Record<string, unknown>;
  timestamp: string;
}

export interface ProviderConfigSummary {
  id: string;
  provider: PaymentProviderType;
  displayName: string;
  mode: ProviderMode;
  isActive: boolean;
  isDefault: boolean;
  lastTestedAt: string | null;
  lastTestResult: ConnectionTestResult | null;
  lastError: string;
  consecutiveFailures: number;
  webhookEventCount: number;
  lastWebhookAt: string | null;
  maskedCredentials: ProviderCredentials;
  configMeta: Record<string, unknown>;
  retryMaxAttempts: number;
  retryBaseDelayMs: number;
  retryMaxDelayMs: number;
  createdAt: string;
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// Cache
// ---------------------------------------------------------------------------

const configCache = new Map<string, { data: ProviderConfigSummary[]; expiresAt: number }>();
const CACHE_TTL = 30_000; // 30s

function invalidateConfigCache() {
  configCache.clear();
}

// ---------------------------------------------------------------------------
// CRUD
// ---------------------------------------------------------------------------

export async function listProviderConfigs(): Promise<ProviderConfigSummary[]> {
  const cached = configCache.get('all');
  if (cached && cached.expiresAt > Date.now()) return cached.data;

  const configs = await db.paymentProviderConfig.findMany({
    orderBy: [{ provider: 'asc' }, { mode: 'asc' }],
  });

  const results = configs.map(toSummary);
  configCache.set('all', { data: results, expiresAt: Date.now() + CACHE_TTL });
  return results;
}

export async function getProviderConfig(id: string): Promise<ProviderConfigSummary | null> {
  const config = await db.paymentProviderConfig.findUnique({ where: { id } });
  return config ? toSummary(config) : null;
}

export async function getProviderConfigByProviderAndMode(
  provider: PaymentProviderType,
  mode: ProviderMode
): Promise<ProviderConfigSummary | null> {
  const config = await db.paymentProviderConfig.findUnique({
    where: { provider_mode: { provider, mode } },
  });
  return config ? toSummary(config) : null;
}

export async function createProviderConfig(data: {
  provider: PaymentProviderType;
  displayName?: string;
  mode?: ProviderMode;
  credentials: ProviderCredentials;
  configMeta?: Record<string, unknown>;
  retryMaxAttempts?: number;
  retryBaseDelayMs?: number;
  retryMaxDelayMs?: number;
}): Promise<ProviderConfigSummary> {
  // Validate required fields
  const providerDef = PROVIDER_TYPES.find((p) => p.id === data.provider);
  if (!providerDef) throw new Error(`Unknown provider: ${data.provider}`);

  const missingFields = providerDef.requiredFields
    .filter((f) => !data.credentials[f.key]?.trim())
    .map((f) => f.label);
  if (missingFields.length > 0) {
    throw new Error(`Missing required fields: ${missingFields.join(', ')}`);
  }

  const credentialsJson = JSON.stringify(data.credentials);
  const encrypted = encrypt(credentialsJson);

  const config = await db.paymentProviderConfig.create({
    data: {
      provider: data.provider,
      displayName: data.displayName || `${providerDef.name} (${data.mode || 'sandbox'})`,
      mode: data.mode || 'sandbox',
      credentialsEncrypted: encrypted,
      configMeta: JSON.stringify(data.configMeta || {}),
      retryMaxAttempts: data.retryMaxAttempts ?? 3,
      retryBaseDelayMs: data.retryBaseDelayMs ?? 1000,
      retryMaxDelayMs: data.retryMaxDelayMs ?? 30000,
    },
  });

  invalidateConfigCache();
  return toSummary(config);
}

export async function updateProviderConfig(
  id: string,
  data: {
    displayName?: string;
    mode?: ProviderMode;
    isActive?: boolean;
    isDefault?: boolean;
    credentials?: ProviderCredentials;
    configMeta?: Record<string, unknown>;
    retryMaxAttempts?: number;
    retryBaseDelayMs?: number;
    retryMaxDelayMs?: number;
  }
): Promise<ProviderConfigSummary> {
  const existing = await db.paymentProviderConfig.findUnique({ where: { id } });
  if (!existing) throw new Error('Provider config not found');

  const updateData: Record<string, unknown> = {};

  if (data.displayName !== undefined) updateData.displayName = data.displayName;
  if (data.mode !== undefined) updateData.mode = data.mode;
  if (data.isActive !== undefined) updateData.isActive = data.isActive;
  if (data.isDefault !== undefined) {
    // If setting as default, unset all other defaults atomically
    if (data.isDefault) {
      await db.$transaction([
        db.paymentProviderConfig.updateMany({
          where: { isDefault: true, id: { not: id } },
          data: { isDefault: false },
        }),
        db.paymentProviderConfig.update({
          where: { id },
          data: { isDefault: true },
        }),
 ]);
    } else {
      updateData.isDefault = false;
    }
  }
  if (data.configMeta !== undefined) updateData.configMeta = JSON.stringify(data.configMeta);
  if (data.retryMaxAttempts !== undefined) updateData.retryMaxAttempts = data.retryMaxAttempts;
  if (data.retryBaseDelayMs !== undefined) updateData.retryBaseDelayMs = data.retryBaseDelayMs;
  if (data.retryMaxDelayMs !== undefined) updateData.retryMaxDelayMs = data.retryMaxDelayMs;

  // Handle credential update (encrypt new, keep old if not provided)
  if (data.credentials) {
    const providerDef = PROVIDER_TYPES.find((p) => p.id === existing.provider);
    if (providerDef) {
      const missingFields = providerDef.requiredFields
        .filter((f) => !data.credentials?.[f.key]?.trim())
        .map((f) => f.label);
      if (missingFields.length > 0) {
        throw new Error(`Missing required fields: ${missingFields.join(', ')}`);
      }
    }
    updateData.credentialsEncrypted = encrypt(JSON.stringify(data.credentials));
  }

  const updated = await db.paymentProviderConfig.update({
    where: { id },
    data: updateData,
  });

  invalidateConfigCache();
  return toSummary(updated);
}

export async function deleteProviderConfig(id: string): Promise<void> {
  const existing = await db.paymentProviderConfig.findUnique({ where: { id } });
  if (!existing) throw new Error('Provider config not found');

  await db.paymentProviderConfig.delete({ where: { id } });
  invalidateConfigCache();
}

// ---------------------------------------------------------------------------
// Credential decryption
// ---------------------------------------------------------------------------

export async function decryptCredentials(id: string): Promise<ProviderCredentials> {
  const config = await db.paymentProviderConfig.findUnique({ where: { id } });
  if (!config) throw new Error('Provider config not found');
  if (!config.credentialsEncrypted) throw new Error('No credentials stored');

  try {
    const json = decrypt(config.credentialsEncrypted);
    return JSON.parse(json) as ProviderCredentials;
  } catch (err) {
    throw new Error('Failed to decrypt credentials');
  }
}

// ---------------------------------------------------------------------------
// Active / Default provider resolution
// ---------------------------------------------------------------------------

export async function getActiveProviders(): Promise<ProviderConfigSummary[]> {
  const all = await listProviderConfigs();
  return all.filter((c) => c.isActive);
}

export async function getDefaultProvider(): Promise<ProviderConfigSummary | null> {
  const all = await listProviderConfigs();
  return all.find((c) => c.isDefault && c.isActive) || null;
}

export async function getProviderForCheckout(): Promise<ProviderConfigSummary | null> {
  // 1. Try default active provider
  const def = await getDefaultProvider();
  if (def) return def;

  // 2. Try first active provider in preference order
  const active = await getActiveProviders();
  const preference: PaymentProviderType[] = ['stripe', 'lemon_squeezy', 'paddle', 'paypal'];
  for (const p of preference) {
    const found = active.find((a) => a.provider === p);
    if (found) return found;
  }

  return null;
}

// ---------------------------------------------------------------------------
// Connection Testing — Real API calls
// ---------------------------------------------------------------------------

export async function testConnection(id: string): Promise<ConnectionTestResult> {
  const config = await db.paymentProviderConfig.findUnique({ where: { id } });
  if (!config) throw new Error('Provider config not found');

  if (!config.credentialsEncrypted) {
    const result: ConnectionTestResult = {
      success: false,
      latencyMs: 0,
      message: 'No credentials configured',
      timestamp: new Date().toISOString(),
    };
    await saveTestResult(id, result);
    return result;
  }

  let credentials: ProviderCredentials;
  try {
    const json = decrypt(config.credentialsEncrypted);
    credentials = JSON.parse(json) as ProviderCredentials;
  } catch {
    const result: ConnectionTestResult = {
      success: false,
      latencyMs: 0,
      message: 'Failed to decrypt credentials. They may have been encrypted with a different key.',
      timestamp: new Date().toISOString(),
    };
    await saveTestResult(id, result, 'Decryption failed');
    return result;
  }

  const start = Date.now();
  let result: ConnectionTestResult;

  try {
    switch (config.provider) {
      case 'stripe':
        result = await testStripeConnection(credentials, config.mode as ProviderMode);
        break;
      case 'paypal':
        result = await testPayPalConnection(credentials, config.mode as ProviderMode);
        break;
      case 'lemon_squeezy':
        result = await testLemonSqueezyConnection(credentials, config.mode as ProviderMode);
        break;
      case 'paddle':
        result = await testPaddleConnection(credentials, config.mode as ProviderMode);
        break;
      default:
        result = {
          success: false,
          latencyMs: 0,
          message: `Unknown provider: ${config.provider}`,
          timestamp: new Date().toISOString(),
        };
    }
  } catch (err) {
    const latency = Date.now() - start;
    result = {
      success: false,
      latencyMs: latency,
      message: err instanceof Error ? err.message : 'Connection test failed',
      timestamp: new Date().toISOString(),
    };
  }

  result.latencyMs = Date.now() - start;
  await saveTestResult(id, result, result.success ? undefined : result.message);
  return result;
}

async function saveTestResult(id: string, result: ConnectionTestResult, error?: string) {
  await db.paymentProviderConfig.update({
    where: { id },
    data: {
      lastTestedAt: new Date(),
      lastTestResult: JSON.stringify(result),
      lastError: error || '',
      consecutiveFailures: result.success ? 0 : { increment: 1 },
    },
  }).catch(() => {});
}

// ---- Stripe ----
async function testStripeConnection(creds: ProviderCredentials, mode: ProviderMode): Promise<ConnectionTestResult> {
  const baseUrl = 'https://api.stripe.com'; // Stripe uses same URL for test/live; differentiated by API key prefix
  const auth = Buffer.from(`${creds.secretKey}:`).toString('base64');

  const res = await fetch(`${baseUrl}/v1/balance`, {
    method: 'GET',
    headers: { Authorization: `Basic ${auth}` },
  });

  if (res.status === 401) {
    return { success: false, latencyMs: 0, message: 'Authentication failed. Check your Secret Key.', details: { status: res.status }, timestamp: new Date().toISOString() };
  }

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    console.error(`[Stripe Test] API error ${res.status}: ${body.slice(0, 500)}`);
    return {
      success: false,
      latencyMs: 0,
      message: `Stripe API returned error ${res.status}. Check your credentials and try again.`,
      details: { status: res.status },
      timestamp: new Date().toISOString(),
    };
  }

  const balance = (await res.json()) as { available?: Array<{ amount: number; currency: string }> };
  const available = balance.available?.[0];

  return {
    success: true,
    latencyMs: 0,
    message: `Connected. Mode: ${mode}. Balance: ${available ? `$${(available.amount / 100).toFixed(2)} ${available.currency.toUpperCase()}` : 'no balance data'}`,
    details: { mode, balance: available },
    timestamp: new Date().toISOString(),
  };
}

// ---- PayPal ----
async function testPayPalConnection(creds: ProviderCredentials, mode: ProviderMode): Promise<ConnectionTestResult> {
  const baseUrl = mode === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com';
  const auth = Buffer.from(`${creds.clientId}:${creds.clientSecret}`).toString('base64');

  const res = await fetch(`${baseUrl}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });

  if (res.status === 401) {
    return { success: false, latencyMs: 0, message: 'Authentication failed. Check Client ID and Secret.', timestamp: new Date().toISOString() };
  }

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    console.error(`[PayPal Test] API error ${res.status}: ${body.slice(0, 500)}`);
    return {
      success: false,
      latencyMs: 0,
      message: `PayPal API returned error ${res.status}. Check your credentials and try again.`,
      details: { status: res.status },
      timestamp: new Date().toISOString(),
    };
  }

  const token = (await res.json()) as { app_id?: string; scope?: string };

  return {
    success: true,
    latencyMs: 0,
    message: `Connected. Mode: ${mode}. App ID: ${token.app_id || 'N/A'}. Scopes: ${(token.scope || '').split(' ').length} granted.`,
    details: { mode, appId: token.app_id, scopeCount: token.scope?.split(' ').length || 0 },
    timestamp: new Date().toISOString(),
  };
}

// ---- Lemon Squeezy ----
async function testLemonSqueezyConnection(creds: ProviderCredentials, mode: ProviderMode): Promise<ConnectionTestResult> {
  const baseUrl = 'https://api.lemonsqueezy.com/v1';

  const res = await fetch(`${baseUrl}/stores`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${creds.apiKey}`,
      Accept: 'application/json',
    },
  });

  if (res.status === 401) {
    return { success: false, latencyMs: 0, message: 'Authentication failed. Check your API Key.', timestamp: new Date().toISOString() };
  }

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    console.error(`[Lemon Squeezy Test] API error ${res.status}: ${body.slice(0, 500)}`);
    return {
      success: false,
      latencyMs: 0,
      message: `Lemon Squeezy API returned error ${res.status}. Check your credentials and try again.`,
      details: { status: res.status },
      timestamp: new Date().toISOString(),
    };
  }

  const data = (await res.json()) as { meta?: { store_count?: number } };

  return {
    success: true,
    latencyMs: 0,
    message: `Connected. Stores: ${data.meta?.store_count || 0}. Mode: ${mode}.`,
    details: { mode, storeCount: data.meta?.store_count },
    timestamp: new Date().toISOString(),
  };
}

// ---- Paddle ----
async function testPaddleConnection(creds: ProviderCredentials, mode: ProviderMode): Promise<ConnectionTestResult> {
  const baseUrl = mode === 'live'
    ? 'https://api.paddle.com'
    : 'https://sandbox-api.paddle.com';

  const res = await fetch(`${baseUrl}/products`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${creds.apiKey}`,
    },
  });

  if (res.status === 401) {
    return { success: false, latencyMs: 0, message: 'Authentication failed. Check your API Key.', timestamp: new Date().toISOString() };
  }

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    console.error(`[Paddle Test] API error ${res.status}: ${body.slice(0, 500)}`);
    return {
      success: false,
      latencyMs: 0,
      message: `Paddle API returned error ${res.status}. Check your credentials and try again.`,
      details: { status: res.status },
      timestamp: new Date().toISOString(),
    };
  }

  const data = (await res.json()) as { meta?: { total?: number; has_more?: boolean } };

  return {
    success: true,
    latencyMs: 0,
    message: `Connected. Products: ${data.meta?.total || 0}. Mode: ${mode}.`,
    details: { mode, productCount: data.meta?.total },
    timestamp: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Webhook Verification — Real signature verification
// ---------------------------------------------------------------------------

export interface WebhookVerificationResult {
  valid: boolean;
  eventType: string;
  providerEventId: string;
  rawBody: string;
  error?: string;
}

export async function verifyWebhook(
  provider: PaymentProviderType,
  body: string,
  headers: Record<string, string>
): Promise<WebhookVerificationResult> {
  // Find active config for this provider
  const configs = await getActiveProviders();
  const config = configs.find((c) => c.provider === provider);
  if (!config) {
    return {
      valid: false,
      eventType: '',
      providerEventId: '',
      rawBody: body,
      error: `No active ${provider} provider configured`,
    };
  }

  const creds = await decryptCredentials(config.id);

  try {
    switch (provider) {
      case 'stripe':
        return await verifyStripeWebhook(body, headers, creds);
      case 'paypal':
        return await verifyPayPalWebhook(body, headers, creds);
      case 'lemon_squeezy':
        return await verifyLemonSqueezyWebhook(body, headers, creds);
      case 'paddle':
        return await verifyPaddleWebhook(body, headers, creds);
      default:
        return { valid: false, eventType: '', providerEventId: '', rawBody: body, error: `Unknown provider: ${provider}` };
    }
  } catch (err) {
    return {
      valid: false,
      eventType: '',
      providerEventId: '',
      rawBody: body,
      error: err instanceof Error ? err.message : 'Verification failed',
    };
  }
}

// ---- Stripe Webhook Verification ----
async function verifyStripeWebhook(
  body: string,
  headers: Record<string, string>,
  creds: ProviderCredentials
): Promise<WebhookVerificationResult> {
  const sig = headers['stripe-signature'];
  if (!sig) {
    return { valid: false, eventType: '', providerEventId: '', rawBody: body, error: 'Missing stripe-signature header' };
  }

  const { createHmac } = await import('crypto');
  const webhookSecret = creds.webhookSecret;
  if (!webhookSecret) {
    return { valid: false, eventType: '', providerEventId: '', rawBody: body, error: 'Webhook secret not configured' };
  }

  // Parse Stripe signature header: t=...,v1=...
  const elements = sig.split(',');
  let timestamp = '';
  let signature = '';
  for (const el of elements) {
    const [key, val] = el.split('=');
    if (key === 't') timestamp = val;
    if (key === 'v1') signature = val;
  }

  if (!timestamp || !signature) {
    return { valid: false, eventType: '', providerEventId: '', rawBody: body, error: 'Malformed stripe-signature header' };
  }

  // Check timestamp freshness (5 minutes)
  const tsNum = parseInt(timestamp, 10);
  if (Math.abs(Date.now() / 1000 - tsNum) > 300) {
    return { valid: false, eventType: '', providerEventId: '', rawBody: body, error: 'Webhook timestamp too old ( > 5 minutes)' };
  }

  // Compute expected signature
  const signedPayload = `${timestamp}.${body}`;
  const expectedSig = createHmac('sha256', webhookSecret).update(signedPayload).digest('hex');

  if (!timingSafeEqualStr(signature, expectedSig)) {
    return { valid: false, eventType: '', providerEventId: '', rawBody: body, error: 'Signature mismatch' };
  }

  // Parse body
  const parsed = JSON.parse(body) as { id: string; type: string };
  return {
    valid: true,
    eventType: parsed.type,
    providerEventId: parsed.id,
    rawBody: body,
  };
}

// ---- PayPal Webhook Verification ----
async function verifyPayPalWebhook(
  body: string,
  headers: Record<string, string>,
  creds: ProviderCredentials
): Promise<WebhookVerificationResult> {
  // PayPal requires a server-side verification call
  const mode = headers['paypal-transmission-sig'] ? 'live' : 'sandbox';
  const baseUrl = mode === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com';

  // Get access token first
  const auth = Buffer.from(`${creds.clientId}:${creds.clientSecret}`).toString('base64');
  const tokenRes = await fetch(`${baseUrl}/v1/oauth2/token`, {
    method: 'POST',
    headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=client_credentials',
  });

  if (!tokenRes.ok) {
    return { valid: false, eventType: '', providerEventId: '', rawBody: body, error: 'Failed to get PayPal access token for verification' };
  }

  const tokenData = (await tokenRes.json()) as { access_token: string };

  // Verify webhook
  const verifyRes = await fetch(`${baseUrl}/v1/notifications/verify-webhook-signature`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenData.access_token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      auth_algo: headers['paypal-auth-algo'],
      cert_url: headers['paypal-cert-url'],
      transmission_id: headers['paypal-transmission-id'],
      transmission_sig: headers['paypal-transmission-sig'],
      transmission_time: headers['paypal-transmission-time'],
      webhook_id: creds.webhookId,
      webhook_event: JSON.parse(body),
    }),
  });

  if (!verifyRes.ok) {
    return { valid: false, eventType: '', providerEventId: '', rawBody: body, error: 'PayPal webhook verification API call failed' };
  }

  const verifyData = (await verifyRes.json()) as { verification_status: string };
  if (verifyData.verification_status !== 'SUCCESS') {
    return { valid: false, eventType: '', providerEventId: '', rawBody: body, error: `PayPal verification status: ${verifyData.verification_status}` };
  }

  const parsed = JSON.parse(body) as { id: string; event_type: string };
  return {
    valid: true,
    eventType: parsed.event_type,
    providerEventId: parsed.id,
    rawBody: body,
  };
}

// ---- Lemon Squeezy Webhook Verification ----
async function verifyLemonSqueezyWebhook(
  body: string,
  headers: Record<string, string>,
  creds: ProviderCredentials
): Promise<WebhookVerificationResult> {
  const xSignature = headers['x-signature'];
  if (!xSignature) {
    return { valid: false, eventType: '', providerEventId: '', rawBody: body, error: 'Missing x-signature header' };
  }

  const { createHmac } = await import('crypto');
  const webhookSecret = creds.webhookSecret;
  if (!webhookSecret) {
    return { valid: false, eventType: '', providerEventId: '', rawBody: body, error: 'Webhook secret not configured' };
  }

  const expectedSig = createHmac('sha256', webhookSecret).update(body).digest('hex');

  if (!timingSafeEqualStr(xSignature, expectedSig)) {
    return { valid: false, eventType: '', providerEventId: '', rawBody: body, error: 'Signature mismatch' };
  }

  const parsed = JSON.parse(body) as { meta?: { event_name?: string; webhook_id?: string } };
  return {
    valid: true,
    eventType: parsed.meta?.event_name || 'unknown',
    providerEventId: parsed.meta?.webhook_id || '',
    rawBody: body,
  };
}

// ---- Paddle Webhook Verification ----
async function verifyPaddleWebhook(
  body: string,
  headers: Record<string, string>,
  creds: ProviderCredentials
): Promise<WebhookVerificationResult> {
  const pSignature = headers['paddle-signature'];
  if (!pSignature) {
    return { valid: false, eventType: '', providerEventId: '', rawBody: body, error: 'Missing paddle-signature header' };
  }

  const { createHmac } = await import('crypto');
  const webhookSecret = creds.webhookSecret;
  if (!webhookSecret) {
    return { valid: false, eventType: '', providerEventId: '', rawBody: body, error: 'Webhook secret not configured' };
  }

  // Paddle signature format: ts=timestamp;h1=hash
  let timestamp = '';
  let hash = '';
  for (const part of pSignature.split(';')) {
    const [key, val] = part.split('=');
    if (key === 'ts') timestamp = val;
    if (key === 'h1') hash = val;
  }

  if (!timestamp || !hash) {
    return { valid: false, eventType: '', providerEventId: '', rawBody: body, error: 'Malformed paddle-signature header' };
  }

  // Check timestamp freshness (5 minutes)
  const tsNum = parseInt(timestamp, 10);
  if (Math.abs(Date.now() / 1000 - tsNum) > 300) {
    return { valid: false, eventType: '', providerEventId: '', rawBody: body, error: 'Webhook timestamp too old (> 5 minutes)' };
  }

  const signedPayload = `${timestamp}:${body}`;
  const expectedHash = createHmac('sha256', webhookSecret).update(signedPayload).digest('hex');

  if (!timingSafeEqualStr(hash, expectedHash)) {
    return { valid: false, eventType: '', providerEventId: '', rawBody: body, error: 'Signature mismatch' };
  }

  const parsed = JSON.parse(body) as { event_id: string; event_type: string };
  return {
    valid: true,
    eventType: parsed.event_type,
    providerEventId: parsed.event_id,
    rawBody: body,
  };
}

// ---------------------------------------------------------------------------
// Retry with exponential backoff
// ---------------------------------------------------------------------------

export async function withRetry<T>(
  fn: () => Promise<T>,
  config: { maxAttempts: number; baseDelayMs: number; maxDelayMs: number },
  onError?: (attempt: number, error: Error) => void
): Promise<T> {
  let lastError: Error | undefined;

  for (let attempt = 1; attempt <= config.maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      onError?.(attempt, lastError);

      if (attempt < config.maxAttempts) {
        const delay = Math.min(
          config.baseDelayMs * Math.pow(2, attempt - 1) + Math.random() * 500, // jitter
          config.maxDelayMs
        );
        await new Promise((r) => setTimeout(r, delay));
      }
    }
  }

  throw lastError || new Error('All retry attempts failed');
}

// ---------------------------------------------------------------------------
// Webhook Event Logging
// ---------------------------------------------------------------------------

export async function logWebhookEvent(data: {
  provider: PaymentProviderType;
  providerEventId: string;
  eventType: string;
  status: 'received' | 'processed' | 'failed' | 'skipped';
  payload: string;
  signature?: string;
  processingNote?: string;
  ip?: string;
  processingMs?: number;
  providerConfigId?: string;
}): Promise<string> {
  // Dedup: check if this event was already processed (unique constraint: provider + providerEventId)
  if (data.providerEventId) {
    const existing = await db.webhookEvent.findFirst({
      where: {
        provider: data.provider,
        providerEventId: data.providerEventId,
      },
    });
    if (existing) {
      return existing.id; // Already logged, return existing ID
    }
  }

  try {
    const event = await db.webhookEvent.create({
    data: {
      provider: data.provider,
      providerEventId: data.providerEventId,
      eventType: data.eventType,
      status: data.status,
      payload: data.payload.slice(0, 100_000), // Cap payload size
      signature: data.signature?.slice(0, 2000),
      processingNote: data.processingNote?.slice(0, 2000),
      ip: data.ip?.slice(0, 45),
      processingMs: data.processingMs,
      providerConfigId: data.providerConfigId,
    },
  });

  // Update provider config webhook counters
  if (data.providerConfigId) {
    await db.paymentProviderConfig.update({
      where: { id: data.providerConfigId },
      data: {
        webhookEventCount: { increment: 1 },
        lastWebhookAt: new Date(),
      },
    }).catch(() => {});
  }

  return event.id;
  } catch (err) {
    // Unique constraint violation — event already exists (race condition dedup)
    if (err instanceof Error && err.message.includes('Unique constraint')) {
      const existing = await db.webhookEvent.findFirst({
        where: { provider: data.provider, providerEventId: data.providerEventId },
      });
      return existing?.id || '';
    }
    throw err;
  }
}

export async function updateWebhookEventStatus(
  id: string,
  status: 'received' | 'processed' | 'failed' | 'skipped',
  processingNote?: string,
  processingMs?: number
): Promise<void> {
  await db.webhookEvent.update({
    where: { id },
    data: {
      status,
      processingNote: processingNote?.slice(0, 2000),
      processingMs,
    },
  });
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function toSummary(config: {
  id: string;
  provider: string;
  displayName: string;
  mode: string;
  isActive: boolean;
  isDefault: boolean;
  credentialsEncrypted: string;
  configMeta: string;
  lastTestedAt: Date | null;
  lastTestResult: string;
  lastError: string;
  consecutiveFailures: number;
  webhookEventCount: number;
  lastWebhookAt: Date | null;
  retryMaxAttempts: number;
  retryBaseDelayMs: number;
  retryMaxDelayMs: number;
  createdAt: Date;
  updatedAt: Date;
}): ProviderConfigSummary {
  // Extract masked credentials
  let maskedCredentials: ProviderCredentials = {};
  try {
    if (config.credentialsEncrypted) {
      const json = decrypt(config.credentialsEncrypted);
      const creds = JSON.parse(json) as ProviderCredentials;
      // Mask all secret values
      for (const [k, v] of Object.entries(creds)) {
        maskedCredentials[k] = maskSecret(String(v), 6);
      }
    }
  } catch {
    // If decryption fails, show empty
  }

  let lastTestResult: ConnectionTestResult | null = null;
  try {
    if (config.lastTestResult) {
      lastTestResult = JSON.parse(config.lastTestResult) as ConnectionTestResult;
    }
  } catch {
    // ignore
  }

  let configMeta: Record<string, unknown> = {};
  try {
    if (config.configMeta) {
      configMeta = JSON.parse(config.configMeta) as Record<string, unknown>;
    }
  } catch {
    // ignore
  }

  return {
    id: config.id,
    provider: config.provider as PaymentProviderType,
    displayName: config.displayName,
    mode: config.mode as ProviderMode,
    isActive: config.isActive,
    isDefault: config.isDefault,
    lastTestedAt: config.lastTestedAt?.toISOString() || null,
    lastTestResult,
    lastError: config.lastError,
    consecutiveFailures: config.consecutiveFailures,
    webhookEventCount: config.webhookEventCount,
    lastWebhookAt: config.lastWebhookAt?.toISOString() || null,
    maskedCredentials,
    configMeta,
    retryMaxAttempts: config.retryMaxAttempts,
    retryBaseDelayMs: config.retryBaseDelayMs,
    retryMaxDelayMs: config.retryMaxDelayMs,
    createdAt: config.createdAt.toISOString(),
    updatedAt: config.updatedAt.toISOString(),
  };
}

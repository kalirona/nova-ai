import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { validateSession } from '@/lib/auth';

// Helper: require owner or admin role (checks workspace member role, not global user role)
function requireAdmin(session: { memberRole: string }) {
  if (!['owner', 'admin'].includes(session.memberRole)) {
    return false;
  }
  return true;
}

// Keys the admin is allowed to manage
const ALLOWED_KEYS = [
  // AI Provider
  'ai_provider',
  'openrouter_api_key',
  'openrouter_site_url',
  'openrouter_site_name',
  'default_model',
  // Registration & Users
  'credits_per_signup',
  'registration_enabled',
  // Rate Limiting
  'rate_limit_chat',
  'rate_limit_widget',
  'rate_limit_api',
  // Branding
  'platform_name',
  'platform_tagline',
  'platform_logo',
  // Email / SMTP
  'email_smtp_host',
  'email_smtp_port',
  'email_smtp_user',
  'email_smtp_pass',
  'email_from_name',
  'email_from_email',
  // Security
  'security_session_ttl',
  'security_password_min_length',
  'security_require_email_verification',
  // Maintenance
  'maintenance_mode',
  'maintenance_message',
  // Storage
  'storage_max_file_size',
  'storage_allowed_types',
  'storage_quota_free',
  'storage_quota_pro',
  'storage_quota_business',
] as const;

type SettingKey = (typeof ALLOWED_KEYS)[number];

function isValidKey(key: string): key is SettingKey {
  return (ALLOWED_KEYS as readonly string[]).includes(key);
}

// GET: fetch all platform settings (admin only)
export async function GET(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });
    if (!requireAdmin(session)) return NextResponse.json({ error: 'Forbidden — admin only' }, { status: 403 });

    const settings = await db.platformSetting.findMany();
    const map: Record<string, string> = {};
    for (const s of settings) {
      // Mask sensitive keys for GET response
      if (s.key === 'openrouter_api_key') {
        map[s.key] = s.value ? '••••••••' + s.value.slice(-4) : '';
      } else if (s.key === 'email_smtp_pass') {
        map[s.key] = s.value ? '••••••••' + s.value.slice(-4) : '';
      } else {
        map[s.key] = s.value;
      }
    }
    return NextResponse.json(map);
  } catch (error) {
    console.error('Admin settings GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// PUT: upsert platform settings (admin only)
export async function PUT(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });
    if (!requireAdmin(session)) return NextResponse.json({ error: 'Forbidden — admin only' }, { status: 403 });

    const body = await request.json();
    const updates: Array<{ key: string; value: string }> = [];

    for (const [key, value] of Object.entries(body)) {
      if (!isValidKey(key)) continue;
      // For sensitive keys: if value is masked, don't update
      if ((key === 'openrouter_api_key' || key === 'email_smtp_pass') && typeof value === 'string' && value.includes('••••')) continue;
      updates.push({ key, value: String(value ?? '') });
    }

    if (updates.length === 0) {
      return NextResponse.json({ error: 'No valid settings provided' }, { status: 400 });
    }

    for (const { key, value } of updates) {
      await db.platformSetting.upsert({
        where: { key },
        update: { value },
        create: { key, value },
      });
    }

    return NextResponse.json({ success: true, updated: updates.length });
  } catch (error) {
    console.error('Admin settings PUT error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

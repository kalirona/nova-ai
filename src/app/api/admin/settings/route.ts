import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { validateSession } from '@/lib/auth';

// Helper: require owner or admin role
function requireAdmin(session: { user: { role: string } }) {
  if (!['owner', 'admin'].includes(session.user.role)) {
    return false;
  }
  return true;
}

// Keys the admin is allowed to manage
const ALLOWED_KEYS = [
  'ai_provider',            // 'zai_sdk' | 'openrouter'
  'openrouter_api_key',     // OpenRouter API key
  'openrouter_site_url',    // Optional: for rankings on openrouter.ai
  'openrouter_site_name',   // Optional: for rankings on openrouter.ai
  'default_model',          // Default AI model for new agents
  'credits_per_signup',     // Credits given to new users
  'registration_enabled',   // Allow new registrations (true/false)
  'maintenance_mode',       // Put platform in maintenance (true/false)
  'platform_name',          // Custom platform name
  'platform_tagline',       // Custom tagline
  'rate_limit_chat',        // Chat rate limit per minute
  'rate_limit_widget',      // Widget rate limit per minute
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
      // For API key: if value is masked, don't update
      if (key === 'openrouter_api_key' && typeof value === 'string' && value.includes('••••')) continue;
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

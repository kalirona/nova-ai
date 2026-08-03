import { NextRequest, NextResponse } from 'next/server';
import { registerUser, checkRateLimit } from '@/lib/auth';
import { getPlatformSetting } from '@/lib/platform-settings';

const MAX_BODY_SIZE = 10_240; // 10 KB limit for register body

export async function POST(request: NextRequest) {
  try {
    // Reject non-JSON content types
    const ct = request.headers.get('content-type');
    if (!ct || !ct.includes('application/json')) {
      return NextResponse.json({ error: 'Content-Type must be application/json' }, { status: 415 });
    }

    // Check if registration is enabled
    const registrationEnabled = await getPlatformSetting('registration_enabled');
    if (registrationEnabled === 'false') {
      return NextResponse.json(
        { error: 'Registration is currently disabled. Please contact the administrator.' },
        { status: 403 }
      );
    }

    // Rate limiting by IP
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
               request.headers.get('x-real-ip') || 'unknown';
    const rateCheck = checkRateLimit(`register:${ip}`);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: 'Too many registration attempts. Please try again later.' },
        {
          status: 429,
          headers: { 'Retry-After': String(rateCheck.retryAfter) },
        }
      );
    }

    // Body size guard
    const rawBody = await request.text();
    if (rawBody.length > MAX_BODY_SIZE) {
      return NextResponse.json({ error: 'Request body too large' }, { status: 413 });
    }

    let body: Record<string, unknown>;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const { email, password, name } = body as { email?: string; password?: string; name?: string };
    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password required' }, { status: 400 });
    }
    if (password.length < 6) {
      return NextResponse.json({ error: 'Password must be at least 6 characters' }, { status: 400 });
    }
    const result = await registerUser(email, password, name, {
      userAgent: request.headers.get('user-agent') || undefined,
      ip: request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
           request.headers.get('x-real-ip') || undefined,
    });
    if (result.error) {
      const status = result.error === 'Email already registered' ? 409
        : result.error === 'Invalid email address' ? 400
        : 400;
      return NextResponse.json({ error: result.error }, { status });
    }
    return NextResponse.json(result);
  } catch (error) {
    console.error('Register error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

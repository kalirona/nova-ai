import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { validateSession } from '@/lib/auth';
import { requirePermission, logAuditEvent } from '@/lib/permissions';

// ---------------------------------------------------------------------------
// Auth helper
// ---------------------------------------------------------------------------

async function authenticateRead(request: NextRequest) {
  const token = request.headers.get('authorization')?.replace('Bearer ', '');
  if (!token) return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  const session = await validateSession(token);
  if (!session) return { error: NextResponse.json({ error: 'Invalid session' }, { status: 401 }) };
  const perm = requirePermission(session, 'billing:read');
  if (!perm.allowed) return { error: perm.response };
  return { session: perm.ctx };
}

async function authenticateWrite(request: NextRequest) {
  const token = request.headers.get('authorization')?.replace('Bearer ', '');
  if (!token) return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  const session = await validateSession(token);
  if (!session) return { error: NextResponse.json({ error: 'Invalid session' }, { status: 401 }) };
  const perm = requirePermission(session, 'billing:update');
  if (!perm.allowed) return { error: perm.response };
  return { session: perm.ctx };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const SLUG_REGEX = /^[a-z][a-z0-9_]*$/;

function parseEnvironments(raw: unknown): string[] {
 if (!raw) return ['production', 'staging', 'development'];
 if (typeof raw === 'string') {
   try { return JSON.parse(raw); } catch { return [raw]; }
 }
 if (Array.isArray(raw) && raw.every((v: unknown) => typeof v === 'string')) {
   return raw as string[];
 }
 return [];
}

function parseMetadata(raw: unknown): Record<string, unknown> {
 if (!raw) return {};
 if (typeof raw === 'string') {
   try { return JSON.parse(raw) as Record<string, unknown>; } catch { return {}; }
 }
 if (typeof raw === 'object' && raw !== null && !Array.isArray(raw)) {
   return raw as Record<string, unknown>;
 }
 return {};
}

// ---------------------------------------------------------------------------
// GET /api/admin/feature-flags
// ---------------------------------------------------------------------------

export async function GET(request: NextRequest) {
 try {
   const auth = await authenticateRead(request);
   if (auth.error) return auth.error;

   const flags = await db.featureFlag.findMany({
     orderBy: { createdAt: 'desc' },
   });

   const result = flags.map((f) => ({
     id: f.id,
     key: f.key,
     label: f.label,
     description: f.description,
     enabled: f.enabled,
     environments: parseEnvironments(f.environments),
     rolloutPercentage: f.rolloutPercentage,
     metadata: parseMetadata(f.metadata),
     createdAt: f.createdAt.toISOString(),
     updatedAt: f.updatedAt.toISOString(),
   }));

   return NextResponse.json(result);
 } catch (error) {
   console.error('Admin feature-flags GET error:', error);
   return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
 }
}

// ---------------------------------------------------------------------------
// POST /api/admin/feature-flags
// ---------------------------------------------------------------------------

export async function POST(request: NextRequest) {
 try {
   const auth = await authenticateWrite(request);
   if (auth.error) return auth.error;

   let body: Record<string, unknown>;
   try {
     body = await request.json();
   } catch {
     return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
   }

   // Validate key
   if (!body.key || typeof body.key !== 'string') {
     return NextResponse.json({ error: 'key is required and must be a string' }, { status: 400 });
   }
   if (!SLUG_REGEX.test(body.key)) {
     return NextResponse.json({ error: 'key must be a slug (lowercase, starts with letter, alphanumeric/underscores)' }, { status: 400 });
   }

   // Validate label
   if (!body.label || typeof body.label !== 'string') {
     return NextResponse.json({ error: 'label is required and must be a string' }, { status: 400 });
   }

   // Validate description
   if (body.description !== undefined && typeof body.description !== 'string') {
     return NextResponse.json({ error: 'description must be a string' }, { status: 400 });
   }

   // Validate enabled
   if (body.enabled !== undefined && typeof body.enabled !== 'boolean') {
     return NextResponse.json({ error: 'enabled must be a boolean' }, { status: 400 });
   }

   // Validate environments
   if (body.environments !== undefined) {
     if (!Array.isArray(body.environments) || !body.environments.every((v: unknown) => typeof v === 'string')) {
       return NextResponse.json({ error: 'environments must be a JSON array of strings' }, { status: 400 });
     }
   }

   // Validate rolloutPercentage
   if (body.rolloutPercentage !== undefined) {
     const rp = body.rolloutPercentage as number;
     if (!Number.isInteger(rp) || rp < 0 || rp > 100) {
       return NextResponse.json({ error: 'rolloutPercentage must be an integer 0-100' }, { status: 400 });
     }
   }

   // Validate metadata
   if (body.metadata !== undefined) {
     if (typeof body.metadata !== 'object' || body.metadata === null || Array.isArray(body.metadata)) {
       return NextResponse.json({ error: 'metadata must be a JSON object' }, { status: 400 });
     }
   }

   // Check uniqueness
   const existingKey = await db.featureFlag.findUnique({ where: { key: body.key as string } });
   if (existingKey) {
     return NextResponse.json({ error: 'Feature flag key already exists' }, { status: 409 });
   }

   const environments = body.environments ?? ['production', 'staging', 'development'];
   const metadata = body.metadata ?? {};

   const flag = await db.featureFlag.create({
     data: {
       key: body.key as string,
       label: body.label as string,
       description: (body.description as string) || '',
       enabled: (body.enabled as boolean) ?? false,
       environments: JSON.stringify(environments),
       rolloutPercentage: (body.rolloutPercentage as number) ?? 100,
       metadata: JSON.stringify(metadata),
     },
   });

   logAuditEvent({
     userId: auth.session.user.id,
     workspaceId: auth.session.workspaceId,
     action: 'feature_flag.create',
     resource: 'feature_flag',
     resourceId: flag.id,
     details: `Created feature flag: ${flag.key}`,
     ip: request.headers.get('x-forwarded-for') || undefined,
     userAgent: request.headers.get('user-agent') || undefined,
     status: 'success',
   });

   return NextResponse.json({
     id: flag.id,
     key: flag.key,
     label: flag.label,
     description: flag.description,
     enabled: flag.enabled,
     environments: parseEnvironments(flag.environments),
     rolloutPercentage: flag.rolloutPercentage,
     metadata: parseMetadata(flag.metadata),
     createdAt: flag.createdAt.toISOString(),
     updatedAt: flag.updatedAt.toISOString(),
   }, { status: 201 });
 } catch (error) {
   console.error('Admin feature-flags POST error:', error);
   return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
 }
}

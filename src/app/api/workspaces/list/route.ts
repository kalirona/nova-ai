import { NextResponse } from 'next/server';
import { validateRequest } from '@/lib/validate-request';
import { getUserWorkspaces } from '@/lib/auth';

/**
 * GET /api/workspaces/list
 * Returns all workspaces the authenticated user belongs to.
 * Used by the workspace switcher UI.
 */
export async function GET(request: Request) {
  const token = request.headers.get('authorization')?.replace('Bearer ', '');
  if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const session = await (await import('@/lib/auth')).validateSession(token);
  if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

  const workspaces = await getUserWorkspaces(session.user.id);
  return NextResponse.json(workspaces);
}

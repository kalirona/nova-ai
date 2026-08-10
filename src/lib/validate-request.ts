import { NextRequest, NextResponse } from 'next/server';
import { validateSession, type SessionResult } from './auth';

/**
 * Extract Bearer token and X-Workspace-Id from a NextRequest,
 * then validate the session against that workspace.
 * Returns { session } on success or { error, status, response } on failure.
 *
 * Usage in route handlers:
 *   const v = await validateRequest(request);
 *   if (!v.session) return v.response;
 *   // v.session.user, v.session.workspaceId, v.session.memberRole
 */
export async function validateRequest(request: NextRequest): Promise<
  | { session: SessionResult; response: never }
  | { session: null; response: NextResponse }
> {
  const token = request.headers.get('authorization')?.replace('Bearer ', '');
  if (!token) {
    return { session: null, response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  }

  const workspaceId = request.headers.get('x-workspace-id') || undefined;
  const session = await validateSession(token, { workspaceId });

  if (!session) {
    return { session: null, response: NextResponse.json({ error: 'Invalid session' }, { status: 401 }) };
  }

  return { session, response: undefined as never };
}

/**
 * Validate that a user-supplied projectId (from query or body) belongs
 * to the session's workspace. Returns null if valid, or an error response.
 * Pass null/undefined for projectId to skip validation (projectId is optional).
 */
export async function validateProjectOwnership(
  projectId: string | null | undefined,
  workspaceId: string,
): Promise<NextResponse | null> {
  if (!projectId) return null; // null projectId is fine (no project association)

  const { db } = await import('./db');
  const project = await db.project.findFirst({
    where: { id: projectId, workspaceId },
    select: { id: true },
  });
  if (!project) {
    return NextResponse.json({ error: 'Project not found' }, { status: 404 });
  }
  return null; // valid
}

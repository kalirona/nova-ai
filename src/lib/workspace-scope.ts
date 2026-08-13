/**
 * BusinessHub AI — Centralized Workspace Access Utilities
 *
 * Security hardening (Phase 2.1-B):
 *   - Never trusts client-supplied workspaceId from request body or query.
 *   - Never trusts client-supplied userId from request body.
 *   - Uses Session.activeWorkspaceId as the authoritative workspace context.
 *   - Falls back to x-workspace-id header ONLY when the session has no activeWorkspaceId
 *     (backward compatibility for sessions created before this field existed).
 *   - NEVER falls back to findFirst() — fail closed instead.
 *   - Always verifies WorkspaceMember before granting access.
 *   - Returns consistent, typed error responses.
 */

import { NextRequest, NextResponse } from 'next/server';
import { db } from './db';
import type { SessionContext, WorkspaceRole } from './permissions';

// ---------------------------------------------------------------------------
// Shared response helpers — ensure consistent error shapes across all utilities
// ---------------------------------------------------------------------------

function unauthorized(message = 'Unauthorized'): NextResponse {
  return NextResponse.json({ error: message }, { status: 401 });
}

function forbidden(message = 'Insufficient permissions'): NextResponse {
  return NextResponse.json({ error: message }, { status: 403 });
}

function notFound(message = 'Not found'): NextResponse {
  return NextResponse.json({ error: message }, { status: 404 });
}

// ---------------------------------------------------------------------------
// Internal: build a SessionContext from a session record + WorkspaceMember
// ---------------------------------------------------------------------------

interface SessionWithUser {
  id: string;
  token: string;
  expiresAt: Date;
  activeWorkspaceId: string | null;
  userId: string;
  user: {
    id: string;
    email: string;
    name: string | null;
    image: string | null;
    role: string;
    credits: number;
    createdAt: Date;
    updatedAt: Date;
  };
}

interface MemberWithWorkspace {
  role: string;
  workspaceId: string;
  workspace: {
    id: string;
    name: string;
    slug: string;
    image: string | null;
    plan: string;
  };
}

function toSessionContext(
  session: SessionWithUser,
  member: MemberWithWorkspace,
): SessionContext {
  return {
    user: {
      id: session.user.id,
      email: session.user.email,
      name: session.user.name,
      image: session.user.image,
      role: session.user.role,
      credits: session.user.credits,
    },
    workspace: {
      id: member.workspace.id,
      name: member.workspace.name,
      slug: member.workspace.slug,
      image: member.workspace.image,
      plan: member.workspace.plan,
    },
    memberRole: (member.role || 'member') as WorkspaceRole,
    workspaceId: member.workspaceId,
  };
}

// ---------------------------------------------------------------------------
// validateRequestWithWorkspace
// ---------------------------------------------------------------------------

export interface WorkspaceRequestResult {
  session: SessionContext;
  response: never;
}

export interface WorkspaceRequestError {
  session: null;
  response: NextResponse;
}

/**
 * Extract Bearer token, validate session, and resolve workspace context.
 *
 * Resolution order:
 *   1. Session.activeWorkspaceId — authoritative, set by switchWorkspace.
 *   2. x-workspace-id header — backward compat for sessions without activeWorkspaceId.
 *   3. Neither — return 403 (fail closed, never fall back to findFirst()).
 *
 * Usage in route handlers:
 *   const v = await validateRequestWithWorkspace(request);
 *   if (!v.session) return v.response;
 *   // v.session.user, v.session.workspaceId, v.session.memberRole
 */
export async function validateRequestWithWorkspace(
  request: NextRequest,
): Promise<WorkspaceRequestResult | WorkspaceRequestError> {
  // Step 1: Extract and validate the Bearer token.
  const token = request.headers.get('authorization')?.replace('Bearer ', '');
  if (!token) {
    return { session: null, response: unauthorized('Missing authorization token') };
  }

  // Step 2: Look up the session and ensure it hasn't expired.
  const session = await db.session.findUnique({
    where: { token },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          name: true,
          image: true,
          role: true,
          credits: true,
          createdAt: true,
          updatedAt: true,
        },
      },
    },
  });

  if (!session) {
    return { session: null, response: unauthorized('Invalid session') };
  }

  if (session.expiresAt < new Date()) {
    // Clean up the expired session.
    await db.session.delete({ where: { id: session.id } }).catch(() => {});
    return { session: null, response: unauthorized('Session expired') };
  }

  // Step 3: Determine the workspaceId to use.
  // Priority: session.activeWorkspaceId > x-workspace-id header.
  // If neither exists, fail closed.
  let workspaceId: string | null = session.activeWorkspaceId;

  if (!workspaceId) {
    // Backward compat: check header only if session has no activeWorkspaceId.
    workspaceId = request.headers.get('x-workspace-id') || null;
  }

  if (!workspaceId) {
    return {
      session: null,
      response: forbidden('No active workspace. Call POST /api/workspaces/switch to select one.'),
    };
  }

  // Step 4: Verify WorkspaceMember — never trust client-supplied workspaceId alone.
  const member = await db.workspaceMember.findFirst({
    where: { userId: session.userId, workspaceId },
    include: { workspace: true },
  });

  if (!member) {
    return {
      session: null,
      response: forbidden('You are not a member of this workspace'),
    };
  }

  return { session: toSessionContext(session, member), response: undefined as never };
}

// ---------------------------------------------------------------------------
// requireWorkspaceMembership
// ---------------------------------------------------------------------------

export interface MembershipResult {
  session: SessionContext;
  response: never;
}

export interface MembershipError {
  session: null;
  response: NextResponse;
}

/**
 * Given an already-authenticated SessionContext (e.g. from validateRequestWithWorkspace),
 * verify that the user is a member of a *specific* workspaceId.
 *
 * This is useful when an endpoint receives a target workspaceId (e.g. from a path segment
 * or trusted source) and must re-confirm membership — such as admin actions, workspace
 * transfers, or cross-workspace operations.
 *
 * Returns the session context on success, or a 403 if not a member.
 */
export async function requireWorkspaceMembership(
  session: SessionContext,
  targetWorkspaceId: string,
): Promise<MembershipResult | MembershipError> {
  const member = await db.workspaceMember.findFirst({
    where: { userId: session.user.id, workspaceId: targetWorkspaceId },
    include: { workspace: true },
  });

  if (!member) {
    return {
      session: null,
      response: forbidden('You are not a member of this workspace'),
    };
  }

  // Build a fresh SessionContext pointing to the target workspace.
  const targetCtx: SessionContext = {
    user: session.user,
    workspace: {
      id: member.workspace.id,
      name: member.workspace.name,
      slug: member.workspace.slug,
      image: member.workspace.image,
      plan: member.workspace.plan,
    },
    memberRole: (member.role || 'member') as WorkspaceRole,
    workspaceId: member.workspaceId,
  };

  return { session: targetCtx, response: undefined as never };
}

// ---------------------------------------------------------------------------
// switchWorkspace
// ---------------------------------------------------------------------------

export interface SwitchResult {
  session: SessionContext;
  response: never;
}

export interface SwitchError {
  session: null;
  response: NextResponse;
}

/**
 * Given a Bearer token and a target workspaceId, verify the user's membership
 * and persist the choice in Session.activeWorkspaceId.
 *
 * After a successful switch, subsequent calls to validateRequestWithWorkspace
 * will use the persisted activeWorkspaceId (ignoring x-workspace-id header).
 *
 * Returns a fresh SessionContext for the new workspace on success,
 * or 403 if the user is not a member.
 */
export async function switchWorkspace(
  token: string,
  targetWorkspaceId: string,
): Promise<SwitchResult | SwitchError> {
  if (!token) {
    return { session: null, response: unauthorized('Missing authorization token') };
  }

  if (!targetWorkspaceId) {
    return { session: null, response: forbidden('Missing target workspace') };
  }

  // Step 1: Look up and validate session.
  const session = await db.session.findUnique({
    where: { token },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          name: true,
          image: true,
          role: true,
          credits: true,
          createdAt: true,
          updatedAt: true,
        },
      },
    },
  });

  if (!session) {
    return { session: null, response: unauthorized('Invalid session') };
  }

  if (session.expiresAt < new Date()) {
    await db.session.delete({ where: { id: session.id } }).catch(() => {});
    return { session: null, response: unauthorized('Session expired') };
  }

  // Step 2: Verify WorkspaceMember for the target workspace.
  const member = await db.workspaceMember.findFirst({
    where: { userId: session.userId, workspaceId: targetWorkspaceId },
    include: { workspace: true },
  });

  if (!member) {
    return {
      session: null,
      response: forbidden('You are not a member of this workspace'),
    };
  }

  // Step 3: Persist the activeWorkspaceId on the session.
  await db.session.update({
    where: { id: session.id },
    data: { activeWorkspaceId: targetWorkspaceId },
  });

  // Step 4: Return fresh session context.
  return {
    session: toSessionContext(session, member),
    response: undefined as never,
  };
}

/**
 * BusinessHub AI — Safe Project Access Verification
 *
 * Security hardening (Phase 2.1-B):
 *   - NEVER trusts projectId from request body without verification.
 *   - Every project lookup is scoped to a specific workspaceId.
 *   - requireProjectInWorkspace: returns project or error response (fail closed).
 *   - getProjectInWorkspace: returns project or null (soft check, for optional project resolution).
 */

import { NextResponse } from 'next/server';
import { db } from './db';
import type { SessionContext } from './permissions';

// ---------------------------------------------------------------------------
// Types returned by the lookup functions
// ---------------------------------------------------------------------------

/** Minimal project record returned after successful verification. */
export interface VerifiedProject {
  id: string;
  name: string;
  description: string | null;
  icon: string | null;
  color: string | null;
  isFavorite: boolean;
  workspaceId: string;
  createdAt: Date;
  updatedAt: Date;
}

// ---------------------------------------------------------------------------
// requireProjectInWorkspace
// ---------------------------------------------------------------------------

export interface ProjectVerified {
  project: VerifiedProject;
  response: never;
}

export interface ProjectError {
  project: null;
  response: NextResponse;
}

/**
 * Verify that a projectId exists AND belongs to the specified workspace.
 *
 * This MUST be called for every endpoint that receives a projectId from the client
 * (query param, path segment, or request body). Never use a client-supplied projectId
 * without running it through this check first.
 *
 * Returns:
 *   - { project } if the project exists and belongs to the workspace.
 *   - { project: null, response: 404 } if the project does not exist.
 *   - { project: null, response: 403 } if the project exists but belongs to a different workspace.
 *
 * Usage:
 *   const v = await requireProjectInWorkspace(projectId, session.workspaceId);
 *   if (!v.project) return v.response;
 *   // v.project.id, v.project.workspaceId, etc.
 */
export async function requireProjectInWorkspace(
  projectId: string,
  workspaceId: string,
): Promise<ProjectVerified | ProjectError> {
  const project = await db.project.findFirst({
    where: { id: projectId },
    select: {
      id: true,
      name: true,
      description: true,
      icon: true,
      color: true,
      isFavorite: true,
      workspaceId: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  if (!project) {
    return {
      project: null,
      response: NextResponse.json({ error: 'Project not found' }, { status: 404 }),
    };
  }

  // If the project exists but belongs to a different workspace, return 403.
  if (project.workspaceId !== workspaceId) {
    return {
      project: null,
      response: NextResponse.json({ error: 'Access denied to this project' }, { status: 403 }),
    };
  }

  return { project, response: undefined as never };
}

// ---------------------------------------------------------------------------
// getProjectInWorkspace
// ---------------------------------------------------------------------------

/**
 * Same verification as requireProjectInWorkspace, but returns null instead
 * of an error response when the project is missing or belongs to another workspace.
 *
 * Use this when projectId is optional — for example, an endpoint that operates
 * on the workspace level but allows an optional projectId filter. In that case,
 * a null result simply means "no applicable project" rather than an error.
 *
 * Returns the VerifiedProject record or null.
 */
export async function getProjectInWorkspace(
  projectId: string | null | undefined,
  workspaceId: string,
): Promise<VerifiedProject | null> {
  if (!projectId) return null;

  const project = await db.project.findFirst({
    where: { id: projectId, workspaceId },
    select: {
      id: true,
      name: true,
      description: true,
      icon: true,
      color: true,
      isFavorite: true,
      workspaceId: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  return project; // null if not found or wrong workspace — fail silent
}

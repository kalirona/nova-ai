/**
 * Nova AI Workspace — RBAC Permission System
 *
 * Role hierarchy (highest → lowest):
 *   owner > admin > manager > member > guest
 *
 * Permission inheritance: higher roles inherit all permissions of lower roles.
 * Workspace-scoped: permissions are evaluated against the user's WorkspaceMember.role,
 *   NOT the User.role (which is a global account-level field).
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type WorkspaceRole = 'owner' | 'admin' | 'manager' | 'member' | 'guest';

export type PermissionAction =
  // Workspace
  | 'workspace:read'
  | 'workspace:update'
  | 'workspace:delete'
  | 'workspace:manage_members'      // invite, remove, change roles
  | 'workspace:transfer_ownership'
  // Projects
  | 'project:create'
  | 'project:read'
  | 'project:update'
  | 'project:delete'
  // Chats
  | 'chat:create'
  | 'chat:read'
  | 'chat:update'
  | 'chat:delete'
  // Messages
  | 'message:create'
  | 'message:read'
  | 'message:delete'
  // Documents
  | 'document:create'
  | 'document:read'
  | 'document:update'
  | 'document:delete'
  // Images
  | 'image:create'
  | 'image:read'
  | 'image:delete'
  // Knowledge
  | 'knowledge:create'
  | 'knowledge:read'
  | 'knowledge:update'
  | 'knowledge:delete'
  // Agents
  | 'agent:create'
  | 'agent:read'
  | 'agent:update'
  | 'agent:delete'
  | 'agent:publish'              // make agent public
  // Workflows
  | 'workflow:create'
  | 'workflow:read'
  | 'workflow:update'
  | 'workflow:delete'
  | 'workflow:run'
  // API Keys
  | 'apikey:create'
  | 'apikey:read'
  | 'apikey:delete'
  // Billing
  | 'billing:read'
  | 'billing:update'             // change plan, payment methods
  // Settings
  | 'settings:read'
  | 'settings:update'
  // User
  | 'user:read'
  | 'user:update'
  | 'user:export'
  | 'user:delete'
  // Audit
  | 'audit:read';

// ---------------------------------------------------------------------------
// Role hierarchy — numeric levels for comparison
// ---------------------------------------------------------------------------

const ROLE_LEVELS: Record<WorkspaceRole, number> = {
  owner: 50,
  admin: 40,
  manager: 30,
  member: 20,
  guest: 10,
};

/** Roles that a given role can manage (invite, remove, change role of).
 *  A role can only manage roles strictly below its own level. */
export function canManageRole(actorRole: WorkspaceRole, targetRole: WorkspaceRole): boolean {
  return ROLE_LEVELS[actorRole] > ROLE_LEVELS[targetRole];
}

/** Whether actorRole is at least as high as minimumRole. */
export function hasMinimumRole(actorRole: WorkspaceRole, minimumRole: WorkspaceRole): boolean {
  return ROLE_LEVELS[actorRole] >= ROLE_LEVELS[minimumRole];
}

// ---------------------------------------------------------------------------
// Permission matrix
// ---------------------------------------------------------------------------

/**
 * Each permission maps to the minimum role required.
 * Any role at or above that level inherits the permission.
 */
const PERMISSION_MATRIX: Record<PermissionAction, WorkspaceRole> = {
  // Workspace
  'workspace:read':              'guest',
  'workspace:update':            'admin',
  'workspace:delete':            'owner',
  'workspace:manage_members':    'admin',
  'workspace:transfer_ownership':'owner',
  // Projects
  'project:create':              'member',
  'project:read':                'guest',
  'project:update':              'manager',
  'project:delete':              'admin',
  // Chats
  'chat:create':                 'member',
  'chat:read':                   'guest',
  'chat:update':                 'member',
  'chat:delete':                 'manager',
  // Messages
  'message:create':              'member',
  'message:read':                'guest',
  'message:delete':              'manager',
  // Documents
  'document:create':             'member',
  'document:read':               'guest',
  'document:update':             'member',
  'document:delete':             'manager',
  // Images
  'image:create':                'member',
  'image:read':                  'guest',
  'image:delete':                'manager',
  // Knowledge
  'knowledge:create':            'member',
  'knowledge:read':              'guest',
  'knowledge:update':            'member',
  'knowledge:delete':            'manager',
  // Agents
  'agent:create':                'member',
  'agent:read':                  'guest',
  'agent:update':                'member',
  'agent:delete':                'manager',
  'agent:publish':               'admin',
  // Workflows
  'workflow:create':             'member',
  'workflow:read':               'guest',
  'workflow:update':             'member',
  'workflow:delete':             'manager',
  'workflow:run':                'member',
  // API Keys
  'apikey:create':               'manager',
  'apikey:read':                 'manager',
  'apikey:delete':               'admin',
  // Billing
  'billing:read':                'admin',
  'billing:update':              'owner',
  // Settings
  'settings:read':               'member',
  'settings:update':             'member',
  // User
  'user:read':                   'member',
  'user:update':                 'member',
  'user:export':                 'member',
  'user:delete':                 'owner',
  // Audit
  'audit:read':                  'admin',
};

// ---------------------------------------------------------------------------
// Core permission check
// ---------------------------------------------------------------------------

export function hasPermission(role: string, action: PermissionAction): boolean {
  const minRole = PERMISSION_MATRIX[action];
  if (!minRole) return false; // unknown permission = deny
  return ROLE_LEVELS[role as WorkspaceRole] >= ROLE_LEVELS[minRole];
}

/**
 * Build a permission set for the client — returns all actions the role can perform.
 * Used to drive UI visibility checks on the frontend.
 */
export function getPermissionSet(role: string): PermissionAction[] {
  const level = ROLE_LEVELS[role as WorkspaceRole] ?? 0;
  return (Object.entries(PERMISSION_MATRIX) as [PermissionAction, WorkspaceRole][]) 
    .filter(([, minRole]) => ROLE_LEVELS[minRole] <= level)
    .map(([action]) => action);
}

/**
 * Group permissions by resource for frontend display.
 */
export function getPermissionGroups(role: string): Record<string, { read: boolean; create: boolean; update: boolean; delete: boolean; extra?: Record<string, boolean> }> {
  const perms = getPermissionSet(role);
  const groups: Record<string, { read: boolean; create: boolean; update: boolean; delete: boolean; extra?: Record<string, boolean> }> = {};

  for (const action of perms) {
    const [resource, verb] = action.split(':');
    if (!groups[resource]) {
      groups[resource] = { read: false, create: false, update: false, delete: false };
    }
    if (verb === 'read') groups[resource].read = true;
    else if (verb === 'create') groups[resource].create = true;
    else if (verb === 'update') groups[resource].update = true;
    else if (verb === 'delete') groups[resource].delete = true;
    else {
      if (!groups[resource].extra) groups[resource].extra = {};
      groups[resource].extra[verb] = true;
    }
  }

  return groups;
}

// ---------------------------------------------------------------------------
// In-memory permission cache (TTL 60s)
// ---------------------------------------------------------------------------

const permissionCache = new Map<string, { role: WorkspaceRole; expiresAt: number }>();
const CACHE_TTL = 60 * 1000; // 60 seconds

export function getCachedRole(userId: string, workspaceId: string): WorkspaceRole | null {
  const key = `${userId}:${workspaceId}`;
  const entry = permissionCache.get(key);
  if (entry && entry.expiresAt > Date.now()) {
    return entry.role;
  }
  return null;
}

export function setCachedRole(userId: string, workspaceId: string, role: WorkspaceRole): void {
  const key = `${userId}:${workspaceId}`;
  permissionCache.set(key, { role, expiresAt: Date.now() + CACHE_TTL });
}

export function invalidateRoleCache(userId?: string, workspaceId?: string): void {
  if (userId && workspaceId) {
    permissionCache.delete(`${userId}:${workspaceId}`);
  } else {
    // Invalidate all
    permissionCache.clear();
  }
}

// Clean up expired cache entries every 5 minutes
if (typeof globalThis !== 'undefined') {
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of permissionCache) {
      if (now > entry.expiresAt) permissionCache.delete(key);
    }
  }, 5 * 60 * 1000);
  if (typeof cleanupTimer.unref === 'function') {
    cleanupTimer.unref();
  }
}

// ---------------------------------------------------------------------------
// Audit logging helper
// ---------------------------------------------------------------------------

export async function logAuditEvent(data: {
  userId: string;
  workspaceId?: string;
  action: string;
  resource: string;
  resourceId?: string;
  details?: string;
  ip?: string;
  userAgent?: string;
  status: 'success' | 'denied' | 'error';
}): Promise<void> {
  // Fire-and-forget — don't block the request
  import('./db').then(({ db }) => {
    db.auditLog.create({
      data: {
        userId: data.userId,
        workspaceId: data.workspaceId || null,
        action: data.action,
        resource: data.resource,
        resourceId: data.resourceId || null,
        details: data.details ? data.details.slice(0, 2000) : null,
        ip: data.ip?.slice(0, 45) || null,
        userAgent: data.userAgent?.slice(0, 500) || null,
        status: data.status,
      },
    }).catch(() => {});
  });
}

// ---------------------------------------------------------------------------
// Server-side middleware helpers for API routes
// ---------------------------------------------------------------------------

export interface SessionContext {
  user: { id: string; email: string; name: string | null; image: string | null; role: string; credits: number };
  workspace: { id: string; name: string; slug: string; image: string | null; plan: string };
  memberRole: WorkspaceRole;
  workspaceId: string;
}

/**
 * Require a specific permission. Returns 403 if denied, or the session context if allowed.
 */
export function requirePermission(session: SessionContext, action: PermissionAction): { allowed: true; ctx: SessionContext } | { allowed: false; response: Response } {
  if (!hasPermission(session.memberRole, action)) {
    return {
      allowed: false,
      response: Response.json(
        { error: 'Insufficient permissions', required: action, role: session.memberRole },
        { status: 403 }
      ),
    };
  }
  return { allowed: true, ctx: session };
}

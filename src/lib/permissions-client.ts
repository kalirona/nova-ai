/**
 * Client-side permission helpers.
 * Mirrors the server-side permission matrix from permissions.ts for UI visibility checks.
 * IMPORTANT: These are UI-only hints. The server ALWAYS enforces permissions.
 */

export type WorkspaceRole = 'owner' | 'admin' | 'manager' | 'member' | 'guest';

export type PermissionAction =
  | 'workspace:read' | 'workspace:update' | 'workspace:delete' | 'workspace:manage_members' | 'workspace:transfer_ownership'
  | 'project:create' | 'project:read' | 'project:update' | 'project:delete'
  | 'chat:create' | 'chat:read' | 'chat:update' | 'chat:delete'
  | 'message:create' | 'message:read' | 'message:delete'
  | 'document:create' | 'document:read' | 'document:update' | 'document:delete'
  | 'image:create' | 'image:read' | 'image:delete'
  | 'knowledge:create' | 'knowledge:read' | 'knowledge:update' | 'knowledge:delete'
  | 'agent:create' | 'agent:read' | 'agent:update' | 'agent:delete' | 'agent:publish'
  | 'workflow:create' | 'workflow:read' | 'workflow:update' | 'workflow:delete' | 'workflow:run'
  | 'apikey:create' | 'apikey:read' | 'apikey:delete'
  | 'billing:read' | 'billing:update'
  | 'settings:read' | 'settings:update'
  | 'user:read' | 'user:update' | 'user:export' | 'user:delete'
  | 'audit:read';

const ROLE_LEVELS: Record<WorkspaceRole, number> = {
  owner: 50,
  admin: 40,
  manager: 30,
  member: 20,
  guest: 10,
};

const PERMISSION_MATRIX: Record<PermissionAction, WorkspaceRole> = {
  'workspace:read': 'guest',
  'workspace:update': 'admin',
  'workspace:delete': 'owner',
  'workspace:manage_members': 'admin',
  'workspace:transfer_ownership': 'owner',
  'project:create': 'member',
  'project:read': 'guest',
  'project:update': 'manager',
  'project:delete': 'admin',
  'chat:create': 'member',
  'chat:read': 'guest',
  'chat:update': 'member',
  'chat:delete': 'manager',
  'message:create': 'member',
  'message:read': 'guest',
  'message:delete': 'manager',
  'document:create': 'member',
  'document:read': 'guest',
  'document:update': 'member',
  'document:delete': 'manager',
  'image:create': 'member',
  'image:read': 'guest',
  'image:delete': 'manager',
  'knowledge:create': 'member',
  'knowledge:read': 'guest',
  'knowledge:update': 'member',
  'knowledge:delete': 'manager',
  'agent:create': 'member',
  'agent:read': 'guest',
  'agent:update': 'member',
  'agent:delete': 'manager',
  'agent:publish': 'admin',
  'workflow:create': 'member',
  'workflow:read': 'guest',
  'workflow:update': 'member',
  'workflow:delete': 'manager',
  'workflow:run': 'member',
  'apikey:create': 'manager',
  'apikey:read': 'manager',
  'apikey:delete': 'admin',
  'billing:read': 'admin',
  'billing:update': 'owner',
  'settings:read': 'member',
  'settings:update': 'member',
  'user:read': 'member',
  'user:update': 'member',
  'user:export': 'member',
  'user:delete': 'owner',
  'audit:read': 'admin',
};

/** Check if a role has a specific permission. */
export function hasPermission(role: string, action: PermissionAction): boolean {
  const minRole = PERMISSION_MATRIX[action];
  if (!minRole) return false;
  return (ROLE_LEVELS[role as WorkspaceRole] ?? 0) >= ROLE_LEVELS[minRole];
}

/** Get all permissions for a given role. */
export function getPermissionSet(role: string): PermissionAction[] {
  const level = ROLE_LEVELS[role as WorkspaceRole] ?? 0;
  return (Object.entries(PERMISSION_MATRIX) as [PermissionAction, WorkspaceRole][]) 
    .filter(([, minRole]) => ROLE_LEVELS[minRole] <= level)
    .map(([action]) => action);
}

/** Role display config. */
export const ROLE_CONFIG: Record<WorkspaceRole, { label: string; color: string; bgColor: string }> = {
  owner: { label: 'Owner', color: 'text-amber-700 dark:text-amber-400', bgColor: 'bg-amber-100 dark:bg-amber-900/30' },
  admin: { label: 'Admin', color: 'text-purple-700 dark:text-purple-400', bgColor: 'bg-purple-100 dark:bg-purple-900/30' },
  manager: { label: 'Manager', color: 'text-blue-700 dark:text-blue-400', bgColor: 'bg-blue-100 dark:bg-blue-900/30' },
  member: { label: 'Member', color: 'text-emerald-700 dark:text-emerald-400', bgColor: 'bg-emerald-100 dark:bg-emerald-900/30' },
  guest: { label: 'Guest', color: 'text-zinc-600 dark:text-zinc-400', bgColor: 'bg-zinc-100 dark:bg-zinc-800/50' },
};

/** All valid workspace roles. */
export const ALL_ROLES: WorkspaceRole[] = ['owner', 'admin', 'manager', 'member', 'guest'];

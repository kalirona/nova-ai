import { useAppStore } from '@/lib/store';
import { hasPermission, type PermissionAction } from '@/lib/permissions-client';

/**
 * Hook to check permissions in React components.
 * Returns a function that checks if the current user's role has a given permission.
 *
 * Usage:
 *   const can = usePermission();
 *   if (can('project:delete')) { ... }
 */
export function usePermission() {
  const memberRole = useAppStore((s) => s.memberRole);
  return (action: PermissionAction) => hasPermission(memberRole, action);
}

/**
 * Hook that returns whether the current user has a specific permission.
 *
 * Usage:
 *   const canDeleteProject = useHasPermission('project:delete');
 *   return canDeleteProject ? <DeleteButton /> : null;
 */
export function useHasPermission(action: PermissionAction): boolean {
  const memberRole = useAppStore((s) => s.memberRole);
  return hasPermission(memberRole, action);
}

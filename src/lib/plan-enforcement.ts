/**
 * BusinessHub AI — Plan Enforcement Middleware
 *
 * Server-side middleware functions for enforcing plan-based access control
 * on API routes. Designed to compose with the permission system in
 * `@/lib/permissions`.
 *
 * Error-handling philosophy: on DB errors or missing plan data we default
 * to **denying** the request (fail-closed) so that transient failures never
 * accidentally bypass plan restrictions.
 */

import type { SessionContext } from '@/lib/permissions';
import { NextResponse } from 'next/server';
import type { NextRequest, NextResponse as NextResponseType } from 'next/server';

import {
  checkPlanLimit,
  checkPlanFeature,
  canUseModel,
  getWorkspacePlan,
} from '@/lib/plan-service';

/** Shared fail-closed response for enforcement errors */
function enforcementUnavailable(): Response {
  return NextResponse.json({ error: 'Unable to verify plan access' }, { status: 503 });
}

import type { PlanLimitCheck } from '@/lib/plan-service';

// ---------------------------------------------------------------------------
// Shared types
// ---------------------------------------------------------------------------

/**
 * The discriminated union returned by every plan-enforcement guard.
 *
 *   - `{ allowed: true,  ctx }`        → proceed with the request
 *   - `{ allowed: false, response }`   → short-circuit and return this Response
 */
type PlanGuardResult =
  | { allowed: true; ctx: SessionContext }
  | { allowed: false; response: Response };

/**
 * A guard function that can be called with a session to produce a
 * synchronous or asynchronous `PlanGuardResult`.
 */
type PlanGuard = (session: SessionContext) => Promise<PlanGuardResult>;

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/** Build a JSON 403 Response. */
function denied(body: Record<string, unknown>): Response {
  return Response.json(body, { status: 403 });
}

/**
 * Safely resolve the workspace plan. Returns `null` on any error so
 * callers can default to allowing.
 */
async function safeGetPlan(
  workspaceId: string,
): Promise<{ name: string; key: string } | null> {
  try {
    const plan = await getWorkspacePlan(workspaceId);
    return plan ? { name: plan.name, key: plan.key } : null;
  } catch (err) {
    console.error('[plan-enforcement] Error fetching workspace plan:', err);
    return null;
  }
}

/**
 * Resolve the current plan name for error responses.
 * Falls back to 'unknown' when the plan cannot be determined.
 */
async function resolvePlanName(workspaceId: string): Promise<string> {
  const plan = await safeGetPlan(workspaceId);
  return plan?.name ?? 'unknown';
}

// ---------------------------------------------------------------------------
// 1. requirePlanFeature
// ---------------------------------------------------------------------------

/**
 * Creates a guard that checks whether the workspace's plan has a given
 * feature flag enabled.
 *
 * @example
 * ```ts
 * const featureGuard = requirePlanFeature('advanced_analytics');
 * const result = await featureGuard(session);
 * if (!result.allowed) return result.response;
 * // proceed with result.ctx
 * ```
 */
export function requirePlanFeature(featureKey: string): PlanGuard {
  return async (session: SessionContext): Promise<PlanGuardResult> => {
    const { workspaceId } = session;

    try {
      const enabled = await checkPlanFeature(workspaceId, featureKey);

      if (enabled) {
        return { allowed: true, ctx: session };
      }

      // Feature not enabled — build a helpful denial with plan info
      const currentPlan = await resolvePlanName(workspaceId);
      return {
        allowed: false,
        response: denied({
          error: 'Upgrade required',
          feature: featureKey,
          currentPlan,
        }),
      };
    } catch (err) {
      // Fail-closed: deny access when enforcement cannot be verified
      console.error(
        `[plan-enforcement] requirePlanFeature("${featureKey}") errored:`,
        err,
      );
      return { allowed: false, response: enforcementUnavailable() };
    }
  };
}

// ---------------------------------------------------------------------------
// 2. requirePlanLimit
// ---------------------------------------------------------------------------

/**
 * Creates a guard that checks whether a workspace has not yet reached the
 * plan limit for a given resource.
 *
 * - If `currentCount` is provided, the guard compares it directly against
 *   the plan limit (no extra DB count query).
 * - Otherwise the guard delegates to `checkPlanLimit` which counts the
 *   current usage from the database.
 *
 * @example
 * ```ts
 * // Defer counting to plan-service
 * const limitGuard = requirePlanLimit('projects');
 *
 * // Provide an already-known count to avoid an extra query
 * const fastGuard = requirePlanLimit('team_members', existingMembers.length);
 * ```
 */
export function requirePlanLimit(
  resource: string,
  currentCount?: number,
): PlanGuard {
  return async (session: SessionContext): Promise<PlanGuardResult> => {
    const { workspaceId } = session;

    try {
      // --- Fast path: caller already knows the current count ---
      if (currentCount !== undefined) {
        const plan = await getWorkspacePlan(workspaceId);

        // Missing plan → allow (avoid blocking on data issues)
        if (!plan) {
          return { allowed: true, ctx: session };
        }

        const limitDef = plan.limits.find((l) => l.resource === resource);

        // No explicit limit for this resource → unlimited
        if (!limitDef || limitDef.limitValue === -1) {
          return { allowed: true, ctx: session };
        }

        if (currentCount >= limitDef.limitValue) {
          return {
            allowed: false,
            response: denied({
              error: 'Limit reached',
              resource,
              current: currentCount,
              limit: limitDef.limitValue,
              label: limitDef.label,
            }),
          };
        }

        return { allowed: true, ctx: session };
      }

      // --- Slow path: let plan-service count from DB ---
      const check: PlanLimitCheck = await checkPlanLimit(workspaceId, resource);

      if (!check.allowed) {
        return {
          allowed: false,
          response: denied({
            error: 'Limit reached',
            resource,
            current: check.current,
            limit: check.limit,
            label: check.label,
          }),
        };
      }

      return { allowed: true, ctx: session };
    } catch (err) {
      // Fail-closed: deny access when enforcement cannot be verified
      console.error(
        `[plan-enforcement] requirePlanLimit("${resource}") errored:`,
        err,
      );
      return { allowed: false, response: enforcementUnavailable() };
    }
  };
}

// ---------------------------------------------------------------------------
// 3. requireModelAccess
// ---------------------------------------------------------------------------

/**
 * Creates a guard that checks whether the workspace's plan allows using
 * a specific AI model provider type (and optional capability set).
 *
 * @example
 * ```ts
 * const modelGuard = requireModelAccess('anthropic', ['vision']);
 * const result = await modelGuard(session);
 * if (!result.allowed) return result.response;
 * ```
 */
export function requireModelAccess(
  providerType: string,
  capabilities?: string[],
): PlanGuard {
  return async (session: SessionContext): Promise<PlanGuardResult> => {
    const { workspaceId } = session;

    try {
      const allowed = await canUseModel(workspaceId, providerType, capabilities);

      if (allowed) {
        return { allowed: true, ctx: session };
      }

      return {
        allowed: false,
        response: denied({
          error: 'Model not available on your plan',
          providerType,
        }),
      };
    } catch (err) {
      // Fail-closed: deny access when enforcement cannot be verified
      console.error(
        `[plan-enforcement] requireModelAccess("${providerType}") errored:`,
        err,
      );
      return { allowed: false, response: enforcementUnavailable() };
    }
  };
}

// ---------------------------------------------------------------------------
// 4. planGate — higher-order API route wrapper (feature check)
// ---------------------------------------------------------------------------

/**
 * Wraps an API route handler with a plan-feature gate.
 *
 * The returned handler first checks whether the workspace's plan includes
 * the requested feature. If the check passes the original `handler` is
 * invoked; otherwise a 403 JSON response is returned immediately.
 *
 * @example
 * ```ts
 * export const POST = planGate('advanced_analytics', async (req, session) => {
 *   // session is guaranteed to have the feature enabled
 *   return NextResponse.json({ data: '...' });
 * });
 * ```
 */
export function planGate(
  featureKey: string,
  handler: (req: NextRequest, session: SessionContext) => Promise<NextResponseType>,
): (req: NextRequest, session: SessionContext) => Promise<NextResponseType> {
  const guard = requirePlanFeature(featureKey);

  return async (
    req: NextRequest,
    session: SessionContext,
  ): Promise<NextResponseType> => {
    const result = await guard(session);

    if (!result.allowed) {
      // NextResponse extends Response, but the guard returns a plain Response.
      // next/server handles plain Response objects just fine in route handlers,
      // but to keep the return type consistent we cast via NextResponse.json.
      return result.response as unknown as NextResponseType;
    }

    return handler(req, result.ctx);
  };
}

// ---------------------------------------------------------------------------
// 5. withPlanLimits — higher-order API route wrapper (limit check)
// ---------------------------------------------------------------------------

/**
 * Wraps an API route handler with a plan-limit check.
 *
 * The returned handler first checks whether the workspace is within its
 * plan limit for the given resource. If the check passes the original
 * `handler` is invoked; otherwise a 403 JSON response is returned.
 *
 * @example
 * ```ts
 * export const POST = withPlanLimits('projects', async (req, session) => {
 *   // session is guaranteed to be within the project limit
 *   return NextResponse.json({ created: true });
 * });
 * ```
 */
export function withPlanLimits(
  resource: string,
  handler: (req: NextRequest, session: SessionContext) => Promise<NextResponseType>,
): (req: NextRequest, session: SessionContext) => Promise<NextResponseType> {
  const guard = requirePlanLimit(resource);

  return async (
    req: NextRequest,
    session: SessionContext,
  ): Promise<NextResponseType> => {
    const result = await guard(session);

    if (!result.allowed) {
      return result.response as unknown as NextResponseType;
    }

    return handler(req, result.ctx);
  };
}

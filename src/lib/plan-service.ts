/**
 * BusinessHub AI — Plan Service
 *
 * Core plan service library. All plan/limit/feature-flag lookups
 * should go through this module. Uses an in-memory cache with 30-second TTL.
 */

import { db } from '@/lib/db';

// ---------------------------------------------------------------------------
// Type definitions
// ---------------------------------------------------------------------------

export interface PlanData {
  id: string;
  key: string;
  name: string;
  description: string;
  status: string;
  billingType: string;
  sortOrder: number;
  isPopular: boolean;
  trialDays: number;
  monthlyPrice: number;     // in cents
  annualPrice: number;      // in cents
  annualSavings: number;    // percentage
  monthlyCredits: number;   // -1 = unlimited
  oneTimeCredits: number;
  storageMb: number;        // -1 = unlimited
  allowedModelTypes: string[];
  allowedCapabilities: string[];
  features: PlanFeature[];
  highlightedFeatures: string[];
  limits: PlanLimitData[];
  featureFlags: PlanFlagData[];
}

export interface PlanFeature {
  key: string;
  label: string;
  value: string | boolean | number;
  type: 'boolean' | 'text' | 'number';
}

export interface PlanLimitData {
  resource: string;
  limitValue: number;  // -1 = unlimited
  label: string;
}

export interface PlanFlagData {
  featureKey: string;
  label: string;
  description: string;
  enabled: boolean;
}

export interface FeatureFlagData {
  id: string;
  key: string;
  label: string;
  description: string;
  enabled: boolean;
  environments: string[];
  rolloutPercentage: number;
  metadata: Record<string, unknown>;
}

/**
 * Return type for `checkPlanLimit`.
 */
export interface PlanLimitCheck {
  allowed: boolean;
  current: number;
  limit: number;
  label: string;
}

// ---------------------------------------------------------------------------
// JSON safe-parse helpers
// ---------------------------------------------------------------------------

function safeParseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

// ---------------------------------------------------------------------------
// In-memory cache (30-second TTL, same pattern as permissions.ts)
// ---------------------------------------------------------------------------

const planCache = new Map<string, { data: unknown; expiresAt: number }>();
const PLAN_CACHE_TTL = 30_000; // 30 seconds

function getCached<T>(key: string): T | null {
  const entry = planCache.get(key);
  if (entry && entry.expiresAt > Date.now()) {
    return entry.data as T;
  }
  if (entry) {
    planCache.delete(key);
  }
  return null;
}

function setCache<T>(key: string, data: T): void {
  planCache.set(key, { data, expiresAt: Date.now() + PLAN_CACHE_TTL });
}

/** Invalidate the entire plan cache (call after plan mutations). */
export function invalidatePlanCache(): void {
  planCache.clear();
}

// Periodic cleanup of expired entries every 5 minutes
if (typeof globalThis !== 'undefined') {
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    planCache.forEach((entry, key) => {
      if (now > entry.expiresAt) planCache.delete(key);
    });
  }, 5 * 60 * 1000);
  if (typeof cleanupTimer.unref === 'function') {
    cleanupTimer.unref();
  }
}

// ---------------------------------------------------------------------------
// formatPlanFromDb — raw Prisma record → clean PlanData
// ---------------------------------------------------------------------------

/**
 * The raw shape that Prisma returns when Plan is queried with
 * `{ include: { planLimits: true, featureFlags: true } }`.
 */
interface RawPlanRecord {
  id: string;
  key: string;
  name: string;
  description: string;
  status: string;
  billingType: string;
  sortOrder: number;
  isPopular: boolean;
  trialDays: number;
  monthlyPrice: number;
  annualPrice: number;
  annualSavings: number;
  monthlyCredits: number;
  oneTimeCredits: number;
  storageMb: number;
  limits: string;                // JSON blob on the Plan row
  allowedModelTypes: string;     // JSON array string
  allowedCapabilities: string;   // JSON array string
  features: string;              // JSON array string
  highlightedFeatures: string;   // JSON array string
  planLimits: Array<{
    id: string;
    planId: string;
    resource: string;
    limitValue: number;
    label: string;
  }>;
  featureFlags: Array<{
    id: string;
    planId: string;
    featureKey: string;
    label: string;
    description: string;
    enabled: boolean;
  }>;
  // We intentionally ignore most relational fields here
  subscriptions?: unknown[];
  createdAt?: Date;
  updatedAt?: Date;
}

/**
 * Validate and coerce a single plan-feature JSON element.
 */
function parsePlanFeature(raw: unknown): PlanFeature | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const type = obj.type === 'number' || obj.type === 'text' || obj.type === 'boolean'
    ? (obj.type as PlanFeature['type'])
    : 'text';
  return {
    key: String(obj.key ?? ''),
    label: String(obj.label ?? ''),
    value: type === 'boolean'
      ? Boolean(obj.value)
      : type === 'number'
        ? Number(obj.value) || 0
        : String(obj.value ?? ''),
    type,
  };
}

/**
 * Takes a raw Prisma Plan record (with `planLimits` and `featureFlags` included)
 * and returns a clean, fully-typed `PlanData` object.
 */
export function formatPlanFromDb(plan: RawPlanRecord): PlanData {
  const rawFeatures: unknown[] = safeParseJson(plan.features, []);
  const rawHighlighted: unknown[] = safeParseJson(plan.highlightedFeatures, []);
  const rawModelTypes: unknown[] = safeParseJson(plan.allowedModelTypes, []);
  const rawCapabilities: unknown[] = safeParseJson(plan.allowedCapabilities, []);

  return {
    id: plan.id,
    key: plan.key,
    name: plan.name,
    description: plan.description ?? '',
    status: plan.status,
    billingType: plan.billingType,
    sortOrder: plan.sortOrder,
    isPopular: plan.isPopular,
    trialDays: plan.trialDays,
    monthlyPrice: plan.monthlyPrice,
    annualPrice: plan.annualPrice,
    annualSavings: plan.annualSavings,
    monthlyCredits: plan.monthlyCredits,
    oneTimeCredits: plan.oneTimeCredits,
    storageMb: plan.storageMb,
    allowedModelTypes: rawModelTypes
      .filter((v): v is string => typeof v === 'string'),
    allowedCapabilities: rawCapabilities
      .filter((v): v is string => typeof v === 'string'),
    features: rawFeatures
      .map(parsePlanFeature)
      .filter((f): f is PlanFeature => f !== null),
    highlightedFeatures: rawHighlighted
      .filter((v): v is string => typeof v === 'string'),
    limits: (plan.planLimits ?? []).map((pl) => ({
      resource: pl.resource,
      limitValue: pl.limitValue,
      label: pl.label ?? '',
    })),
    featureFlags: (plan.featureFlags ?? []).map((ff) => ({
      featureKey: ff.featureKey,
      label: ff.label,
      description: ff.description ?? '',
      enabled: ff.enabled,
    })),
  };
}

// ---------------------------------------------------------------------------
// Core query functions (with cache)
// ---------------------------------------------------------------------------

const PLAN_INCLUDE = {
  planLimits: true,
  featureFlags: true,
} as const;

/**
 * Returns all plans with status='active', ordered by sortOrder ascending,
 * with their limits and feature flags included.
 *
 * Results are cached in-memory for 30 seconds.
 */
export async function getActivePlans(): Promise<PlanData[]> {
  const cacheKey = 'active_plans';
  const cached = getCached<PlanData[]>(cacheKey);
  if (cached) return cached;

  const rawPlans = await db.plan.findMany({
    where: { status: 'active' },
    orderBy: { sortOrder: 'asc' },
    include: PLAN_INCLUDE,
  });

  const plans = rawPlans.map(formatPlanFromDb);
  setCache(cacheKey, plans);
  return plans;
}

/**
 * Get a single plan by its unique key (e.g. 'free', 'pro', 'business').
 *
 * Results are cached in-memory for 30 seconds.
 * Returns `null` if no matching plan is found.
 */
export async function getPlanByKey(key: string): Promise<PlanData | null> {
  if (!key || typeof key !== 'string') return null;

  const cacheKey = `plan:key:${key}`;
  const cached = getCached<PlanData>(cacheKey);
  if (cached) return cached;

  // Fast path: look up from the cached active-plans list first
  const activePlans = getCached<PlanData[]>('active_plans');
  if (activePlans) {
    const found = activePlans.find((p) => p.key === key);
    if (found) {
      setCache(cacheKey, found);
      return found;
    }
  }

  const raw = await db.plan.findUnique({
    where: { key },
    include: PLAN_INCLUDE,
  });

  if (!raw) return null;
  const plan = formatPlanFromDb(raw);
  setCache(cacheKey, plan);
  return plan;
}

/**
 * Get a single plan by its database ID.
 *
 * Results are cached in-memory for 30 seconds.
 * Returns `null` if no matching plan is found.
 */
export async function getPlanById(id: string): Promise<PlanData | null> {
  if (!id || typeof id !== 'string') return null;

  const cacheKey = `plan:id:${id}`;
  const cached = getCached<PlanData>(cacheKey);
  if (cached) return cached;

  // Fast path: look up from the cached active-plans list first
  const activePlans = getCached<PlanData[]>('active_plans');
  if (activePlans) {
    const found = activePlans.find((p) => p.id === id);
    if (found) {
      setCache(cacheKey, found);
      return found;
    }
  }

  const raw = await db.plan.findUnique({
    where: { id },
    include: PLAN_INCLUDE,
  });

  if (!raw) return null;
  const plan = formatPlanFromDb(raw);
  setCache(cacheKey, plan);
  return plan;
}

// ---------------------------------------------------------------------------
// Workspace plan helpers
// ---------------------------------------------------------------------------

/**
 * Get the current plan for a workspace.
 *
 * Resolves the workspace's `plan` field (a plan key string) to the full
 * `PlanData` record. Falls back to the 'free' plan if the workspace's
 * plan key doesn't match any database record.
 */
export async function getWorkspacePlan(workspaceId: string): Promise<PlanData | null> {
  if (!workspaceId || typeof workspaceId !== 'string') return null;

  const workspace = await db.workspace.findUnique({
    where: { id: workspaceId },
    select: { plan: true },
  });

  if (!workspace) return null;

  const plan = await getPlanByKey(workspace.plan);
  // If the workspace's plan key doesn't exist, fall back to 'free'
  if (!plan && workspace.plan !== 'free') {
    return getPlanByKey('free');
  }
  return plan;
}

// ---------------------------------------------------------------------------
// Resource → count query mapping
// ---------------------------------------------------------------------------

/**
 * Maps a PlanLimit resource key to a Prisma count query for a workspace.
 * Returns the current count, or -1 if the resource is not recognised.
 */
async function countWorkspaceResource(
  workspaceId: string,
  resource: string,
): Promise<number> {
  switch (resource) {
    case 'team_members':
      return db.workspaceMember.count({
        where: { workspaceId },
      });

    case 'projects':
      return db.project.count({
        where: { workspaceId },
      });

    case 'agents': {
      // Agents belong to projects, which belong to the workspace
      const agentProjectRows = await db.project.findMany({
        where: { workspaceId },
        select: { id: true },
      });
      const agentProjectIds = agentProjectRows.map((p) => p.id);

      if (agentProjectIds.length === 0) return 0;
      return db.agent.count({
        where: { projectId: { in: agentProjectIds } },
      });
    }

    case 'chatbots': {
      // Chatbots are agents that have widget conversations
      const chatbotProjectRows = await db.project.findMany({
        where: { workspaceId },
        select: { id: true },
      });
      const chatbotProjectIds = chatbotProjectRows.map((p) => p.id);

      if (chatbotProjectIds.length === 0) return 0;
      return db.agent.count({
        where: {
          projectId: { in: chatbotProjectIds },
          widgetConversations: { some: {} },
        },
      });
    }

    case 'workflows':
      return db.workflow.count({
        where: { workspaceId },
      });

    case 'api_keys': {
      // ApiKey is per-user, so count keys belonging to workspace members
      const apiKeyMemberRows = await db.workspaceMember.findMany({
        where: { workspaceId },
        select: { userId: true },
      });
      const apiKeyUserIds = apiKeyMemberRows.map((m) => m.userId);

      if (apiKeyUserIds.length === 0) return 0;
      return db.apiKey.count({
        where: { userId: { in: apiKeyUserIds } },
      });
    }

    case 'knowledge_bases': {
      // Knowledge bases can be in a project or at the user level
      const kbProjectRows = await db.project.findMany({
        where: { workspaceId },
        select: { id: true },
      });
      const kbProjectIds = kbProjectRows.map((p) => p.id);

      const kbMemberRows = await db.workspaceMember.findMany({
        where: { workspaceId },
        select: { userId: true },
      });
      const kbUserIds = kbMemberRows.map((m) => m.userId);

      if (kbProjectIds.length === 0 && kbUserIds.length === 0) return 0;

      const orConditions: Array<Record<string, unknown>> = [];
      if (kbProjectIds.length > 0) {
        orConditions.push({ projectId: { in: kbProjectIds } });
      }
      if (kbUserIds.length > 0) {
        orConditions.push({ userId: { in: kbUserIds }, projectId: null });
      }

      return db.knowledgeBase.count({
        where: { OR: orConditions },
      });
    }

    default:
      return -1; // unknown resource
  }
}

// ---------------------------------------------------------------------------
// checkPlanLimit
// ---------------------------------------------------------------------------

/**
 * Check if a workspace has reached a plan limit for a given resource.
 *
 * @example
 * ```ts
 * const check = await checkPlanLimit(workspaceId, 'team_members');
 * // { allowed: true, current: 3, limit: 10, label: 'Team Members' }
 * ```
 */
export async function checkPlanLimit(
  workspaceId: string,
  resource: string,
): Promise<PlanLimitCheck> {
  // Default denial for missing inputs
  if (!workspaceId || !resource) {
    return { allowed: false, current: 0, limit: 0, label: resource ?? '' };
  }

  const plan = await getWorkspacePlan(workspaceId);
  if (!plan) {
    return { allowed: false, current: 0, limit: 0, label: resource };
  }

  // Find the limit definition for this resource
  const limitDef = plan.limits.find((l) => l.resource === resource);

  // If no explicit limit is defined, allow by default
  if (!limitDef) {
    return { allowed: true, current: 0, limit: -1, label: resource };
  }

  const { limitValue, label } = limitDef;

  // -1 means unlimited
  if (limitValue === -1) {
    return { allowed: true, current: 0, limit: -1, label };
  }

  // Count current usage
  const current = await countWorkspaceResource(workspaceId, resource);

  // If we couldn't count the resource, deny by default
  if (current === -1) {
    return { allowed: false, current: 0, limit: limitValue, label };
  }

  return {
    allowed: current < limitValue,
    current,
    limit: limitValue,
    label,
  };
}

// ---------------------------------------------------------------------------
// checkPlanFeature
// ---------------------------------------------------------------------------

/**
 * Check if a workspace's plan has a specific feature flag enabled.
 *
 * Returns `false` if the workspace or plan doesn't exist, or if the
 * feature key is not found on the plan (denied by default).
 */
export async function checkPlanFeature(
  workspaceId: string,
  featureKey: string,
): Promise<boolean> {
  if (!workspaceId || !featureKey) return false;

  const plan = await getWorkspacePlan(workspaceId);
  if (!plan) return false;

  const flag = plan.featureFlags.find((f) => f.featureKey === featureKey);
  // If the flag doesn't exist on this plan, deny by default
  return flag?.enabled ?? false;
}

// ---------------------------------------------------------------------------
// getPlanComparison
// ---------------------------------------------------------------------------

/**
 * Returns all active plans formatted for the pricing comparison table.
 *
 * This is a convenience wrapper around `getActivePlans()` that returns the
 * same `PlanData[]` with all limits and feature flags already included.
 */
export async function getPlanComparison(): Promise<PlanData[]> {
  return getActivePlans();
}

// ---------------------------------------------------------------------------
// canUseModel
// ---------------------------------------------------------------------------

/**
 * Check if a workspace's plan allows using a specific AI model type
 * and optional capabilities.
 *
 * @param workspaceId  - The workspace to check.
 * @param providerType - The AI provider type (e.g. 'openai', 'anthropic', 'google').
 * @param capabilities - Optional list of capabilities required (e.g. ['vision', 'reasoning']).
 *
 * - If `allowedModelTypes` is empty on the plan, all model types are allowed.
 * - If `allowedCapabilities` is empty on the plan, all capabilities are allowed.
 */
export async function canUseModel(
  workspaceId: string,
  providerType: string,
  capabilities?: string[],
): Promise<boolean> {
  if (!workspaceId || !providerType) return false;

  const plan = await getWorkspacePlan(workspaceId);
  if (!plan) return false;

  // Check model type — empty array means all types are allowed
  if (plan.allowedModelTypes.length > 0) {
    if (!plan.allowedModelTypes.includes(providerType)) {
      return false;
    }
  }

  // Check capabilities — empty array means all capabilities are allowed
  if (capabilities && capabilities.length > 0 && plan.allowedCapabilities.length > 0) {
    // All requested capabilities must be present in the plan's allowed list
    const hasAll = capabilities.every((cap) =>
      plan.allowedCapabilities.includes(cap),
    );
    if (!hasAll) return false;
  }

  return true;
}

// ---------------------------------------------------------------------------
// Price formatting utilities
// ---------------------------------------------------------------------------

/**
 * Format a price in cents to a display string.
 *
 * @example
 * ```ts
 * formatPriceCents(4900)  // '$49.00'
 * formatPriceCents(0)     // 'Free'
 * formatPriceCents(47000) // '$470.00'
 * ```
 */
export function formatPriceCents(cents: number): string {
  if (typeof cents !== 'number' || !Number.isFinite(cents)) return 'Free';
  if (cents <= 0) return 'Free';
  return `$${(cents / 100).toFixed(2)}`;
}

/**
 * Calculate the monthly equivalent of an annual price.
 *
 * @param annualPriceCents - Annual price in cents.
 * @returns Monthly equivalent in cents, rounded to the nearest cent.
 *
 * @example
 * ```ts
 * getAnnualMonthly(47000) // 3917  ($39.17/mo when billed annually)
 * ```
 */
export function getAnnualMonthly(annualPriceCents: number): number {
  if (typeof annualPriceCents !== 'number' || !Number.isFinite(annualPriceCents)) return 0;
  if (annualPriceCents <= 0) return 0;
  return Math.round(annualPriceCents / 12);
}

import { NextResponse } from 'next/server';
import { getActivePlans, type PlanData } from '@/lib/plan-service';

// ---------------------------------------------------------------------------
// GET /api/plans/compare — Public endpoint, plan comparison matrix
// ---------------------------------------------------------------------------

export async function GET() {
  try {
    const plans = await getActivePlans();

    // Collect all unique feature flag keys across all plans
    const featureKeySet = new Set<string>();
    for (const plan of plans) {
      for (const ff of plan.featureFlags) {
        featureKeySet.add(ff.featureKey);
      }
    }
    const allFeatureKeys = Array.from(featureKeySet);

    // Collect all unique limit resource keys across all plans
    const limitKeySet = new Set<string>();
    for (const plan of plans) {
      for (const l of plan.limits) {
        limitKeySet.add(l.resource);
      }
    }
    const allLimitKeys = Array.from(limitKeySet);

    // Build the comparison matrix for feature flags
    // Each row: { key, label, description, plans: { [planId]: { enabled, label } } }
    const featureMatrix = allFeatureKeys.map((featureKey) => {
      const firstOccurrence = plans.find((p) =>
        p.featureFlags.some((ff) => ff.featureKey === featureKey),
      );
      const reference = firstOccurrence?.featureFlags.find(
        (ff) => ff.featureKey === featureKey,
      );

      const planValues: Record<string, { enabled: boolean; label: string }> = {};
      for (const plan of plans) {
        const ff = plan.featureFlags.find((f) => f.featureKey === featureKey);
        if (ff) {
          planValues[plan.id] = { enabled: ff.enabled, label: ff.label };
        } else {
          planValues[plan.id] = { enabled: false, label: '' };
        }
      }

      return {
        key: featureKey,
        label: reference?.label ?? featureKey,
        description: reference?.description ?? '',
        plans: planValues,
      };
    });

    // Build the comparison matrix for limits
    const limitMatrix = allLimitKeys.map((resource) => {
      const firstOccurrence = plans.find((p) =>
        p.limits.some((l) => l.resource === resource),
      );
      const reference = firstOccurrence?.limits.find(
        (l) => l.resource === resource,
      );

      const planValues: Record<string, { limitValue: number; label: string }> = {};
      for (const plan of plans) {
        const l = plan.limits.find((lim) => lim.resource === resource);
        if (l) {
          planValues[plan.id] = { limitValue: l.limitValue, label: l.label };
        } else {
          planValues[plan.id] = { limitValue: -1, label: '' };
        }
      }

      return {
        resource,
        label: reference?.label ?? resource,
        plans: planValues,
      };
    });

    return NextResponse.json({
      plans: plans.map((p) => ({
        id: p.id,
        key: p.key,
        name: p.name,
        description: p.description,
        billingType: p.billingType,
        sortOrder: p.sortOrder,
        isPopular: p.isPopular,
        trialDays: p.trialDays,
        monthlyPrice: p.monthlyPrice,
        annualPrice: p.annualPrice,
        annualSavings: p.annualSavings,
        monthlyCredits: p.monthlyCredits,
        oneTimeCredits: p.oneTimeCredits,
        storageMb: p.storageMb,
        features: p.features,
        highlightedFeatures: p.highlightedFeatures,
      })),
      featureMatrix,
      limitMatrix,
    });
  } catch (error) {
    console.error('Public plans compare GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Check,
  X,
  Star,
  Zap,
  Shield,
  Users,
  Bot,
  Sparkles,
  ArrowRight,
  ChevronDown,
  Crown,
} from 'lucide-react';
import { toast } from 'sonner';

// ─── Types ───────────────────────────────────────────────────────────────────

interface PlanComparisonProps {
  currentPlanKey?: string;
  onSelectPlan?: (planKey: string, billingCycle: 'monthly' | 'annual') => void;
  compact?: boolean;
  className?: string;
}

interface Plan {
  id: string;
  key: string;
  name: string;
  description: string;
  monthlyPrice: number; // cents
  annualPrice: number; // cents
  annualSavings: number; // percent
  monthlyCredits: number;
  storageMb: number;
  isPopular: boolean;
  billingType: string;
  trialDays: number;
  highlightedFeatures: string[];
}

interface FeatureEntry {
  featureKey: string;
  label: string;
  enabled: boolean;
  value?: string;
  category?: string;
}

interface LimitEntry {
  resource: string;
  limitValue: string | number;
  label: string;
  category?: string;
}

interface CompareResponse {
  plans: Plan[];
  featureMatrix: Record<string, FeatureEntry[]>;
  limitMatrix: Record<string, LimitEntry[]>;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const PLAN_ICONS: Record<string, React.ElementType> = {
  free: Sparkles,
  starter: Zap,
  pro: Star,
  business: Shield,
  enterprise: Crown,
};

function getPlanIcon(key: string): React.ElementType {
  const normalized = key.toLowerCase();
  for (const [k, Icon] of Object.entries(PLAN_ICONS)) {
    if (normalized.includes(k)) return Icon;
  }
  return Sparkles;
}

function formatPrice(cents: number): string {
  return (cents / 100).toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

function formatStorage(mb: number): string {
  if (mb >= 1024) return `${(mb / 1024).toFixed(mb % 1024 === 0 ? 0 : 1)} GB`;
  return `${mb} MB`;
}

function formatCredits(credits: number): string {
  if (credits >= 1000000) return `${(credits / 1000000).toFixed(1)}M`;
  if (credits >= 1000) return `${(credits / 1000).toFixed(credits % 1000 === 0 ? 0 : 1)}K`;
  return String(credits);
}

// Feature category heuristics
function categorizeFeature(key: string, label: string): string {
  const k = key.toLowerCase();
  const l = label.toLowerCase();
  if (
    k.includes('limit') ||
    k.includes('storage') ||
    k.includes('credit') ||
    k.includes('workspace') ||
    k.includes('team') ||
    k.includes('member') ||
    k.includes('seat') ||
    l.includes('limit') ||
    l.includes('storage') ||
    l.includes('credit')
  )
    return 'Limits';
  if (
    k.includes('support') ||
    k.includes('sla') ||
    l.includes('support') ||
    l.includes('sla') ||
    l.includes('response time')
  )
    return 'Support';
  if (
    k.includes('model') ||
    k.includes('ai') ||
    k.includes('gpt') ||
    k.includes('claude') ||
    k.includes('llm') ||
    k.includes('token') ||
    l.includes('model') ||
    l.includes('ai') ||
    l.includes('gpt') ||
    l.includes('claude')
  )
    return 'AI & Models';
  return 'Features';
}

const CATEGORY_ORDER = ['Limits', 'Features', 'AI & Models', 'Support'];

// ─── Skeleton ────────────────────────────────────────────────────────────────

function PlanCardSkeleton() {
  return (
    <div className="rounded-xl border bg-white p-6 flex flex-col gap-4">
      <Skeleton className="h-5 w-24" />
      <Skeleton className="h-8 w-32" />
      <Skeleton className="h-4 w-full" />
      <div className="flex flex-col gap-2 mt-2">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-4/5" />
        <Skeleton className="h-4 w-3/5" />
      </div>
      <Skeleton className="h-10 w-full mt-4 rounded-md" />
    </div>
  );
}

// ─── Plan Card ───────────────────────────────────────────────────────────────

function PlanCard({
  plan,
  isAnnual,
  isCurrent,
  onSelect,
}: {
  plan: Plan;
  isAnnual: boolean;
  isCurrent: boolean;
  onSelect: () => void;
}) {
  const isFree = plan.billingType === 'free' || plan.monthlyPrice === 0;
  const isEnterprise = plan.billingType === 'enterprise';
  const isPopular = plan.isPopular;
  const planIconKey = (Object.keys(PLAN_ICONS).find((k) => plan.key.toLowerCase().includes(k))) || 'free';
  const PlanIcon = PLAN_ICONS[planIconKey] || Sparkles;
  const price = isAnnual ? plan.annualPrice : plan.monthlyPrice;

  const cardClass = cn(
    'relative flex flex-col rounded-xl border-2 p-6 transition-all duration-200',
    isFree && 'border-border/60 bg-white',
    !isFree && !isEnterprise &&
      'border-border shadow-md hover:shadow-lg hover:border-border/80',
    isPopular && 'border-emerald-500/70 shadow-lg shadow-emerald-500/5',
    isEnterprise && 'border-border shadow-md hover:shadow-lg',
    isCurrent && 'ring-2 ring-primary/20 ring-offset-2'
  );

  const ctaVariant = (() => {
    if (isEnterprise) return 'outline' as const;
    if (isPopular) return 'default' as const;
    if (isFree) return 'outline' as const;
    return 'outline' as const;
  })();

  const ctaLabel = (() => {
    if (isEnterprise) return 'Contact Sales';
    if (isFree && isCurrent) return 'Current Plan';
    if (isCurrent) return 'Current Plan';
    if (isFree) return 'Get Started';
    return 'Upgrade';
  })();

  return (
    <div className={cardClass}>
      {/* Badges */}
      <div className="flex items-center gap-2 mb-4">
        <PlanIcon className="size-5 text-muted-foreground" />
        <span className="font-semibold text-sm text-muted-foreground uppercase tracking-wider">
          {plan.name}
        </span>
      </div>

      {isPopular && (
        <Badge className="absolute -top-3 left-1/2 -translate-x-1/2 bg-emerald-500 text-white border-0 px-3 py-0.5 text-xs font-semibold shadow-sm">
          Most Popular
        </Badge>
      )}

      {isCurrent && (
        <Badge
          variant="secondary"
          className="absolute -top-3 right-4 bg-primary/10 text-primary border-primary/20 px-2.5 py-0.5 text-[11px] font-medium"
        >
          Current Plan
        </Badge>
      )}

      {/* Price */}
      <div className="mt-2 mb-1">
        {isEnterprise ? (
          <div className="flex items-baseline gap-1">
            <span className="text-3xl font-bold tracking-tight text-foreground">
              Custom
            </span>
          </div>
        ) : isFree ? (
          <div className="flex items-baseline gap-1">
            <span className="text-4xl font-bold tracking-tight text-foreground">
              $0
            </span>
          </div>
        ) : (
          <div className="flex items-baseline gap-1">
            <span className="text-4xl font-bold tracking-tight text-foreground">
              ${formatPrice(price)}
            </span>
            <span className="text-sm text-muted-foreground">
              /{isAnnual ? 'year' : 'month'}
            </span>
          </div>
        )}

        {isAnnual && !isFree && !isEnterprise && plan.annualSavings > 0 && (
          <Badge
            variant="secondary"
            className="mt-2 bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-50 text-[11px] font-medium px-2 py-0.5"
          >
            Save {plan.annualSavings}%
          </Badge>
        )}
      </div>

      {plan.description && (
        <p className="text-sm text-muted-foreground mb-4 leading-relaxed">
          {plan.description}
        </p>
      )}

      {/* Quick stats */}
      <div className="flex items-center gap-4 text-xs text-muted-foreground mb-4">
        <div className="flex items-center gap-1">
          <Bot className="size-3.5" />
          <span>{formatCredits(plan.monthlyCredits)} credits/mo</span>
        </div>
        <div className="flex items-center gap-1">
          <Shield className="size-3.5" />
          <span>{formatStorage(plan.storageMb)}</span>
        </div>
      </div>

      {/* Features list */}
      <ul className="flex flex-col gap-2.5 mb-6 flex-1">
        {plan.highlightedFeatures.map((feature, i) => (
          <li key={i} className="flex items-start gap-2.5 text-sm">
            <Check className="size-4 text-emerald-500 mt-0.5 shrink-0" />
            <span className="text-foreground/80 leading-snug">{feature}</span>
          </li>
        ))}
      </ul>

      {/* Trial info */}
      {plan.trialDays > 0 && !isFree && (
        <p className="text-xs text-muted-foreground text-center mb-3">
          {plan.trialDays}-day free trial included
        </p>
      )}

      {/* CTA */}
      <Button
        variant={ctaVariant}
        size="lg"
        className={cn(
          'w-full rounded-lg font-medium',
          isPopular &&
            'bg-emerald-500 hover:bg-emerald-600 text-white shadow-sm shadow-emerald-500/20'
        )}
        disabled={isCurrent}
        onClick={onSelect}
      >
        {ctaLabel}
        {!isCurrent && !isEnterprise && (
          <ArrowRight className="size-4 ml-0.5" />
        )}
        {isEnterprise && <Users className="size-4 ml-0.5" />}
      </Button>
    </div>
  );
}

// ─── Comparison Table ────────────────────────────────────────────────────────

function ComparisonTable({
  plans,
  featureMatrix,
  limitMatrix,
}: {
  plans: Plan[];
  featureMatrix: Record<string, FeatureEntry[]>;
  limitMatrix: Record<string, LimitEntry[]>;
}) {
  // Build unified rows grouped by category
  const rows = useMemo(() => {
    const categoryMap = new Map<
      string,
      Array<{
        key: string;
        label: string;
        values: Record<string, string | boolean>;
      }>
    >();

    // Process limits
    const limitKeys = new Set<string>();
    for (const planId of Object.keys(limitMatrix)) {
      for (const entry of limitMatrix[planId]) {
        if (!limitKeys.has(entry.resource)) {
          limitKeys.add(entry.resource);
          const cat = entry.category || categorizeFeature(entry.resource, entry.label);
          if (!categoryMap.has(cat)) categoryMap.set(cat, []);
          categoryMap.get(cat)!.push({
            key: entry.resource,
            label: entry.label,
            values: {},
          });
        }
        const row = categoryMap
          .get(entry.category || 'Limits')!
          .find((r) => r.key === entry.resource);
        if (row) {
          row.values[planId] = String(entry.limitValue);
        }
      }
    }

    // Process features
    const featureKeys = new Set<string>();
    for (const planId of Object.keys(featureMatrix)) {
      for (const entry of featureMatrix[planId]) {
        if (!featureKeys.has(entry.featureKey)) {
          featureKeys.add(entry.featureKey);
          const cat =
            entry.category || categorizeFeature(entry.featureKey, entry.label);
          if (!categoryMap.has(cat)) categoryMap.set(cat, []);
          categoryMap.get(cat)!.push({
            key: entry.featureKey,
            label: entry.label,
            values: {},
          });
        }
        const row = categoryMap
          .get(entry.category || 'Features')!
          .find((r) => r.key === entry.featureKey);
        if (row) {
          row.values[planId] = entry.value || entry.enabled;
        }
      }
    }

    // Sort categories in defined order
    const sorted = new Map<string, typeof categoryMap extends Map<string, infer V> ? V : never>();
    for (const cat of CATEGORY_ORDER) {
      if (categoryMap.has(cat)) sorted.set(cat, categoryMap.get(cat)!);
    }
    // Add any remaining categories
    for (const [cat, entries] of categoryMap) {
      if (!sorted.has(cat)) sorted.set(cat, entries);
    }

    return sorted;
  }, [featureMatrix, limitMatrix]);

  return (
    <div className="mt-16">
      <div className="rounded-xl border bg-white overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent bg-muted/30">
                <TableHead className="sticky left-0 z-10 bg-muted/30 min-w-[200px] w-[240px]">
                  Feature
                </TableHead>
                {plans.map((plan) => (
                  <TableHead
                    key={plan.id}
                    className="text-center min-w-[120px]"
                  >
                    <span className="font-semibold text-foreground">
                      {plan.name}
                    </span>
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {Array.from(rows.entries()).map(
                ([category, features], catIdx) => (
                  <>
                    {/* Category header row */}
                    <TableRow
                      key={`cat-${category}`}
                      className="bg-muted/50 hover:bg-muted/50"
                    >
                      <TableCell
                        colSpan={plans.length + 1}
                        className="sticky left-0 z-10 bg-muted/50 py-2.5"
                      >
                        <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                          {category}
                        </span>
                      </TableCell>
                    </TableRow>
                    {/* Feature rows */}
                    {features.map((feature, fIdx) => (
                      <TableRow
                        key={feature.key}
                        className={cn(
                          'group',
                          (catIdx + fIdx) % 2 === 0 && 'bg-white',
                          (catIdx + fIdx) % 2 !== 0 && 'bg-muted/20'
                        )}
                      >
                        <TableCell className="sticky left-0 z-10 group-[.bg-muted\/20]:bg-muted/20 group-[.bg-white]:bg-white font-medium text-sm text-foreground/90">
                          {feature.label}
                        </TableCell>
                        {plans.map((plan) => {
                          const val = feature.values[plan.id];
                          return (
                            <TableCell
                              key={plan.id}
                              className="text-center"
                            >
                              {typeof val === 'boolean' ? (
                                val ? (
                                  <Check className="size-4 text-emerald-500 mx-auto" />
                                ) : (
                                  <X className="size-4 text-muted-foreground/40 mx-auto" />
                                )
                              ) : val === 'true' ? (
                                <Check className="size-4 text-emerald-500 mx-auto" />
                              ) : val === 'false' || val === '-' ? (
                                <X className="size-4 text-muted-foreground/40 mx-auto" />
                              ) : val === 'Unlimited' ||
                                val === 'unlimited' ? (
                                <span className="text-sm font-medium text-emerald-600">
                                  Unlimited
                                </span>
                              ) : (
                                <span className="text-sm text-muted-foreground">
                                  {val}
                                </span>
                              )}
                            </TableCell>
                          );
                        })}
                      </TableRow>
                    ))}
                  </>
                )
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}

// ─── Main Component ──────────────────────────────────────────────────────────

export function PlanComparison({
  currentPlanKey,
  onSelectPlan,
  compact = false,
  className,
}: PlanComparisonProps) {
  const [data, setData] = useState<CompareResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isAnnual, setIsAnnual] = useState(false);
  const [tableOpen, setTableOpen] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/plans/compare');
      if (!res.ok) throw new Error('Failed to load plans');
      const json: CompareResponse = await res.json();
      setData(json);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Failed to load plans'
      );
    }
    finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const plans = data?.plans ?? [];

  const handleSelect = useCallback(
    (plan: Plan) => {
      if (plan.key === currentPlanKey) return;
      if (plan.billingType === 'enterprise') {
        toast.info('Our sales team will reach out to you shortly!');
        return;
      }
      onSelectPlan?.(plan.key, isAnnual ? 'annual' : 'monthly');
      toast.success(
        `Switching to ${plan.name} ${isAnnual ? 'annual' : 'monthly'} plan…`
      );
    },
    [currentPlanKey, isAnnual, onSelectPlan]
  );

  return (
    <section className={cn('w-full', className)}>
      {/* ── Header ─────────────────────────────────────────────────── */}
      <div className="text-center mb-10">
        <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          Choose Your Plan
        </h2>
        <p className="mt-3 text-muted-foreground text-base sm:text-lg max-w-xl mx-auto">
          Scale as you grow. All plans include core AI features.
        </p>

        {/* Billing cycle toggle */}
        <div className="flex items-center justify-center gap-3 mt-6">
          <span
            className={cn(
              'text-sm font-medium transition-colors',
              !isAnnual ? 'text-foreground' : 'text-muted-foreground'
            )}
          >
            Monthly
          </span>
          <Switch
            checked={isAnnual}
            onCheckedChange={setIsAnnual}
            aria-label="Toggle annual billing"
          />
          <span
            className={cn(
              'text-sm font-medium transition-colors',
              isAnnual ? 'text-foreground' : 'text-muted-foreground'
            )}
          >
            Annual
          </span>
          {isAnnual && (
            <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-50 text-[11px] font-medium ml-1">
              Save up to 20%
            </Badge>
          )}
        </div>
      </div>

      {/* ── Loading State ───────────────────────────────────────────── */}
      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6 max-w-6xl mx-auto">
          <PlanCardSkeleton />
          <PlanCardSkeleton />
          <PlanCardSkeleton />
          <PlanCardSkeleton />
        </div>
      )}

      {/* ── Error State ─────────────────────────────────────────────── */}
      {error && !loading && (
        <div className="text-center py-12">
          <p className="text-destructive font-medium">{error}</p>
          <Button
            variant="outline"
            size="sm"
            className="mt-4"
            onClick={fetchData}
          >
            Try again
          </Button>
        </div>
      )}

      {/* ── Plan Cards ──────────────────────────────────────────────── */}
      {!loading && !error && plans.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6 max-w-6xl mx-auto items-start">
          {plans.map((plan) => (
            <PlanCard
              key={plan.id}
              plan={plan}
              isAnnual={isAnnual}
              isCurrent={plan.key === currentPlanKey}
              onSelect={() => handleSelect(plan)}
            />
          ))}
        </div>
      )}

      {/* ── Comparison Table ────────────────────────────────────────── */}
      {!compact && !loading && !error && data && (
        <Collapsible open={tableOpen} onOpenChange={setTableOpen}>
          <div className="text-center mt-12">
            <CollapsibleTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="text-muted-foreground hover:text-foreground gap-2 mx-auto"
              >
                <span className="text-sm font-medium">
                  {tableOpen
                    ? 'Hide'
                    : 'Compare all features'}
                </span>
                <ChevronDown
                  className={cn(
                    'size-4 transition-transform duration-200',
                    tableOpen && 'rotate-180'
                  )}
                />
              </Button>
            </CollapsibleTrigger>
          </div>
          <CollapsibleContent className="mt-4">
            <ComparisonTable
              plans={plans}
              featureMatrix={data.featureMatrix}
              limitMatrix={data.limitMatrix}
            />
          </CollapsibleContent>
        </Collapsible>
      )}
    </section>
  );
}

export default PlanComparison;

'use client';

import { useEffect, useState, useCallback } from 'react';
import { authHeaders } from '@/hooks/use-auth-headers';
import { toast } from 'sonner';

// shadcn/ui
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Checkbox } from '@/components/ui/checkbox';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardFooter,
} from '@/components/ui/card';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

// lucide-react
import {
  Plus,
  Pencil,
  Trash2,
  Star,
  Shield,
  Settings2,
  CreditCard,
  Users,
  Bot,
  Workflow,
  Key,
  BookOpen,
  Sparkles,
  ChevronRight,
  Save,
  X,
  Loader2,
} from 'lucide-react';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface ResourceLimit {
  resource: string;
  limitValue: number;
  label: string;
}

interface FeatureFlagEntry {
  featureKey: string;
  label: string;
  description: string;
  enabled: boolean;
}

interface ComparisonFeature {
  key: string;
  label: string;
  value: string;
  type: 'boolean' | 'text' | 'number';
}

interface Plan {
  id: string;
  name: string;
  key: string;
  description: string;
  status: 'active' | 'draft' | 'archived';
  billingType: 'monthly' | 'annual' | 'one_time' | 'free';
  sortOrder: number;
  isPopular: boolean;
  trialDays: number;
  monthlyPrice: number;
  annualPrice: number;
  annualSavings: number;
  storageMb: number;
  monthlyCredits: number;
  oneTimeCredits: number;
  resourceLimits: ResourceLimit[];
  featureFlags: FeatureFlagEntry[];
  allowedModelTypes: string[];
  allowedCapabilities: string[];
  features: ComparisonFeature[];
  highlightedFeatures: string[];
  createdAt: string;
  updatedAt: string;
}

interface GlobalFeatureFlag {
  id: string;
  key: string;
  label: string;
  description: string;
  enabled: boolean;
  environments: string[];
  rolloutPercentage: number;
  createdAt: string;
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const RESOURCE_OPTIONS = [
  { value: 'team_members', label: 'Team Members', icon: Users },
  { value: 'projects', label: 'Projects', icon: Settings2 },
  { value: 'agents', label: 'Agents', icon: Bot },
  { value: 'chatbots', label: 'Chatbots', icon: Bot },
  { value: 'workflows', label: 'Workflows', icon: Workflow },
  { value: 'api_keys', label: 'API Keys', icon: Key },
  { value: 'knowledge_bases', label: 'Knowledge Bases', icon: BookOpen },
] as const;

const MODEL_TYPES = [
  'openai',
  'anthropic',
  'google',
  'xai',
  'deepseek',
  'groq',
  'mistral',
  'cohere',
  'ollama',
] as const;

const CAPABILITIES = [
  'chat',
  'vision',
  'reasoning',
  'function_calling',
  'image',
  'video',
  'audio',
  'embedding',
] as const;

const DEFAULT_FEATURE_FLAGS: FeatureFlagEntry[] = [
  { featureKey: 'api_access', label: 'API Access', description: 'Access to the REST API', enabled: false },
  { featureKey: 'team_collaboration', label: 'Team Collaboration', description: 'Multi-user team features', enabled: false },
  { featureKey: 'custom_domains', label: 'Custom Domains', description: 'Use custom domains for chatbots', enabled: false },
  { featureKey: 'advanced_analytics', label: 'Advanced Analytics', description: 'Detailed analytics dashboard', enabled: false },
  { featureKey: 'priority_support', label: 'Priority Support', description: 'Priority email and chat support', enabled: false },
  { featureKey: 'white_label', label: 'White Label', description: 'Remove branding from chatbots', enabled: false },
  { featureKey: 'sso_saml', label: 'SSO / SAML', description: 'Single sign-on integration', enabled: false },
  { featureKey: 'audit_logs', label: 'Audit Logs', description: 'Detailed audit trail', enabled: false },
];

const RESOURCE_ICON_MAP: Record<string, React.ElementType> = {
  team_members: Users,
  projects: Settings2,
  agents: Bot,
  chatbots: Bot,
  workflows: Workflow,
  api_keys: Key,
  knowledge_bases: BookOpen,
};

const STATUS_STYLES: Record<string, string> = {
  active: 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30',
  draft: 'bg-yellow-500/15 text-yellow-500 border-yellow-500/30',
  archived: 'bg-zinc-500/15 text-zinc-400 border-zinc-500/30',
};

const BILLING_LABELS: Record<string, string> = {
  monthly: 'Monthly',
  annual: 'Annual',
  one_time: 'One-time',
  free: 'Free',
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function centsToDollars(cents: number | null | undefined): string {
  if (cents == null) return '$0.00';
  return `$${(cents / 100).toFixed(2)}`;
}

function dollarsToCents(dollars: string): number {
  const n = parseFloat(dollars);
  return isNaN(n) ? 0 : Math.round(n * 100);
}

function formatLimit(val: number): string {
  return val === -1 ? '\u221e' : String(val);
}

function createEmptyPlan(): Omit<Plan, 'id' | 'createdAt' | 'updatedAt'> {
  return {
    name: '',
    key: '',
    description: '',
    status: 'draft',
    billingType: 'monthly',
    sortOrder: 0,
    isPopular: false,
    trialDays: 0,
    monthlyPrice: 0,
    annualPrice: 0,
    annualSavings: 0,
    storageMb: 0,
    monthlyCredits: 0,
    oneTimeCredits: 0,
    resourceLimits: [],
    featureFlags: DEFAULT_FEATURE_FLAGS.map((f) => ({ ...f })),
    allowedModelTypes: [],
    allowedCapabilities: [],
    features: [],
    highlightedFeatures: [],
  };
}

// ---------------------------------------------------------------------------
// Highlighted Features Chip Input (sub-component)
// ---------------------------------------------------------------------------

function HighlightedFeaturesInput({
  values,
  onChange,
}: {
  values: string[];
  onChange: (v: string[]) => void;
}) {
  const [input, setInput] = useState('');

  const add = () => {
    const trimmed = input.trim();
    if (!trimmed) return;
    if (values.length >= 5) {
      toast.error('Maximum 5 highlighted features allowed');
      return;
    }
    if (values.includes(trimmed)) {
      toast.error('Feature already added');
      return;
    }
    onChange([...values, trimmed]);
    setInput('');
  };

  const remove = (idx: number) => {
    onChange(values.filter((_, i) => i !== idx));
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      add();
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Type a feature and press Enter"
          className="text-sm"
        />
        <Button variant="outline" size="sm" onClick={add} disabled={!input.trim()}>
          <Plus className="h-3.5 w-3.5" />
        </Button>
      </div>
      {values.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {values.map((v, idx) => (
            <Badge
              key={idx}
              variant="secondary"
              className="pl-2.5 pr-1 py-1.5 gap-1.5 text-sm"
            >
              <Sparkles className="h-3 w-3" />
              {v}
              <button
                type="button"
                onClick={() => remove(idx)}
                className="ml-0.5 rounded-full p-0.5 hover:bg-foreground/10 transition-colors"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}
      {values.length === 0 && (
        <p className="text-xs text-muted-foreground">
          No highlighted features. Add 3-5 key selling points.
        </p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main Component
// ---------------------------------------------------------------------------

export default function AdminPlanManager() {
  // Plan state
  const [plans, setPlans] = useState<Plan[]>([]);
  const [plansLoading, setPlansLoading] = useState(true);

  // Feature flag state
  const [flags, setFlags] = useState<GlobalFeatureFlag[]>([]);
  const [flagsLoading, setFlagsLoading] = useState(true);

  // Dialog state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<Partial<Plan> | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  // Flag dialog state
  const [flagDialogOpen, setFlagDialogOpen] = useState(false);
  const [newFlag, setNewFlag] = useState({
    key: '',
    label: '',
    description: '',
    enabled: true,
    environments: ['production'],
    rolloutPercentage: 100,
  });
  const [savingFlag, setSavingFlag] = useState(false);

  // Delete state
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // -----------------------------------------------------------------------
  // Data fetching
  // -----------------------------------------------------------------------

  const fetchPlans = useCallback(async () => {
    try {
      setPlansLoading(true);
      const res = await fetch('/api/admin/plans', { headers: authHeaders() });
      if (!res.ok) throw new Error(`Failed to fetch plans: ${res.status}`);
      const data = await res.json();
      setPlans(Array.isArray(data) ? data : data.plans ?? []);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load plans');
    } finally {
      setPlansLoading(false);
    }
  }, []);

  const fetchFlags = useCallback(async () => {
    try {
      setFlagsLoading(true);
      const res = await fetch('/api/admin/feature-flags', { headers: authHeaders() });
      if (!res.ok) throw new Error(`Failed to fetch feature flags: ${res.status}`);
      const data = await res.json();
      setFlags(
        Array.isArray(data) ? data : data.featureFlags ?? data.flags ?? [],
      );
    } catch (err) {
      console.error(err);
      toast.error('Failed to load feature flags');
    } finally {
      setFlagsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPlans();
    fetchFlags();
  }, [fetchPlans, fetchFlags]);

  // -----------------------------------------------------------------------
  // Plan CRUD
  // -----------------------------------------------------------------------

  const openCreatePlan = () => {
    setEditingPlan(createEmptyPlan());
    setIsEditing(false);
    setEditorOpen(true);
  };

  const openEditPlan = (plan: Plan) => {
    setEditingPlan({ ...plan });
    setIsEditing(true);
    setEditorOpen(true);
  };

  const savePlan = async () => {
    if (!editingPlan) return;
    const payload = { ...editingPlan };

    // Ensure arrays
    payload.resourceLimits = payload.resourceLimits ?? [];
    payload.featureFlags = payload.featureFlags ?? [];
    payload.allowedModelTypes = payload.allowedModelTypes ?? [];
    payload.allowedCapabilities = payload.allowedCapabilities ?? [];
    payload.features = payload.features ?? [];
    payload.highlightedFeatures = payload.highlightedFeatures ?? [];

    try {
      setSaving(true);
      const url = isEditing
        ? `/api/admin/plans/${editingPlan.id}`
        : '/api/admin/plans';
      const method = isEditing ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: authHeaders(),
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(
          body.error ?? body.message ?? `Save failed (${res.status})`,
        );
      }

      const saved = await res.json();
      const plan: Plan = saved.plan ?? saved;

      // Optimistic UI update
      if (isEditing) {
        setPlans((prev) => prev.map((p) => (p.id === plan.id ? plan : p)));
        toast.success(`Plan \u201c${plan.name}\u201d updated`);
      } else {
        setPlans((prev) =>
          [...prev, plan].sort((a, b) => a.sortOrder - b.sortOrder),
        );
        toast.success(`Plan \u201c${plan.name}\u201d created`);
      }

      setEditorOpen(false);
      setEditingPlan(null);
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to save plan',
      );
    } finally {
      setSaving(false);
    }
  };

  const deletePlan = async (id: string) => {
    try {
      setDeletingId(id);
      const res = await fetch(`/api/admin/plans/${id}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      if (!res.ok) throw new Error(`Delete failed (${res.status})`);

      setPlans((prev) => prev.filter((p) => p.id !== id));
      toast.success('Plan deleted');
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to delete plan',
      );
    } finally {
      setDeletingId(null);
    }
  };

  // -----------------------------------------------------------------------
  // Feature Flag CRUD
  // -----------------------------------------------------------------------

  const toggleFlag = async (flag: GlobalFeatureFlag) => {
    const next = !flag.enabled;
    // Optimistic update
    setFlags((prev) =>
      prev.map((f) => (f.id === flag.id ? { ...f, enabled: next } : f)),
    );
    try {
      const res = await fetch(`/api/admin/feature-flags/${flag.id}`, {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify({ ...flag, enabled: next }),
      });
      if (!res.ok) throw new Error();
      toast.success(`Flag \u201c${flag.label}\u201d ${next ? 'enabled' : 'disabled'}`);
    } catch {
      // Rollback on failure
      setFlags((prev) =>
        prev.map((f) => (f.id === flag.id ? { ...f, enabled: !next } : f)),
      );
      toast.error('Failed to toggle flag');
    }
  };

  const createFlag = async () => {
    if (!newFlag.key.trim()) {
      toast.error('Flag key is required');
      return;
    }
    try {
      setSavingFlag(true);
      const res = await fetch('/api/admin/feature-flags', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify(newFlag),
      });
      if (!res.ok) throw new Error();
      const saved = await res.json();
      const flag: GlobalFeatureFlag =
        saved.featureFlag ?? saved.flag ?? saved;
      setFlags((prev) => [...prev, flag]);
      toast.success(`Flag \u201c${flag.label || flag.key}\u201d created`);
      setFlagDialogOpen(false);
      setNewFlag({
        key: '',
        label: '',
        description: '',
        enabled: true,
        environments: ['production'],
        rolloutPercentage: 100,
      });
    } catch {
      toast.error('Failed to create feature flag');
    } finally {
      setSavingFlag(false);
    }
  };

  // -----------------------------------------------------------------------
  // Editor helpers
  // -----------------------------------------------------------------------

  const updateField = <K extends keyof Plan>(key: K, value: Plan[K]) => {
    if (!editingPlan) return;
    setEditingPlan((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  // -----------------------------------------------------------------------
  // Render: Plan Cards
  // -----------------------------------------------------------------------

  const renderPlanCards = () => {
    if (plansLoading) {
      return (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i} className="border-border/50">
              <CardHeader className="pb-3">
                <Skeleton className="h-5 w-32" />
                <Skeleton className="h-3 w-20 mt-1" />
              </CardHeader>
              <CardContent className="space-y-3">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-3 w-40" />
                <Skeleton className="h-16 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      );
    }

    if (plans.length === 0) {
      return (
        <Card className="border-border/50">
          <CardContent className="py-12 text-center">
            <Sparkles className="mx-auto h-10 w-10 text-muted-foreground/50" />
            <p className="mt-3 text-sm text-muted-foreground">
              No plans yet. Create your first subscription plan to get started.
            </p>
          </CardContent>
        </Card>
      );
    }

    return (
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {plans
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((plan) => {
            const Icon = RESOURCE_ICON_MAP[plan.resourceLimits?.[0]?.resource] ?? Shield;
            return (
              <Card
                key={plan.id}
                className={`relative border-border/50 transition-shadow hover:shadow-md ${plan.isPopular ? 'ring-1 ring-yellow-500/40' : ''}`}
              >
                {/* Popular badge */}
                {plan.isPopular && (
                  <div className="absolute -top-2.5 left-4">
                    <Badge className="bg-yellow-500/20 text-yellow-400 border-yellow-500/40 gap-1">
                      <Star className="h-3 w-3 fill-yellow-400" />
                      Popular
                    </Badge>
                  </div>
                )}

                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="space-y-1">
                      <CardTitle className="text-base flex items-center gap-2">
                        <Icon className="h-4 w-4 text-muted-foreground" />
                        {plan.name}
                      </CardTitle>
                      <p className="text-xs text-muted-foreground font-mono">
                        {plan.key}
                      </p>
                    </div>
                    <Badge
                      variant="outline"
                      className={STATUS_STYLES[plan.status] ?? ''}
                    >
                      {plan.status}
                    </Badge>
                  </div>
                </CardHeader>

                <CardContent className="space-y-3">
                  {/* Price & billing */}
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-bold">
                      {plan.billingType === 'free'
                        ? 'Free'
                        : centsToDollars(plan.monthlyPrice)}
                    </span>
                    {plan.billingType !== 'free' && plan.billingType !== 'one_time' && (
                      <span className="text-xs text-muted-foreground">
                        /{plan.billingType === 'annual' ? 'yr' : 'mo'}
                      </span>
                    )}
                    <Badge variant="outline" className="ml-auto text-xs">
                      {BILLING_LABELS[plan.billingType] ?? plan.billingType}
                    </Badge>
                  </div>

                  {plan.annualSavings > 0 && (
                    <p className="text-xs text-emerald-400">
                      Save {plan.annualSavings}% with annual billing
                    </p>
                  )}

                  {/* Credits */}
                  <div className="flex items-center gap-3 text-sm">
                    <span className="flex items-center gap-1 text-muted-foreground">
                      <CreditCard className="h-3.5 w-3.5" />
                      Credits:
                    </span>
                    <span className="font-medium">
                      {plan.monthlyCredits === -1
                        ? 'Unlimited'
                        : `${plan.monthlyCredits}/mo`}
                    </span>
                    {plan.oneTimeCredits > 0 && (
                      <span className="text-xs text-muted-foreground">
                        +{plan.oneTimeCredits} one-time
                      </span>
                    )}
                  </div>

                  {plan.storageMb > 0 && (
                    <p className="text-xs text-muted-foreground">
                      {plan.storageMb >= 1024
                        ? `${(plan.storageMb / 1024).toFixed(1)} GB`
                        : `${plan.storageMb} MB`}{' '}
                      storage
                    </p>
                  )}

                  <Separator className="my-2" />

                  {/* Limits table */}
                  {plan.resourceLimits && plan.resourceLimits.length > 0 && (
                    <div className="rounded-md border border-border/40 overflow-hidden">
                      <Table>
                        <TableHeader>
                          <TableRow className="hover:bg-transparent">
                            <TableHead className="text-xs h-7">
                              Resource
                            </TableHead>
                            <TableHead className="text-xs h-7 text-right">
                              Limit
                            </TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {plan.resourceLimits.map((lim, idx) => {
                            const RIcon = RESOURCE_ICON_MAP[lim.resource] ?? Shield;
                            return (
                              <TableRow
                                key={idx}
                                className="hover:bg-transparent"
                              >
                                <TableCell className="text-xs py-1.5">
                                  <span className="flex items-center gap-1.5">
                                    <RIcon className="h-3 w-3 text-muted-foreground" />
                                    {lim.label || lim.resource}
                                  </span>
                                </TableCell>
                                <TableCell className="text-xs py-1.5 text-right font-mono">
                                  {formatLimit(lim.limitValue)}
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </div>
                  )}

                  {/* Feature flag badges */}
                  {plan.featureFlags && plan.featureFlags.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {plan.featureFlags
                        .filter((f) => f.enabled)
                        .map((f, idx) => (
                          <Badge
                            key={idx}
                            variant="secondary"
                            className="text-[10px] px-1.5 py-0"
                          >
                            {f.label}
                          </Badge>
                        ))}
                    </div>
                  )}
                </CardContent>

                <CardFooter className="pt-0 flex justify-between">
                  <span className="text-[10px] text-muted-foreground">
                    Sort: {plan.sortOrder}
                    {plan.trialDays > 0 && ` \u00b7 ${plan.trialDays}d trial`}
                  </span>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-xs"
                      onClick={() => openEditPlan(plan)}
                    >
                      <Pencil className="h-3 w-3 mr-1" />
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-xs text-destructive hover:text-destructive"
                      onClick={() => deletePlan(plan.id)}
                      disabled={deletingId === plan.id}
                    >
                      {deletingId === plan.id ? (
                        <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                      ) : (
                        <Trash2 className="h-3 w-3 mr-1" />
                      )}
                      Delete
                    </Button>
                  </div>
                </CardFooter>
              </Card>
            );
          })}
      </div>
    );
  };

  // -----------------------------------------------------------------------
  // Render: Plan Editor Dialog
  // -----------------------------------------------------------------------

  const renderEditorDialog = () => {
    if (!editingPlan) return null;
    const p = editingPlan;

    return (
      <Dialog
        open={editorOpen}
        onOpenChange={(open) => {
          setEditorOpen(open);
          if (!open) setEditingPlan(null);
        }}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {isEditing ? 'Edit Plan' : 'Create New Plan'}
            </DialogTitle>
          </DialogHeader>

          <Tabs defaultValue="basic" className="w-full">
            <TabsList className="w-full grid grid-cols-6 mb-4">
              <TabsTrigger value="basic" className="text-xs">
                Basic Info
              </TabsTrigger>
              <TabsTrigger value="pricing" className="text-xs">
                Pricing
              </TabsTrigger>
              <TabsTrigger value="limits" className="text-xs">
                Limits
              </TabsTrigger>
              <TabsTrigger value="flags" className="text-xs">
                Feature Flags
              </TabsTrigger>
              <TabsTrigger value="models" className="text-xs">
                AI Models
              </TabsTrigger>
              <TabsTrigger value="features" className="text-xs">
                Features
              </TabsTrigger>
            </TabsList>

            {/* ======== Basic Info ======== */}
            <TabsContent value="basic" className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="plan-name">Name</Label>
                  <Input
                    id="plan-name"
                    value={p.name ?? ''}
                    onChange={(e) => updateField('name', e.target.value)}
                    placeholder="e.g. Pro Plan"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="plan-key">Key</Label>
                  <Input
                    id="plan-key"
                    value={p.key ?? ''}
                    onChange={(e) => updateField('key', e.target.value)}
                    placeholder="e.g. pro"
                    readOnly={isEditing}
                    className={
                      isEditing ? 'bg-muted/50 cursor-not-allowed' : ''
                    }
                  />
                  {isEditing && (
                    <p className="text-[10px] text-muted-foreground">
                      Key cannot be changed after creation
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="plan-desc">Description</Label>
                <Textarea
                  id="plan-desc"
                  value={p.description ?? ''}
                  onChange={(e) => updateField('description', e.target.value)}
                  placeholder="Describe this plan..."
                  rows={3}
                />
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label>Status</Label>
                  <Select
                    value={p.status ?? 'draft'}
                    onValueChange={(v) =>
                      updateField('status', v as Plan['status'])
                    }
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="draft">Draft</SelectItem>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="archived">Archived</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Billing Type</Label>
                  <Select
                    value={p.billingType ?? 'monthly'}
                    onValueChange={(v) =>
                      updateField('billingType', v as Plan['billingType'])
                    }
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="free">Free</SelectItem>
                      <SelectItem value="monthly">Monthly</SelectItem>
                      <SelectItem value="annual">Annual</SelectItem>
                      <SelectItem value="one_time">One-time</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="plan-sort">Sort Order</Label>
                  <Input
                    id="plan-sort"
                    type="number"
                    value={p.sortOrder ?? 0}
                    onChange={(e) =>
                      updateField(
                        'sortOrder',
                        parseInt(e.target.value) || 0,
                      )
                    }
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="flex items-center justify-between rounded-lg border border-border/50 p-3">
                  <div>
                    <Label className="text-sm">Popular Plan</Label>
                    <p className="text-[10px] text-muted-foreground">
                      Highlighted as recommended
                    </p>
                  </div>
                  <Switch
                    checked={p.isPopular ?? false}
                    onCheckedChange={(v) => updateField('isPopular', v)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="plan-trial">Trial Days</Label>
                  <Input
                    id="plan-trial"
                    type="number"
                    min={0}
                    value={p.trialDays ?? 0}
                    onChange={(e) =>
                      updateField(
                        'trialDays',
                        parseInt(e.target.value) || 0,
                      )
                    }
                  />
                </div>
              </div>
            </TabsContent>

            {/* ======== Pricing & Credits ======== */}
            <TabsContent value="pricing" className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="monthly-price">Monthly Price ($)</Label>
                  <Input
                    id="monthly-price"
                    type="number"
                    min={0}
                    step={0.01}
                    value={((p.monthlyPrice ?? 0) / 100).toFixed(2)}
                    onChange={(e) =>
                      updateField('monthlyPrice', dollarsToCents(e.target.value))
                    }
                  />
                  <p className="text-[10px] text-muted-foreground">
                    Stored as {p.monthlyPrice ?? 0} cents
                  </p>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="annual-price">Annual Price ($)</Label>
                  <Input
                    id="annual-price"
                    type="number"
                    min={0}
                    step={0.01}
                    value={((p.annualPrice ?? 0) / 100).toFixed(2)}
                    onChange={(e) =>
                      updateField('annualPrice', dollarsToCents(e.target.value))
                    }
                  />
                  <p className="text-[10px] text-muted-foreground">
                    Stored as {p.annualPrice ?? 0} cents
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="annual-savings">Annual Savings (%)</Label>
                  <Input
                    id="annual-savings"
                    type="number"
                    min={0}
                    max={100}
                    value={p.annualSavings ?? 0}
                    onChange={(e) =>
                      updateField(
                        'annualSavings',
                        parseFloat(e.target.value) || 0,
                      )
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="storage-mb">Storage (MB)</Label>
                  <Input
                    id="storage-mb"
                    type="number"
                    min={0}
                    value={p.storageMb ?? 0}
                    onChange={(e) =>
                      updateField(
                        'storageMb',
                        parseInt(e.target.value) || 0,
                      )
                    }
                  />
                </div>
              </div>

              <Separator />

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="monthly-credits">Monthly Credits</Label>
                  <Input
                    id="monthly-credits"
                    type="number"
                    value={p.monthlyCredits ?? 0}
                    onChange={(e) =>
                      updateField(
                        'monthlyCredits',
                        parseInt(e.target.value) || 0,
                      )
                    }
                  />
                  <p className="text-[10px] text-muted-foreground">
                    Use -1 for unlimited
                  </p>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="onetime-credits">One-time Credits</Label>
                  <Input
                    id="onetime-credits"
                    type="number"
                    min={0}
                    value={p.oneTimeCredits ?? 0}
                    onChange={(e) =>
                      updateField(
                        'oneTimeCredits',
                        parseInt(e.target.value) || 0,
                      )
                    }
                  />
                </div>
              </div>
            </TabsContent>

            {/* ======== Limits ======== */}
            <TabsContent value="limits" className="space-y-4">
              <p className="text-xs text-muted-foreground">
                Define resource limits for this plan. Use{' '}
                <code className="text-foreground">-1</code> for unlimited.
              </p>
              <div className="space-y-2">
                {(p.resourceLimits ?? []).map((lim, idx) => {
                  const ResIcon = RESOURCE_ICON_MAP[lim.resource] ?? Shield;
                  return (
                    <div key={idx} className="flex items-center gap-2">
                      <Select
                        value={lim.resource}
                        onValueChange={(v) => {
                          const updated = [...(p.resourceLimits ?? [])];
                          const opt = RESOURCE_OPTIONS.find((o) => o.value === v);
                          updated[idx] = {
                            ...updated[idx],
                            resource: v,
                            label: opt?.label ?? updated[idx].label,
                          };
                          updateField('resourceLimits', updated);
                        }}
                      >
                        <SelectTrigger className="w-44">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {RESOURCE_OPTIONS.map((opt) => (
                            <SelectItem key={opt.value} value={opt.value}>
                              <span className="flex items-center gap-1.5">
                                <opt.icon className="h-3 w-3" />
                                {opt.label}
                              </span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>

                      <Input
                        type="number"
                        className="w-24"
                        placeholder="-1 = \u221e"
                        value={lim.limitValue}
                        onChange={(e) => {
                          const updated = [...(p.resourceLimits ?? [])];
                          updated[idx] = {
                            ...updated[idx],
                            limitValue: parseInt(e.target.value) || 0,
                          };
                          updateField('resourceLimits', updated);
                        }}
                      />

                      <Input
                        className="flex-1"
                        placeholder="Label (optional)"
                        value={lim.label}
                        onChange={(e) => {
                          const updated = [...(p.resourceLimits ?? [])];
                          updated[idx] = {
                            ...updated[idx],
                            label: e.target.value,
                          };
                          updateField('resourceLimits', updated);
                        }}
                      />

                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0 text-destructive hover:text-destructive shrink-0"
                        onClick={() => {
                          const updated = (p.resourceLimits ?? []).filter(
                            (_, i) => i !== idx,
                          );
                          updateField('resourceLimits', updated);
                        }}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  );
                })}
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  updateField('resourceLimits', [
                    ...(p.resourceLimits ?? []),
                    { resource: 'team_members', limitValue: -1, label: 'Team Members' },
                  ]);
                }}
              >
                <Plus className="h-3.5 w-3.5 mr-1" />
                Add Limit
              </Button>
            </TabsContent>

            {/* ======== Feature Flags ======== */}
            <TabsContent value="flags" className="space-y-4">
              <p className="text-xs text-muted-foreground">
                Configure which feature flags are available on this plan.
              </p>
              <div className="space-y-2">
                {(p.featureFlags ?? []).map((flag, idx) => (
                  <div
                    key={flag.featureKey || idx}
                    className="flex items-center gap-3 rounded-lg border border-border/50 p-3"
                  >
                    <Switch
                      checked={flag.enabled}
                      onCheckedChange={(v) => {
                        const updated = [...(p.featureFlags ?? [])];
                        updated[idx] = { ...updated[idx], enabled: v };
                        updateField('featureFlags', updated);
                      }}
                    />
                    <div className="flex-1 grid grid-cols-[120px_1fr] gap-2">
                      <Input
                        className="h-7 text-xs font-mono"
                        placeholder="feature_key"
                        value={flag.featureKey}
                        onChange={(e) => {
                          const updated = [...(p.featureFlags ?? [])];
                          updated[idx] = {
                            ...updated[idx],
                            featureKey: e.target.value,
                          };
                          updateField('featureFlags', updated);
                        }}
                      />
                      <Input
                        className="h-7 text-xs"
                        placeholder="Label"
                        value={flag.label}
                        onChange={(e) => {
                          const updated = [...(p.featureFlags ?? [])];
                          updated[idx] = {
                            ...updated[idx],
                            label: e.target.value,
                          };
                          updateField('featureFlags', updated);
                        }}
                      />
                    </div>
                    <Input
                      className="h-7 text-xs w-48"
                      placeholder="Description"
                      value={flag.description}
                      onChange={(e) => {
                        const updated = [...(p.featureFlags ?? [])];
                        updated[idx] = {
                          ...updated[idx],
                          description: e.target.value,
                        };
                        updateField('featureFlags', updated);
                      }}
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 w-7 p-0 text-destructive hover:text-destructive shrink-0"
                      onClick={() => {
                        const updated = (p.featureFlags ?? []).filter(
                          (_, i) => i !== idx,
                        );
                        updateField('featureFlags', updated);
                      }}
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  updateField('featureFlags', [
                    ...(p.featureFlags ?? []),
                    { featureKey: '', label: '', description: '', enabled: false },
                  ]);
                }}
              >
                <Plus className="h-3.5 w-3.5 mr-1" />
                Add Feature Flag
              </Button>
            </TabsContent>

            {/* ======== AI Models ======== */}
            <TabsContent value="models" className="space-y-6">
              <div className="space-y-3">
                <Label className="text-sm font-medium">Allowed Model Types</Label>
                <div className="grid grid-cols-3 gap-2">
                  {MODEL_TYPES.map((model) => (
                    <label
                      key={model}
                      className="flex items-center gap-2 rounded-lg border border-border/50 px-3 py-2 cursor-pointer hover:bg-accent/50 transition-colors"
                    >
                      <Checkbox
                        checked={(p.allowedModelTypes ?? []).includes(model)}
                        onCheckedChange={(checked) => {
                          const current = p.allowedModelTypes ?? [];
                          const next = checked
                            ? [...current, model]
                            : current.filter((m) => m !== model);
                          updateField('allowedModelTypes', next);
                        }}
                      />
                      <span className="text-sm capitalize">{model}</span>
                    </label>
                  ))}
                </div>
              </div>

              <Separator />

              <div className="space-y-3">
                <Label className="text-sm font-medium">Allowed Capabilities</Label>
                <div className="grid grid-cols-4 gap-2">
                  {CAPABILITIES.map((cap) => (
                    <label
                      key={cap}
                      className="flex items-center gap-2 rounded-lg border border-border/50 px-3 py-2 cursor-pointer hover:bg-accent/50 transition-colors"
                    >
                      <Checkbox
                        checked={(p.allowedCapabilities ?? []).includes(cap)}
                        onCheckedChange={(checked) => {
                          const current = p.allowedCapabilities ?? [];
                          const next = checked
                            ? [...current, cap]
                            : current.filter((c) => c !== cap);
                          updateField('allowedCapabilities', next);
                        }}
                      />
                      <span className="text-sm capitalize">
                        {cap.replace('_', ' ')}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            </TabsContent>

            {/* ======== Features & Highlighted ======== */}
            <TabsContent value="features" className="space-y-6">
              {/* Comparison features */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-medium">
                    Comparison Features
                  </Label>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => {
                      updateField('features', [
                        ...(p.features ?? []),
                        { key: '', label: '', value: '', type: 'boolean' as const },
                      ]);
                    }}
                  >
                    <Plus className="h-3 w-3 mr-1" />
                    Add
                  </Button>
                </div>
                <div className="space-y-2">
                  {(p.features ?? []).map((feat, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <Input
                        className="h-8 text-xs w-32 font-mono"
                        placeholder="key"
                        value={feat.key}
                        onChange={(e) => {
                          const updated = [...(p.features ?? [])];
                          updated[idx] = {
                            ...updated[idx],
                            key: e.target.value,
                          };
                          updateField('features', updated);
                        }}
                      />
                      <Input
                        className="h-8 text-xs flex-1"
                        placeholder="Label"
                        value={feat.label}
                        onChange={(e) => {
                          const updated = [...(p.features ?? [])];
                          updated[idx] = {
                            ...updated[idx],
                            label: e.target.value,
                          };
                          updateField('features', updated);
                        }}
                      />
                      <Input
                        className="h-8 text-xs w-24"
                        placeholder="Value"
                        value={feat.value}
                        onChange={(e) => {
                          const updated = [...(p.features ?? [])];
                          updated[idx] = {
                            ...updated[idx],
                            value: e.target.value,
                          };
                          updateField('features', updated);
                        }}
                      />
                      <Select
                        value={feat.type}
                        onValueChange={(v) => {
                          const updated = [...(p.features ?? [])];
                          updated[idx] = {
                            ...updated[idx],
                            type: v as ComparisonFeature['type'],
                          };
                          updateField('features', updated);
                        }}
                      >
                        <SelectTrigger className="w-24 h-8">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="boolean">Boolean</SelectItem>
                          <SelectItem value="text">Text</SelectItem>
                          <SelectItem value="number">Number</SelectItem>
                        </SelectContent>
                      </Select>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0 text-destructive hover:text-destructive shrink-0"
                        onClick={() => {
                          const updated = (p.features ?? []).filter(
                            (_, i) => i !== idx,
                          );
                          updateField('features', updated);
                        }}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                  {(!p.features || p.features.length === 0) && (
                    <p className="text-xs text-muted-foreground py-2">
                      No comparison features added.
                    </p>
                  )}
                </div>
              </div>

              <Separator />

              {/* Highlighted features (chips) */}
              <div className="space-y-3">
                <Label className="text-sm font-medium">
                  Highlighted Features (top 3-5)
                </Label>
                <HighlightedFeaturesInput
                  values={p.highlightedFeatures ?? []}
                  onChange={(v) => updateField('highlightedFeatures', v)}
                />
              </div>
            </TabsContent>
          </Tabs>

          {/* Footer actions */}
          <div className="flex justify-end gap-2 pt-4 border-t border-border/50">
            <Button
              variant="ghost"
              onClick={() => {
                setEditorOpen(false);
                setEditingPlan(null);
              }}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button
              onClick={savePlan}
              disabled={saving || !(p.name?.trim())}
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4 mr-1.5" />
                  {isEditing ? 'Update Plan' : 'Create Plan'}
                </>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  };

  // -----------------------------------------------------------------------
  // Render: Feature Flag Manager
  // -----------------------------------------------------------------------

  const renderFeatureFlags = () => {
    if (flagsLoading) {
      return (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      );
    }

    return (
      <>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-40">Key</TableHead>
              <TableHead className="w-40">Label</TableHead>
              <TableHead>Description</TableHead>
              <TableHead className="w-28 text-center">Enabled</TableHead>
              <TableHead className="w-36">Environments</TableHead>
              <TableHead className="w-24 text-right">Rollout</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {flags.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="text-center text-muted-foreground py-8"
                >
                  No feature flags configured.
                </TableCell>
              </TableRow>
            )}
            {flags.map((flag) => (
              <TableRow key={flag.id}>
                <TableCell className="font-mono text-xs">{flag.key}</TableCell>
                <TableCell className="text-sm font-medium">
                  {flag.label}
                </TableCell>
                <TableCell className="text-xs text-muted-foreground max-w-xs truncate">
                  {flag.description}
                </TableCell>
                <TableCell className="text-center">
                  <Switch
                    checked={flag.enabled}
                    onCheckedChange={() => toggleFlag(flag)}
                  />
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    {(flag.environments ?? []).map((env, idx) => (
                      <Badge
                        key={idx}
                        variant="outline"
                        className="text-[10px] px-1.5 py-0"
                      >
                        {env}
                      </Badge>
                    ))}
                  </div>
                </TableCell>
                <TableCell className="text-right text-sm">
                  {flag.rolloutPercentage ?? 100}%
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        {/* Create flag dialog */}
        <Dialog open={flagDialogOpen} onOpenChange={setFlagDialogOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Create Feature Flag</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="flag-key">Key</Label>
                  <Input
                    id="flag-key"
                    placeholder="feature_key"
                    value={newFlag.key}
                    onChange={(e) =>
                      setNewFlag((prev) => ({ ...prev, key: e.target.value }))
                    }
                    className="font-mono text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="flag-label">Label</Label>
                  <Input
                    id="flag-label"
                    placeholder="Feature Label"
                    value={newFlag.label}
                    onChange={(e) =>
                      setNewFlag((prev) => ({ ...prev, label: e.target.value }))
                    }
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="flag-desc">Description</Label>
                <Textarea
                  id="flag-desc"
                  placeholder="Describe this feature flag..."
                  value={newFlag.description}
                  onChange={(e) =>
                    setNewFlag((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                  rows={2}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="flex items-center justify-between rounded-lg border border-border/50 p-3">
                  <Label className="text-sm">Enabled</Label>
                  <Switch
                    checked={newFlag.enabled}
                    onCheckedChange={(v) =>
                      setNewFlag((prev) => ({ ...prev, enabled: v }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="flag-rollout">Rollout %</Label>
                  <Input
                    id="flag-rollout"
                    type="number"
                    min={0}
                    max={100}
                    value={newFlag.rolloutPercentage}
                    onChange={(e) =>
                      setNewFlag((prev) => ({
                        ...prev,
                        rolloutPercentage: parseInt(e.target.value) || 0,
                      }))
                    }
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="flag-envs">Environments (comma-separated)</Label>
                <Input
                  id="flag-envs"
                  placeholder="production, staging, development"
                  value={newFlag.environments.join(', ')}
                  onChange={(e) =>
                    setNewFlag((prev) => ({
                      ...prev,
                      environments: e.target.value
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    }))
                  }
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  variant="ghost"
                  onClick={() => setFlagDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button onClick={createFlag} disabled={savingFlag}>
                  {savingFlag ? (
                    <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                  ) : (
                    <Plus className="h-4 w-4 mr-1.5" />
                  )}
                  Create Flag
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </>
    );
  };

  // -----------------------------------------------------------------------
  // Main Render
  // -----------------------------------------------------------------------

  return (
    <div className="space-y-8">
      {/* Sticky header */}
      <div className="sticky top-0 z-10 bg-background/80 backdrop-blur-sm border-b border-border/50 pb-4 -mt-6 pt-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center h-9 w-9 rounded-lg bg-primary/10">
              <Sparkles className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-xl font-semibold tracking-tight">
                Plan Management
              </h1>
              <p className="text-sm text-muted-foreground">
                Manage subscription plans, limits, and feature flags
              </p>
            </div>
          </div>
          <Button onClick={openCreatePlan}>
            <Plus className="h-4 w-4 mr-1.5" />
            Create New Plan
          </Button>
        </div>
      </div>

      {/* Plan list */}
      <section>{renderPlanCards()}</section>

      {/* Feature flags section */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-muted-foreground" />
            <h2 className="text-lg font-semibold">Global Feature Flags</h2>
            <Badge variant="secondary" className="text-xs">
              {flags.length}
            </Badge>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setFlagDialogOpen(true)}
          >
            <Plus className="h-3.5 w-3.5 mr-1" />
            New Flag
          </Button>
        </div>
        <Card className="border-border/50 overflow-hidden">
          <CardContent className="p-0">{renderFeatureFlags()}</CardContent>
        </Card>
      </section>

      {/* Editor dialog */}
      {renderEditorDialog()}
    </div>
  );
}

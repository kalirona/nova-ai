'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import {
  Plus,
  Loader2,
  CheckCircle2,
  XCircle,
  Trash2,
  Pencil,
  Zap,
  Copy,
  Check,
  Webhook,
  Clock,
  AlertTriangle,
  CreditCard,
  Activity,
  ExternalLink,
  MoreVertical,
  RefreshCw,
} from 'lucide-react';
import { authHeaders } from '@/hooks/use-auth-headers';
import { cn } from '@/lib/utils';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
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
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

// ─── Types ───────────────────────────────────────────────────────────────────

interface TestResult {
  success: boolean;
  latencyMs: number;
  message: string;
  timestamp: string;
}

interface ProviderConfigSummary {
  id: string;
  provider: string;
  displayName: string;
  mode: 'sandbox' | 'live';
  isActive: boolean;
  isDefault: boolean;
  lastTestedAt: string | null;
  lastTestResult: TestResult | null;
  lastError: string | null;
  consecutiveFailures: number;
  webhookEventCount: number;
  lastWebhookAt: string | null;
  maskedCredentials: Record<string, string>;
  configMeta: Record<string, unknown>;
  retryMaxAttempts: number;
  retryBaseDelayMs: number;
  retryMaxDelayMs: number;
  createdAt: string;
  updatedAt: string;
}

interface RequiredField {
  key: string;
  label: string;
  type: 'secret' | 'text';
  placeholder: string;
  helpText: string;
}

interface ProviderTypeDefinition {
  id: string;
  name: string;
  icon: string;
  color: string;
  requiredFields: RequiredField[];
}

interface FormData {
  provider: string;
  displayName: string;
  mode: 'sandbox' | 'live';
  credentials: Record<string, string>;
  retryMaxAttempts: number;
  retryBaseDelayMs: number;
  retryMaxDelayMs: number;
}

// ─── Constants ───────────────────────────────────────────────────────────────

const PROVIDER_BRAND_COLORS: Record<string, string> = {
  stripe: '#635BFF',
  paypal: '#003087',
  'lemon-squeezy': '#F5C542',
  paddle: '#2D2D2D',
};

const WEBHOOK_URLS: Record<string, string> = {
  stripe: '/api/webhooks/stripe',
  paypal: '/api/billing/webhook',
  'lemon-squeezy': '/api/webhooks/lemon-squeezy',
  paddle: '/api/webhooks/paddle',
};

const PROVIDER_FALLBACK_FIELDS: Record<string, RequiredField[]> = {
  stripe: [
    { key: 'secretKey', label: 'Secret Key', type: 'secret', placeholder: 'sk_live_...', helpText: 'Your Stripe secret API key' },
    { key: 'publishableKey', label: 'Publishable Key', type: 'text', placeholder: 'pk_live_...', helpText: 'Your Stripe publishable key' },
    { key: 'webhookSecret', label: 'Webhook Secret', type: 'secret', placeholder: 'whsec_...', helpText: 'Stripe webhook signing secret' },
  ],
  paypal: [
    { key: 'clientId', label: 'Client ID', type: 'text', placeholder: 'AX...', helpText: 'Your PayPal REST API client ID' },
    { key: 'clientSecret', label: 'Client Secret', type: 'secret', placeholder: 'Your client secret', helpText: 'Your PayPal REST API client secret' },
    { key: 'webhookId', label: 'Webhook ID', type: 'text', placeholder: 'WH-...', helpText: 'PayPal webhook ID' },
  ],
  'lemon-squeezy': [
    { key: 'apiKey', label: 'API Key', type: 'secret', placeholder: 'Your API key', helpText: 'Lemon Squeezy API key' },
    { key: 'webhookSecret', label: 'Webhook Secret', type: 'secret', placeholder: 'Your webhook secret', helpText: 'Lemon Squeezy signing secret' },
  ],
  paddle: [
    { key: 'authCode', label: 'Auth Code', type: 'secret', placeholder: 'pdl_ntfx_...', helpText: 'Paddle API auth code' },
    { key: 'vendorId', label: 'Vendor ID', type: 'text', placeholder: 'Your vendor ID', helpText: 'Your Paddle vendor ID' },
    { key: 'webhookSecret', label: 'Webhook Secret', type: 'secret', placeholder: 'pdl_ntfsw_...', helpText: 'Paddle notification webhook secret' },
  ],
};

const PROVIDER_TYPES: Array<{ id: string; name: string; letter: string; color: string }> = [
  { id: 'stripe', name: 'Stripe', letter: 'S', color: '#635BFF' },
  { id: 'paypal', name: 'PayPal', letter: 'P', color: '#003087' },
  { id: 'lemon-squeezy', name: 'Lemon Squeezy', letter: 'L', color: '#F5C542' },
  { id: 'paddle', name: 'Paddle', letter: 'P', color: '#2D2D2D' },
];

const INITIAL_FORM: FormData = {
  provider: '',
  displayName: '',
  mode: 'sandbox',
  credentials: {},
  retryMaxAttempts: 3,
  retryBaseDelayMs: 1000,
  retryMaxDelayMs: 30000,
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatDate(iso: string | null): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

function getRequiredFields(
  providerId: string,
  providerTypes: ProviderTypeDefinition[],
): RequiredField[] {
  const fromApi = providerTypes.find((t) => t.id === providerId);
  if (fromApi?.requiredFields?.length) return fromApi.requiredFields;
  return PROVIDER_FALLBACK_FIELDS[providerId] ?? [];
}

function getProviderBrandColor(provider: string, providerTypes: ProviderTypeDefinition[]): string {
  const fromApi = providerTypes.find((t) => t.id === provider);
  if (fromApi?.color) return fromApi.color;
  return PROVIDER_BRAND_COLORS[provider] ?? '#6b7280';
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function PaymentProviderManager() {
  // State
  const [providers, setProviders] = useState<ProviderConfigSummary[]>([]);
  const [providerTypes, setProviderTypes] = useState<ProviderTypeDefinition[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // Dialog state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<FormData>(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);

  // Test connection per-card state
  const [testingIds, setTestingIds] = useState<Set<string>>(new Set());

  // Delete dialog
  const [deleteTarget, setDeleteTarget] = useState<ProviderConfigSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Toggle loading state
  const [togglingField, setTogglingField] = useState<Record<string, string>>({});

  // Copy webhook URL feedback
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ─── Data fetching ───────────────────────────────────────────────────────

  const fetchProviders = useCallback(async () => {
    try {
      setLoading(true);
      setFetchError(null);
      const res = await fetch('/api/admin/payment-providers', {
        headers: authHeaders(),
      });
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        throw new Error(body || `HTTP ${res.status}`);
      }
      const data: { providers: ProviderConfigSummary[]; providerTypes: ProviderTypeDefinition[] } = await res.json();
      setProviders(data.providers);
      setProviderTypes(data.providerTypes);
    } catch (err) {
      setFetchError(err instanceof Error ? err.message : 'Failed to load providers');
      toast.error('Failed to load payment providers');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProviders();
  }, [fetchProviders]);

  // ─── Handlers ────────────────────────────────────────────────────────────

  function openAddDialog() {
    setEditingId(null);
    setFormData(INITIAL_FORM);
    setDialogOpen(true);
  }

  function openEditDialog(p: ProviderConfigSummary) {
    setEditingId(p.id);
    const creds: Record<string, string> = {};
    for (const field of getRequiredFields(p.provider, providerTypes)) {
      const masked = p.maskedCredentials[field.key];
      creds[field.key] = masked && masked.includes('•') ? '' : (masked ?? '');
    }
    setFormData({
      provider: p.provider,
      displayName: p.displayName,
      mode: p.mode,
      credentials: creds,
      retryMaxAttempts: p.retryMaxAttempts,
      retryBaseDelayMs: p.retryBaseDelayMs,
      retryMaxDelayMs: p.retryMaxDelayMs,
    });
    setDialogOpen(true);
  }

  async function handleSubmit() {
    if (!formData.provider) {
      toast.error('Please select a provider type');
      return;
    }
    const requiredFields = getRequiredFields(formData.provider, providerTypes);
    for (const field of requiredFields) {
      if (!formData.credentials[field.key]?.trim()) {
        toast.error(`${field.label} is required`);
        return;
      }
    }
    setSubmitting(true);
    try {
      if (editingId) {
        const body: Record<string, unknown> = {
          displayName: formData.displayName,
          mode: formData.mode,
          retryMaxAttempts: formData.retryMaxAttempts,
          retryBaseDelayMs: formData.retryBaseDelayMs,
          retryMaxDelayMs: formData.retryMaxDelayMs,
        };
        const hasCreds = Object.values(formData.credentials).some((v) => v.trim() !== '');
        if (hasCreds) body.credentials = formData.credentials;
        const res = await fetch(`/api/admin/payment-providers/${editingId}`, {
          method: 'PUT',
          headers: authHeaders(),
          body: JSON.stringify(body),
        });
        if (!res.ok) {
          const text = await res.text().catch(() => '');
          throw new Error(text || `HTTP ${res.status}`);
        }
        const data = await res.json();
        setProviders((prev) => prev.map((p) => (p.id === editingId ? data.provider : p)));
        toast.success('Provider updated successfully');
      } else {
        const res = await fetch('/api/admin/payment-providers', {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({
            provider: formData.provider,
            displayName: formData.displayName || undefined,
            mode: formData.mode,
            credentials: formData.credentials,
            retryMaxAttempts: formData.retryMaxAttempts,
            retryBaseDelayMs: formData.retryBaseDelayMs,
            retryMaxDelayMs: formData.retryMaxDelayMs,
          }),
        });
        if (!res.ok) {
          const text = await res.text().catch(() => '');
          throw new Error(text || `HTTP ${res.status}`);
        }
        const data = await res.json();
        setProviders((prev) => [...prev, data.provider]);
        toast.success('Provider added successfully');
      }
      setDialogOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Operation failed');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/payment-providers/${deleteTarget.id}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(text || `HTTP ${res.status}`);
      }
      setProviders((prev) => prev.filter((p) => p.id !== deleteTarget.id));
      toast.success('Provider deleted');
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed');
    } finally {
      setDeleting(false);
    }
  }

  async function handleTestConnection(id: string) {
    setTestingIds((prev) => new Set(prev).add(id));
    try {
      const res = await fetch('/api/admin/payment-providers/test', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ id }),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(text || `HTTP ${res.status}`);
      }
      const data: { result: TestResult } = await res.json();
      setProviders((prev) =>
        prev.map((p) =>
          p.id === id
            ? { ...p, lastTestResult: data.result, lastTestedAt: data.result.timestamp, lastError: data.result.success ? p.lastError : data.result.message }
            : p,
        ),
      );
      if (data.result.success) {
        toast.success(`Connection OK — ${data.result.latencyMs}ms`);
      } else {
        toast.error(`Connection failed: ${data.result.message}`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Test failed');
    } finally {
      setTestingIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  }

  async function handleToggle(id: string, field: 'isActive' | 'isDefault', value: boolean) {
    const key = `${id}-${field}`;
    setTogglingField((prev) => ({ ...prev, [key]: 'loading' }));
    try {
      const res = await fetch(`/api/admin/payment-providers/${id}`, {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify({ [field]: value }),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(text || `HTTP ${res.status}`);
      }
      const data = await res.json();
      setProviders((prev) => prev.map((p) => (p.id === id ? data.provider : p)));
      if (field === 'isDefault' && value) {
        // De-default others
        setProviders((prev) =>
          prev.map((p) => (p.id !== id && p.isDefault ? { ...p, isDefault: false } : p)),
        );
      }
      toast.success(`${field === 'isActive' ? 'Active' : 'Default'} status updated`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Toggle failed');
      setTogglingField((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  }

  function copyWebhookUrl(id: string, provider: string) {
    const url = WEBHOOK_URLS[provider] ?? '';
    if (!url) return;
    navigator.clipboard.writeText(url).then(
      () => {
        setCopiedId(id);
        if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
        copyTimerRef.current = setTimeout(() => setCopiedId(null), 2000);
      },
      () => toast.error('Failed to copy'),
    );
  }

  // ─── Render ──────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Payment Providers</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Manage payment gateways, credentials, and webhook endpoints.
          </p>
        </div>
        <Button onClick={openAddDialog} className="bg-nova text-white hover:bg-nova/90">
          <Plus className="size-4 mr-2" />
          Add Provider
        </Button>
      </div>

      {/* Loading skeletons */}
      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 2 }).map((_, i) => (
            <Card key={i} className="p-6 space-y-4">
              <div className="flex items-start gap-4">
                <Skeleton className="size-10 rounded-full shrink-0" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-5 w-32" />
                  <Skeleton className="h-4 w-24" />
                </div>
              </div>
              <Separator />
              <div className="space-y-2">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Error state */}
      {!loading && fetchError && (
        <Card className="p-6 border-red-500/20 bg-red-500/5">
          <div className="flex items-center gap-3">
            <AlertTriangle className="size-5 text-red-400 shrink-0" />
            <div>
              <p className="font-medium text-red-300">Failed to load providers</p>
              <p className="text-sm text-red-400/80 mt-0.5">{fetchError}</p>
            </div>
            <Button variant="outline" size="sm" className="ml-auto" onClick={fetchProviders}>
              <RefreshCw className="size-3.5 mr-1.5" />
              Retry
            </Button>
          </div>
        </Card>
      )}

      {/* Empty state */}
      {!loading && !fetchError && providers.length === 0 && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
        >
          <Card className="p-8 md:p-12">
            <div className="text-center space-y-4">
              <div className="flex justify-center gap-4">
                {PROVIDER_TYPES.map((pt) => (
                  <div
                    key={pt.id}
                    className="size-12 rounded-full flex items-center justify-center text-lg font-bold text-white shadow-lg"
                    style={{ backgroundColor: pt.color }}
                  >
                    {pt.letter}
                  </div>
                ))}
              </div>
              <div>
                <h3 className="text-lg font-semibold">No payment providers configured</h3>
                <p className="text-sm text-muted-foreground mt-1 max-w-md mx-auto">
                  Connect a payment gateway to start accepting payments. We support Stripe, PayPal, Lemon Squeezy, and Paddle.
                </p>
              </div>
              <Button onClick={openAddDialog} className="bg-nova text-white hover:bg-nova/90">
                <Plus className="size-4 mr-2" />
                Add Your First Provider
              </Button>
            </div>
          </Card>
        </motion.div>
      )}

      {/* Provider cards grid */}
      {!loading && !fetchError && providers.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <AnimatePresence mode="popLayout">
            {providers.map((p) => (
              <ProviderCard
                key={p.id}
                provider={p}
                providerTypes={providerTypes}
                testingIds={testingIds}
                togglingField={togglingField}
                copiedId={copiedId}
                onTest={handleTestConnection}
                onEdit={openEditDialog}
                onDelete={() => setDeleteTarget(p)}
                onToggle={handleToggle}
                onCopyWebhook={copyWebhookUrl}
              />
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* Add/Edit dialog */}
      <ProviderFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        editingId={editingId}
        formData={formData}
        setFormData={setFormData}
        providerTypes={providerTypes}
        submitting={submitting}
        onSubmit={handleSubmit}
      />

      {/* Delete confirmation */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Payment Provider</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete <span className="font-medium text-foreground">{deleteTarget?.displayName || deleteTarget?.provider}</span>? This action cannot be undone. Any active subscriptions using this provider may be affected.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleting}
              className="bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-500"
            >
              {deleting ? <Loader2 className="size-4 mr-2 animate-spin" /> : <Trash2 className="size-4 mr-2" />}
              Delete Provider
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// ─── Provider Card ───────────────────────────────────────────────────────────

interface ProviderCardProps {
  provider: ProviderConfigSummary;
  providerTypes: ProviderTypeDefinition[];
  testingIds: Set<string>;
  togglingField: Record<string, string>;
  copiedId: string | null;
  onTest: (id: string) => void;
  onEdit: (p: ProviderCardProps['provider']) => void;
  onDelete: () => void;
  onToggle: (id: string, field: 'isActive' | 'isDefault', value: boolean) => void;
  onCopyWebhook: (id: string, provider: string) => void;
}

function ProviderCard({
  provider: p,
  providerTypes,
  testingIds,
  togglingField,
  copiedId,
  onTest,
  onEdit,
  onDelete,
  onToggle,
  onCopyWebhook,
}: ProviderCardProps) {
  const isTesting = testingIds.has(p.id);
  const brandColor = getProviderBrandColor(p.provider, providerTypes);
  const firstLetter = (p.displayName || p.provider).charAt(0).toUpperCase();
  const webhookUrl = WEBHOOK_URLS[p.provider] ?? null;
  const credEntries = Object.entries(p.maskedCredentials);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 12, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -8, scale: 0.97 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
    >
      <Card className="card-hover border-border/60 hover:border-border p-0 overflow-hidden">
        {/* Card header */}
        <CardHeader className="pb-4">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div
                className="size-10 rounded-full flex items-center justify-center text-white font-bold text-sm shrink-0 shadow-md"
                style={{ backgroundColor: brandColor }}
              >
                {firstLetter}
              </div>
              <div className="min-w-0">
                <CardTitle className="text-base truncate">
                  {p.displayName || p.provider}
                </CardTitle>
                <div className="flex items-center gap-2 mt-1 flex-wrap">
                  <Badge
                    variant="outline"
                    className={cn(
                      'text-[10px] px-1.5 py-0 border-current/20 font-medium',
                      p.mode === 'live'
                        ? 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10'
                        : 'text-amber-400 border-amber-500/30 bg-amber-500/10',
                    )}
                  >
                    {p.mode === 'live' ? 'Live' : 'Sandbox'}
                  </Badge>
                  {p.isActive && (
                    <Badge className="text-[10px] px-1.5 py-0 bg-emerald-600/15 text-emerald-400 border-emerald-500/20 hover:bg-emerald-600/20">
                      Active
                    </Badge>
                  )}
                  {p.isDefault && (
                    <Badge className="text-[10px] px-1.5 py-0 bg-nova/15 text-nova border-nova/20 hover:bg-nova/20">
                      Default
                    </Badge>
                  )}
                  {p.consecutiveFailures > 0 && (
                    <Badge variant="destructive" className="text-[10px] px-1.5 py-0">
                      {p.consecutiveFailures} failures
                    </Badge>
                  )}
                </div>
              </div>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="size-8 text-muted-foreground">
                  <MoreVertical className="size-4" />
                  <span className="sr-only">Actions</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => onEdit(p)}>
                  <Pencil className="size-4 mr-2" />
                  Edit
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => onTest(p.id)} disabled={isTesting}>
                  <Zap className="size-4 mr-2" />
                  {isTesting ? 'Testing...' : 'Test Connection'}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={onDelete}
                  className="text-red-400 focus:text-red-400"
                >
                  <Trash2 className="size-4 mr-2" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </CardHeader>

        <CardContent className="space-y-4 pt-0 px-6 pb-6">
          {/* Test result */}
          {p.lastTestResult && (
            <div
              className={cn(
                'flex items-center gap-2 text-xs rounded-md px-3 py-2',
                p.lastTestResult.success
                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/15'
                  : 'bg-red-500/10 text-red-400 border border-red-500/15',
              )}
            >
              {p.lastTestResult.success ? (
                <CheckCircle2 className="size-3.5 shrink-0" />
              ) : (
                <XCircle className="size-3.5 shrink-0" />
              )}
              <span className="truncate flex-1">
                {p.lastTestResult.success
                  ? `Connected (${p.lastTestResult.latencyMs}ms)`
                  : p.lastTestResult.message}
              </span>
            </div>
          )}

          {/* Webhook & event count */}
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            {webhookUrl && (
              <button
                onClick={() => onCopyWebhook(p.id, p.provider)}
                className="flex items-center gap-1.5 hover:text-nova transition-colors truncate"
                title={`Click to copy: ${webhookUrl}`}
              >
                <Webhook className="size-3.5 shrink-0" />
                <span className="truncate max-w-[160px] font-mono">{webhookUrl}</span>
                {copiedId === p.id ? (
                  <Check className="size-3 shrink-0 text-emerald-400" />
                ) : (
                  <Copy className="size-3 shrink-0" />
                )}
              </button>
            )}
            {p.webhookEventCount > 0 && (
              <span className="flex items-center gap-1 shrink-0">
                <Activity className="size-3.5" />
                {p.webhookEventCount.toLocaleString()} events
              </span>
            )}
          </div>

          {/* Credentials */}
          {credEntries.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] uppercase tracking-wider text-muted-foreground/70 font-medium">Credentials</p>
              <div className="space-y-1">
                {credEntries.map(([key, value]) => (
                  <div key={key} className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground font-medium capitalize">
                      {key.replace(/([A-Z])/g, ' $1').trim()}
                    </span>
                    <code className="font-mono text-muted-foreground/80 text-[11px] bg-muted/50 px-1.5 py-0.5 rounded">
                      {value || '••••••••'}
                    </code>
                  </div>
                ))}
              </div>
            </div>
          )}

          <Separator />

          {/* Toggles */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label htmlFor={`active-${p.id}`} className="text-sm cursor-pointer">
                Active
              </Label>
              <Switch
                id={`active-${p.id}`}
                checked={p.isActive}
                disabled={togglingField[`${p.id}-isActive`] === 'loading'}
                onCheckedChange={(v) => onToggle(p.id, 'isActive', v)}
              />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor={`default-${p.id}`} className="text-sm cursor-pointer">
                Default
              </Label>
              <Switch
                id={`default-${p.id}`}
                checked={p.isDefault}
                disabled={togglingField[`${p.id}-isDefault`] === 'loading'}
                onCheckedChange={(v) => onToggle(p.id, 'isDefault', v)}
              />
            </div>
          </div>

          <Separator />

          {/* Action buttons */}
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              className="flex-1 text-xs"
              onClick={() => onTest(p.id)}
              disabled={isTesting}
            >
              {isTesting ? (
                <Loader2 className="size-3.5 mr-1.5 animate-spin" />
              ) : (
                <Zap className="size-3.5 mr-1.5" />
              )}
              Test Connection
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="flex-1 text-xs"
              onClick={() => onEdit(p)}
            >
              <Pencil className="size-3.5 mr-1.5" />
              Edit
            </Button>
          </div>

          {/* Audit trail */}
          <div className="flex flex-col gap-1.5 text-[11px] text-muted-foreground/60">
            <div className="flex items-center gap-1.5">
              <Clock className="size-3" />
              <span>Created {formatDate(p.createdAt)}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <RefreshCw className="size-3" />
              <span>Updated {formatDate(p.updatedAt)}</span>
            </div>
            {p.lastTestedAt && (
              <div className="flex items-center gap-1.5">
                <Zap className="size-3" />
                <span>Last tested {formatDate(p.lastTestedAt)}</span>
              </div>
            )}
            {p.lastWebhookAt && (
              <div className="flex items-center gap-1.5">
                <Webhook className="size-3" />
                <span>Last webhook {formatDate(p.lastWebhookAt)}</span>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

// ─── Provider Form Dialog ────────────────────────────────────────────────────

interface ProviderFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingId: string | null;
  formData: FormData;
  setFormData: React.Dispatch<React.SetStateAction<FormData>>;
  providerTypes: ProviderTypeDefinition[];
  submitting: boolean;
  onSubmit: () => void;
}

function ProviderFormDialog({
  open,
  onOpenChange,
  editingId,
  formData,
  setFormData,
  providerTypes,
  submitting,
  onSubmit,
}: ProviderFormDialogProps) {
  const isEditing = !!editingId;
  const selectedFields = formData.provider
    ? getRequiredFields(formData.provider, providerTypes)
    : [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[540px] max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEditing ? 'Edit Payment Provider' : 'Add Payment Provider'}</DialogTitle>
          <DialogDescription>
            {isEditing
              ? 'Update provider configuration, credentials, and retry settings.'
              : 'Select a provider type and enter your credentials.'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Provider type selector — only shown when adding */}
          {!isEditing && (
            <div className="space-y-2">
              <Label>Provider Type</Label>
              <div className="grid grid-cols-2 gap-3">
                {PROVIDER_TYPES.map((pt) => {
                  const isSelected = formData.provider === pt.id;
                  return (
                    <motion.button
                      key={pt.id}
                      type="button"
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() =>
                        setFormData((prev) => ({
                          ...prev,
                          provider: pt.id,
                          displayName: prev.displayName || pt.name,
                          credentials: {},
                        }))
                      }
                      className={cn(
                        'flex items-center gap-3 rounded-lg border p-3 text-left transition-colors',
                        isSelected
                          ? 'border-nova bg-nova/10 ring-1 ring-nova/30'
                          : 'border-border hover:border-border/80 hover:bg-muted/30',
                      )}
                    >
                      <div
                        className="size-9 rounded-full flex items-center justify-center text-white text-sm font-bold shrink-0"
                        style={{ backgroundColor: pt.color }}
                      >
                        {pt.letter}
                      </div>
                      <span className="text-sm font-medium">{pt.name}</span>
                      {isSelected && (
                        <CheckCircle2 className="size-4 text-nova ml-auto shrink-0" />
                      )}
                    </motion.button>
                  );
                })}
              </div>
            </div>
          )}

          {isEditing && (
            <div className="flex items-center gap-3 rounded-lg border border-border bg-muted/30 p-3">
              <div
                className="size-9 rounded-full flex items-center justify-center text-white text-sm font-bold shrink-0"
                style={{
                  backgroundColor: getProviderBrandColor(formData.provider, providerTypes),
                }}
              >
                {(formData.displayName || formData.provider).charAt(0).toUpperCase()}
              </div>
              <div>
                <p className="text-sm font-medium">{formData.displayName || formData.provider}</p>
                <p className="text-xs text-muted-foreground">Provider type cannot be changed</p>
              </div>
            </div>
          )}

          {/* Display name */}
          <div className="space-y-2">
            <Label htmlFor="pp-display-name">Display Name</Label>
            <Input
              id="pp-display-name"
              placeholder="e.g. Production Stripe"
              value={formData.displayName}
              onChange={(e) => setFormData((prev) => ({ ...prev, displayName: e.target.value }))}
            />
          </div>

          {/* Mode selector */}
          <div className="space-y-2">
            <Label>Mode</Label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setFormData((prev) => ({ ...prev, mode: 'sandbox' }))}
                className={cn(
                  'rounded-lg border p-3 text-center text-sm font-medium transition-colors',
                  formData.mode === 'sandbox'
                    ? 'border-amber-500/40 bg-amber-500/10 text-amber-400 ring-1 ring-amber-500/20'
                    : 'border-border text-muted-foreground hover:bg-muted/30',
                )}
              >
                <CreditCard className="size-4 mx-auto mb-1.5" />
                Sandbox
              </button>
              <button
                type="button"
                onClick={() => setFormData((prev) => ({ ...prev, mode: 'live' }))}
                className={cn(
                  'rounded-lg border p-3 text-center text-sm font-medium transition-colors',
                  formData.mode === 'live'
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400 ring-1 ring-emerald-500/20'
                    : 'border-border text-muted-foreground hover:bg-muted/30',
                )}
              >
                <ExternalLink className="size-4 mx-auto mb-1.5" />
                Live
              </button>
            </div>
          </div>

          {/* Credential fields */}
          {selectedFields.length > 0 && (
            <div className="space-y-4">
              <Label className="text-base">Credentials</Label>
              {selectedFields.map((field) => (
                <div key={field.key} className="space-y-1.5">
                  <Label htmlFor={`cred-${field.key}`} className="text-sm">
                    {field.label}
                    {field.type === 'secret' && (
                      <span className="text-muted-foreground ml-1 font-normal">(secret)</span>
                    )}
                  </Label>
                  <Input
                    id={`cred-${field.key}`}
                    type={field.type === 'secret' ? 'password' : 'text'}
                    placeholder={isEditing && !formData.credentials[field.key]
                      ? '•••••••• (leave blank to keep current)'
                      : field.placeholder}
                    value={formData.credentials[field.key] ?? ''}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        credentials: { ...prev.credentials, [field.key]: e.target.value },
                      }))
                    }
                  />
                  {field.helpText && (
                    <p className="text-[11px] text-muted-foreground/70">{field.helpText}</p>
                  )}
                </div>
              ))}
            </div>
          )}

          <Separator />

          {/* Retry config */}
          <div className="space-y-4">
            <Label className="text-base">Retry Configuration</Label>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="retry-max" className="text-xs text-muted-foreground">
                  Max Attempts
                </Label>
                <Input
                  id="retry-max"
                  type="number"
                  min={0}
                  max={10}
                  value={formData.retryMaxAttempts}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      retryMaxAttempts: Math.max(0, parseInt(e.target.value, 10) || 0),
                    }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="retry-base" className="text-xs text-muted-foreground">
                  Base Delay (ms)
                </Label>
                <Input
                  id="retry-base"
                  type="number"
                  min={0}
                  value={formData.retryBaseDelayMs}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      retryBaseDelayMs: Math.max(0, parseInt(e.target.value, 10) || 0),
                    }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="retry-max-delay" className="text-xs text-muted-foreground">
                  Max Delay (ms)
                </Label>
                <Input
                  id="retry-max-delay"
                  type="number"
                  min={0}
                  value={formData.retryMaxDelayMs}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      retryMaxDelayMs: Math.max(0, parseInt(e.target.value, 10) || 0),
                    }))
                  }
                />
              </div>
            </div>
          </div>
        </div>

        <DialogFooter className="pt-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
            Cancel
          </Button>
          <Button
            onClick={onSubmit}
            disabled={submitting || (!isEditing && !formData.provider)}
            className="bg-nova text-white hover:bg-nova/90"
          >
            {submitting ? <Loader2 className="size-4 mr-2 animate-spin" /> : null}
            {isEditing ? 'Save Changes' : 'Add Provider'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { authHeaders } from '@/hooks/use-auth-headers';
import { useAppStore } from '@/lib/store';
import { PROVIDERS, PROVIDER_LIST, USE_CASES } from '@/lib/ai-infra/providers';
import type { ProviderDefinition } from '@/lib/ai-infra/providers';
import { CapabilityRoutingTab } from './capability-routing-tab';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { Progress } from '@/components/ui/progress';
import { Textarea } from '@/components/ui/textarea';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Table, TableHeader, TableBody, TableHead, TableRow, TableCell,
} from '@/components/ui/table';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose,
} from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import {
  Tooltip, TooltipContent, TooltipProvider, TooltipTrigger,
} from '@/components/ui/tooltip';

import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plug, Cpu, SlidersHorizontal, BarChart3, Route, KeyRound, Gauge,
  ScrollText, HeartPulse, Plus, Loader2, Trash2, Pencil, RefreshCw,
  Eye, EyeOff, CheckCircle2, XCircle, ChevronDown, Star, StarOff,
  Search, Download, AlertTriangle, ShieldCheck, Zap, Clock, ArrowUpRight,
  ArrowDownRight, Activity, Settings, ExternalLink, Info, ChevronLeft,
  ChevronRight, X, RotateCw, Copy, Check,
  MessageSquare, Brain, Code, PenLine, SearchIcon, Eye as EyeIcon,
  ImageIcon, Video, AudioLines, Database, Shield, Bot, GitBranch,
} from 'lucide-react';

// ═══════════════════════════════════════════════════════════════════════════════
// Types
// ═══════════════════════════════════════════════════════════════════════════════

type TabId = 'providers' | 'models' | 'defaults' | 'usage' | 'routing' | 'credentials' | 'limits' | 'logs' | 'health';

interface ProviderRecord {
  id: string;
  name: string;
  providerType: string;
  apiKey: string;
  baseUrl: string;
  orgId?: string;
  projectId?: string;
  region?: string;
  timeout?: number;
  retryCount?: number;
  isActive: boolean;
  modelCount: number;
  lastTestedAt?: string;
  lastTestLatency?: number;
  defaultModel?: string;
  createdAt: string;
  updatedAt: string;
}

interface ModelRecord {
  id: string;
  modelId: string;
  modelName: string;
  providerId: string;
  providerType: string;
  contextWindow: number;
  inputCost: number;
  outputCost: number;
  maxOutputTokens: number;
  capabilities: {
    vision: boolean;
    functionCalling: boolean;
    reasoning: boolean;
    streaming: boolean;
    json: boolean;
    image: boolean;
    video: boolean;
    audio: boolean;
    embedding: boolean;
  };
  enabled: boolean;
  favorite: boolean;
  isDefault: boolean;
  status: string;
  providerStatus: string;
  health: string;
  providerVerified: boolean;
  lastTestedAt: string | null;
  latencyMs: number;
  createdAt: string;
  updatedAt: string;
  provider: {
    id: string;
    name: string;
    providerType: string;
    status: string;
    isActive: boolean;
  } | null;
}

interface UsageStats {
  totalRequests: number;
  totalTokens: number;
  totalCost: number;
  errorRate: number;
  avgLatency: number;
  streamingRequests: number;
  imageRequests: number;
  videoRequests: number;
  costByModel: Array<{ model: string; cost: number }>;
  costByProvider: Array<{ provider: string; cost: number }>;
  dailyRequests: Array<{ date: string; count: number }>;
  prevTotalRequests?: number;
  prevTotalTokens?: number;
  prevTotalCost?: number;
  prevErrorRate?: number;
  prevAvgLatency?: number;
}

interface RoutingRule {
  id: string;
  useCase: string;
  primaryModel: string;
  fallbackModel: string;
  priority: number;
  active: boolean;
  createdAt: string;
}

interface LimitsConfig {
  monthlyBudget: number;
  dailyBudget: number;
  monthlyTokens: number;
  dailyTokens: number;
  monthlyRequests: number;
  dailyRequests: number;
  concurrentRequests: number;
  perUserDailyRequests: number;
  perProjectDailyRequests: number;
  perAgentDailyRequests: number;
}

interface LogEntry {
  id: string;
  timestamp: string;
  provider: string;
  providerType: string;
  model: string;
  type: string;
  tokens: number;
  cost: number;
  duration: number;
  success: boolean;
  userId: string;
}

interface HealthStatus {
  providerId: string;
  providerType: string;
  providerName: string;
  status: 'healthy' | 'degraded' | 'down';
  lastSuccess: string | null;
  lastFailure: string | null;
  consecutiveFailures: number;
  avgLatency: number;
  lastChecked: string;
}

interface UseCaseDefault {
  useCase: string;
  modelId: string;
  providerId: string;
}

interface SyncReport {
  found: number;
  added: number;
  updated: number;
  removed: number;
  unavailable: number;
  enabled: number;
  verifiedAvailable: number;
  verifiedUnavailable: number;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Constants
// ═══════════════════════════════════════════════════════════════════════════════

const TABS: Array<{ id: TabId; label: string; icon: React.ElementType }> = [
  { id: 'providers', label: 'Providers', icon: Plug },
  { id: 'models', label: 'Models', icon: Cpu },
  { id: 'defaults', label: 'Defaults', icon: SlidersHorizontal },
  { id: 'usage', label: 'Usage', icon: BarChart3 },
  { id: 'routing', label: 'Capability Routing', icon: Route },
  { id: 'credentials', label: 'Credentials', icon: KeyRound },
  { id: 'limits', label: 'Limits', icon: Gauge },
  { id: 'logs', label: 'Logs', icon: ScrollText },
  { id: 'health', label: 'Health', icon: HeartPulse },
];

const USE_CASE_ICONS: Record<string, React.ElementType> = {
  MessageSquare, Brain, Code, PenLine, SearchIcon, EyeIcon, ImageIcon,
  Video, AudioLines, Database, Shield, Bot, GitBranch,
};

const PERIODS = [
  { value: 'today', label: 'Today' },
  { value: '7d', label: '7 Days' },
  { value: '30d', label: '30 Days' },
  { value: '90d', label: '90 Days' },
];

const REQUEST_TYPES = ['chat', 'completion', 'embedding', 'image', 'video', 'audio', 'moderation', 'rerank'];

// ═══════════════════════════════════════════════════════════════════════════════
// Helpers
// ═══════════════════════════════════════════════════════════════════════════════

function maskKey(key: string): string {
  if (!key || key.length <= 7) return '••••••••';
  return `${key.slice(0, 3)}${'•'.repeat(Math.min(key.length - 7, 12))}${key.slice(-4)}`;
}

function fmt(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString();
}

function fmtCost(n: number): string {
  return `$${n.toFixed(2)}`;
}

function fmtDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function fmtDate(d: string | null | undefined): string {
  if (!d) return 'Never';
  try {
    return new Date(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  } catch {
    return d;
  }
}

function pctChange(current: number, previous?: number): { value: number; up: boolean } | null {
  if (previous === undefined || previous === null || previous === 0) return null;
  const pct = ((current - previous) / previous) * 100;
  return { value: Math.abs(pct), up: pct >= 0 };
}

function providerColor(type: string): string {
  return PROVIDERS[type]?.color || '#64748b';
}

function providerName(type: string): string {
  return PROVIDERS[type]?.name || type;
}

function statusBadge(status: string) {
  switch (status) {
    case 'healthy': return <Badge className="bg-emerald-500/15 text-emerald-600 border-emerald-500/20">Healthy</Badge>;
    case 'degraded': return <Badge className="bg-amber-500/15 text-amber-600 border-amber-500/20">Degraded</Badge>;
    case 'down': return <Badge className="bg-red-500/15 text-red-600 border-red-500/20">Down</Badge>;
    default: return <Badge variant="secondary">{status}</Badge>;
  }
}

async function apiFetch(url: string, opts?: RequestInit) {
  const res = await fetch(url, { headers: authHeaders(), ...opts });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(err.error || err.message || `HTTP ${res.status}`);
  }
  return res.json();
}

// ═══════════════════════════════════════════════════════════════════════════════
// Main Component
// ═══════════════════════════════════════════════════════════════════════════════

export function AiInfraView() {
  const { memberRole } = useAppStore();
  const isAdmin = memberRole === 'owner' || memberRole === 'admin';

  // ─── Tab state ───────────────────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState<TabId>('providers');

  // ─── Providers state ──────────────────────────────────────────────────────────
  const [providers, setProviders] = useState<ProviderRecord[]>([]);
  const [providersLoading, setProvidersLoading] = useState(true);
  const [showAddProvider, setShowAddProvider] = useState(false);
  const [addStep, setAddStep] = useState(1);
  const [formName, setFormName] = useState('');
  const [formType, setFormType] = useState('openai');
  const [formApiKey, setFormApiKey] = useState('');
  const [formBaseUrl, setFormBaseUrl] = useState('');
  const [formOrgId, setFormOrgId] = useState('');
  const [formProjectId, setFormProjectId] = useState('');
  const [formRegion, setFormRegion] = useState('');
  const [formTimeout, setFormTimeout] = useState(30000);
  const [formRetryCount, setFormRetryCount] = useState(3);
  const [formShowKey, setFormShowKey] = useState(false);
  const [testingConn, setTestingConn] = useState(false);
  const [testResult, setTestResult] = useState<{ latency: number; modelCount: number } | null>(null);
  const [fetchedModels, setFetchedModels] = useState<string[]>([]);
  const [formDefaultModel, setFormDefaultModel] = useState('');
  const [savingProvider, setSavingProvider] = useState(false);
  const [refreshingId, setRefreshingId] = useState<string | null>(null);
  const [editingProvider, setEditingProvider] = useState<ProviderRecord | null>(null);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [syncReport, setSyncReport] = useState<SyncReport | null>(null);
  const [showSyncReport, setShowSyncReport] = useState(false);

  // ─── Models state ─────────────────────────────────────────────────────────────
  const [models, setModels] = useState<ModelRecord[]>([]);
  const [modelsLoading, setModelsLoading] = useState(true);
  const [modelSearch, setModelSearch] = useState('');
  const [modelProviderFilter, setModelProviderFilter] = useState('all');
  const [modelCapabilityFilter, setModelCapabilityFilter] = useState('all');
  const [modelStatusFilter, setModelStatusFilter] = useState('all');
  const [togglingModel, setTogglingModel] = useState<string | null>(null);

  // ─── Defaults state ───────────────────────────────────────────────────────────
  const [defaults, setDefaults] = useState<Record<string, UseCaseDefault>>({});
  const [defaultsLoading, setDefaultsLoading] = useState(true);
  const [savingDefault, setSavingDefault] = useState<string | null>(null);

  // ─── Usage state ──────────────────────────────────────────────────────────────
  const [usage, setUsage] = useState<UsageStats | null>(null);
  const [usageLoading, setUsageLoading] = useState(true);
  const [usagePeriod, setUsagePeriod] = useState('30d');

  // ─── Routing state ────────────────────────────────────────────────────────────
  const [routingRules, setRoutingRules] = useState<RoutingRule[]>([]);
  const [routingLoading, setRoutingLoading] = useState(true);
  const [showAddRule, setShowAddRule] = useState(false);
  const [ruleFormUseCase, setRuleFormUseCase] = useState('');
  const [ruleFormPrimary, setRuleFormPrimary] = useState('');
  const [ruleFormFallback, setRuleFormFallback] = useState('');
  const [ruleFormPriority, setRuleFormPriority] = useState(1);
  const [savingRule, setSavingRule] = useState(false);
  const [editingRule, setEditingRule] = useState<RoutingRule | null>(null);

  // ─── Limits state ─────────────────────────────────────────────────────────────
  const [limits, setLimits] = useState<LimitsConfig>({
    monthlyBudget: 0, dailyBudget: 0, monthlyTokens: 0, dailyTokens: 0,
    monthlyRequests: 0, dailyRequests: 0, concurrentRequests: 0,
    perUserDailyRequests: 0, perProjectDailyRequests: 0, perAgentDailyRequests: 0,
  });
  const [limitsLoading, setLimitsLoading] = useState(true);
  const [savingLimits, setSavingLimits] = useState(false);

  // ─── Logs state ───────────────────────────────────────────────────────────────
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [logsLoading, setLogsLoading] = useState(true);
  const [logsPage, setLogsPage] = useState(1);
  const [logsTotalPages, setLogsTotalPages] = useState(1);
  const [logProviderFilter, setLogProviderFilter] = useState('all');
  const [logModelSearch, setLogModelSearch] = useState('');
  const [logTypeFilter, setLogTypeFilter] = useState('all');
  const [logStatusFilter, setLogStatusFilter] = useState<'all' | 'success' | 'fail'>('all');

  // ─── Health state ─────────────────────────────────────────────────────────────
  const [healthData, setHealthData] = useState<HealthStatus[]>([]);
  const [healthLoading, setHealthLoading] = useState(true);
  const [checkingAllHealth, setCheckingAllHealth] = useState(false);
  const [checkingProviderHealth, setCheckingProviderHealth] = useState<string | null>(null);
  const healthInterval = useRef<ReturnType<typeof setInterval> | null>(null);

  // ─── Credentials reveal state ─────────────────────────────────────────────────
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const revealTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ═══════════════════════════════════════════════════════════════════════════════
  // Data fetchers
  // ═══════════════════════════════════════════════════════════════════════════════

  const fetchProviders = useCallback(async () => {
    setProvidersLoading(true);
    try {
      const data = await apiFetch('/api/ai-infra/providers');
      setProviders(data.providers || data || []);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Failed to load providers';
      toast.error(msg);
      setProviders([]);
    } finally {
      setProvidersLoading(false);
    }
  }, []);

  const fetchModels = useCallback(async () => {
    setModelsLoading(true);
    try {
      const data = await apiFetch('/api/ai-infra/models?includeProvider=true');
      const rawModels = data.models || data || [];
      // Map API format to ModelRecord
      const mapped = rawModels.map((m: Record<string, unknown>) => ({
        id: m.id,
        modelId: m.modelId,
        modelName: m.modelName || m.modelId,
        providerId: m.providerId,
        providerType: m.providerType,
        contextWindow: m.contextWindow || 0,
        inputCost: m.inputCost || 0,
        outputCost: m.outputCost || 0,
        maxOutputTokens: m.maxOutputTokens || 0,
        capabilities: m.capabilities || { vision: m.visionSupport, functionCalling: m.functionCalling, reasoning: m.reasoning, streaming: m.streaming, json: false, image: false, video: false, audio: false, embedding: false },
        enabled: m.isEnabled,
        favorite: m.isFavorite,
        isDefault: m.isDefault,
        status: m.status || 'active',
        providerStatus: m.providerStatus || 'available',
        health: m.health || 'unknown',
        providerVerified: m.providerVerified || false,
        lastTestedAt: m.lastTestedAt || null,
        latencyMs: m.latencyMs || 0,
        createdAt: m.createdAt,
        updatedAt: m.updatedAt,
        provider: m.provider || null,
      }));
      setModels(mapped);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Failed to load models';
      toast.error(msg);
      setModels([]);
    } finally {
      setModelsLoading(false);
    }
  }, []);

  const fetchDefaults = useCallback(async () => {
    setDefaultsLoading(true);
    try {
      const data = await apiFetch('/api/ai-infra/defaults');
      setDefaults(data.defaults || data || {});
    } catch {
      setDefaults({});
    } finally {
      setDefaultsLoading(false);
    }
  }, []);

  const fetchUsage = useCallback(async (period: string) => {
    setUsageLoading(true);
    try {
      const data = await apiFetch(`/api/ai-infra/usage?period=${period}`);
      setUsage(data);
    } catch {
      setUsage(null);
    } finally {
      setUsageLoading(false);
    }
  }, []);

  const fetchRouting = useCallback(async () => {
    setRoutingLoading(true);
    try {
      const data = await apiFetch('/api/ai-infra/routing');
      setRoutingRules(data.rules || data || []);
    } catch {
      setRoutingRules([]);
    } finally {
      setRoutingLoading(false);
    }
  }, []);

  const fetchLimits = useCallback(async () => {
    setLimitsLoading(true);
    try {
      const data = await apiFetch('/api/ai-infra/limits');
      setLimits({ ...limits, ...data });
    } catch {
      // keep defaults
    } finally {
      setLimitsLoading(false);
    }
  }, []);

  const fetchLogs = useCallback(async (page: number) => {
    setLogsLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '50' });
      if (logProviderFilter !== 'all') params.set('provider', logProviderFilter);
      if (logModelSearch) params.set('model', logModelSearch);
      if (logTypeFilter !== 'all') params.set('type', logTypeFilter);
      if (logStatusFilter !== 'all') params.set('status', logStatusFilter);
      const data = await apiFetch(`/api/ai-infra/logs?${params}`);
      setLogs(data.logs || data || []);
      setLogsTotalPages(data.totalPages || 1);
      setLogsPage(page);
    } catch {
      setLogs([]);
    } finally {
      setLogsLoading(false);
    }
  }, [logProviderFilter, logModelSearch, logTypeFilter, logStatusFilter]);

  const fetchHealth = useCallback(async () => {
    setHealthLoading(true);
    try {
      const data = await apiFetch('/api/ai-infra/health');
      setHealthData(data.providers || data || []);
    } catch {
      setHealthData([]);
    } finally {
      setHealthLoading(false);
    }
  }, []);

  // ─── Initial loads ────────────────────────────────────────────────────────────
  useEffect(() => { fetchProviders(); }, [fetchProviders]);

  // Load models when tab opens
  useEffect(() => {
    if (activeTab === 'models' || activeTab === 'defaults') fetchModels();
  }, [activeTab, fetchModels]);

  useEffect(() => {
    if (activeTab === 'defaults') fetchDefaults();
  }, [activeTab, fetchDefaults]);

  useEffect(() => {
    if (activeTab === 'usage') fetchUsage(usagePeriod);
  }, [activeTab, usagePeriod, fetchUsage]);

  useEffect(() => {
    if (activeTab === 'routing') fetchRouting();
  }, [activeTab, fetchRouting]);

  useEffect(() => {
    if (activeTab === 'limits') fetchLimits();
  }, [activeTab, fetchLimits]);

  useEffect(() => {
    if (activeTab === 'logs') fetchLogs(1);
  }, [activeTab, fetchLogs]);

  useEffect(() => {
    if (activeTab === 'health') fetchHealth();
  }, [activeTab, fetchHealth]);

  // Health auto-refresh
  useEffect(() => {
    if (activeTab === 'health') {
      healthInterval.current = setInterval(fetchHealth, 60000);
    }
    return () => {
      if (healthInterval.current) clearInterval(healthInterval.current);
    };
  }, [activeTab, fetchHealth]);

  // Cleanup reveal timer
  useEffect(() => {
    return () => {
      if (revealTimer.current) clearTimeout(revealTimer.current);
    };
  }, []);

  // ═══════════════════════════════════════════════════════════════════════════════
  // Provider handlers
  // ═══════════════════════════════════════════════════════════════════════════════

  const resetAddForm = () => {
    setFormName(''); setFormType('openai'); setFormApiKey(''); setFormBaseUrl('');
    setFormOrgId(''); setFormProjectId(''); setFormRegion('');
    setFormTimeout(30000); setFormRetryCount(3); setFormShowKey(false);
    setTestResult(null); setFetchedModels([]); setFormDefaultModel(''); setAddStep(1);
  };

  const openAddProvider = () => { resetAddForm(); setShowAddProvider(true); };

  const handleTypeChange = (type: string) => {
    setFormType(type);
    setFormBaseUrl(PROVIDERS[type]?.defaultBaseUrl || '');
    setFormOrgId(''); setFormProjectId(''); setFormRegion('');
  };

  const handleTestConnection = async () => {
    setTestingConn(true);
    setTestResult(null);
    try {
      const data = await apiFetch('/api/ai-infra/providers/test', {
        method: 'POST',
        body: JSON.stringify({
          providerType: formType, apiKey: formApiKey, baseUrl: formBaseUrl,
          orgId: formOrgId, projectId: formProjectId, region: formRegion,
        }),
      });
      setTestResult({ latency: data.latency || 0, modelCount: data.modelCount || 0 });
      setFetchedModels(data.models || []);
      setAddStep(4);
      toast.success(`Connection successful! ${data.modelCount || 0} models found`);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Connection failed';
      toast.error(msg);
    } finally {
      setTestingConn(false);
    }
  };

  const handleSaveProvider = async () => {
    setSavingProvider(true);
    try {
      await apiFetch('/api/ai-infra/providers', {
        method: 'POST',
        body: JSON.stringify({
          name: formName, providerType: formType, apiKey: formApiKey,
          baseUrl: formBaseUrl, orgId: formOrgId, projectId: formProjectId,
          region: formRegion, timeout: formTimeout, retryCount: formRetryCount,
          defaultModel: formDefaultModel,
        }),
      });
      toast.success('Provider saved');
      setShowAddProvider(false);
      fetchProviders();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Failed to save';
      toast.error(msg);
    } finally {
      setSavingProvider(false);
    }
  };

  const handleSetActive = async (id: string) => {
    try {
      await apiFetch(`/api/ai-infra/providers/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ isActive: true }),
      });
      toast.success('Provider activated');
      fetchProviders();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Failed');
    }
  };

  const handleRefreshModels = async (id: string) => {
    setRefreshingId(id);
    try {
      const data = await apiFetch(`/api/ai-infra/providers/${id}/refresh`, { 
        method: 'POST',
        body: JSON.stringify({ verifyAvailability: true }),
      });
      if (data.report) {
        setSyncReport(data.report);
        setShowSyncReport(true);
        const r = data.report;
        toast.success(`Sync complete: ${r.found} found, ${r.enabled} enabled, ${r.added} new`);
      } else {
        toast.success(data.success ? 'Models refreshed' : 'Refresh completed');
      }
      fetchProviders();
      fetchModels();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Refresh failed');
    } finally {
      setRefreshingId(null);
    }
  };

  const handleDeleteProvider = async (id: string) => {
    try {
      await apiFetch(`/api/ai-infra/providers/${id}`, { method: 'DELETE' });
      toast.success('Provider deleted');
      fetchProviders();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Delete failed');
    }
  };

  const handleEditProvider = (p: ProviderRecord) => {
    setEditingProvider(p);
    setFormName(p.name);
    setFormType(p.providerType);
    setFormBaseUrl(p.baseUrl);
    setFormOrgId(p.orgId || '');
    setFormProjectId(p.projectId || '');
    setFormRegion(p.region || '');
    setFormTimeout(p.timeout || 30000);
    setFormRetryCount(p.retryCount || 3);
    setShowEditDialog(true);
  };

  const handleSaveEditProvider = async () => {
    if (!editingProvider) return;
    setSavingProvider(true);
    try {
      await apiFetch(`/api/ai-infra/providers/${editingProvider.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: formName, baseUrl: formBaseUrl, orgId: formOrgId,
          projectId: formProjectId, region: formRegion,
          timeout: formTimeout, retryCount: formRetryCount,
        }),
      });
      toast.success('Provider updated');
      setShowEditDialog(false);
      setEditingProvider(null);
      fetchProviders();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Update failed');
    } finally {
      setSavingProvider(false);
    }
  };

  // ═══════════════════════════════════════════════════════════════════════════════
  // Model handlers
  // ═══════════════════════════════════════════════════════════════════════════════

  const [testingModel, setTestingModel] = useState<string | null>(null);

  const handleToggleModel = async (model: ModelRecord) => {
    // Prevent enabling unavailable/deprecated models
    if (!model.enabled && (model.providerStatus === 'unavailable' || model.providerStatus === 'deprecated' || model.providerStatus === 'private')) {
      toast.error(`Cannot enable: model is ${model.providerStatus}`);
      return;
    }
    setTogglingModel(model.id);
    try {
      await apiFetch('/api/ai-infra/models', {
        method: 'PUT',
        body: JSON.stringify({ id: model.id, isEnabled: !model.enabled }),
      });
      toast.success(`Model ${model.enabled ? 'disabled — excluded from routing' : 'enabled — visible to creators'}`);
      fetchModels();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Failed');
    } finally {
      setTogglingModel(null);
    }
  };

  const handleToggleFavorite = async (model: ModelRecord) => {
    try {
      await apiFetch('/api/ai-infra/models', {
        method: 'PUT',
        body: JSON.stringify({ id: model.id, isFavorite: !model.favorite }),
      });
      fetchModels();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Failed');
    }
  };

  const handleTestModel = async (model: ModelRecord) => {
    setTestingModel(model.id);
    try {
      const data = await apiFetch('/api/ai-infra/models/test', {
        method: 'POST',
        body: JSON.stringify({ modelId: model.id }),
      });
      if (data.success) {
        toast.success(`${model.modelId}: ${data.health} (${data.latencyMs}ms)`);
      } else {
        toast.error(`${model.modelId}: ${data.error || 'Failed'}`);
      }
      fetchModels();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Test failed');
    } finally {
      setTestingModel(null);
    }
  };

  const handleSetDefaultModel = async (model: ModelRecord) => {
    try {
      await apiFetch('/api/ai-infra/models', {
        method: 'PUT',
        body: JSON.stringify({ id: model.id, isDefault: true }),
      });
      toast.success(`${model.modelId} set as default`);
      fetchModels();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Failed');
    }
  };

  // ═══════════════════════════════════════════════════════════════════════════════
  // Defaults handlers
  // ═══════════════════════════════════════════════════════════════════════════════

  const handleSaveDefault = async (useCase: string, modelId: string, providerId: string) => {
    setSavingDefault(useCase);
    try {
      await apiFetch('/api/ai-infra/defaults', {
        method: 'PUT',
        body: JSON.stringify({ useCase, modelId, providerId }),
      });
      toast.success(`Default updated for ${useCase}`);
      fetchDefaults();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Failed');
    } finally {
      setSavingDefault(null);
    }
  };

  // ═══════════════════════════════════════════════════════════════════════════════
  // Routing handlers
  // ═══════════════════════════════════════════════════════════════════════════════

  const handleSaveRule = async () => {
    setSavingRule(true);
    try {
      if (editingRule) {
        await apiFetch(`/api/ai-infra/routing/${editingRule.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            useCase: ruleFormUseCase, primaryModel: ruleFormPrimary,
            fallbackModel: ruleFormFallback, priority: ruleFormPriority,
          }),
        });
        toast.success('Rule updated');
      } else {
        await apiFetch('/api/ai-infra/routing', {
          method: 'POST',
          body: JSON.stringify({
            useCase: ruleFormUseCase, primaryModel: ruleFormPrimary,
            fallbackModel: ruleFormFallback, priority: ruleFormPriority,
          }),
        });
        toast.success('Rule created');
      }
      setShowAddRule(false);
      setEditingRule(null);
      fetchRouting();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Failed');
    } finally {
      setSavingRule(false);
    }
  };

  const handleDeleteRule = async (id: string) => {
    try {
      await apiFetch(`/api/ai-infra/routing/${id}`, { method: 'DELETE' });
      toast.success('Rule deleted');
      fetchRouting();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Failed');
    }
  };

  const handleToggleRule = async (rule: RoutingRule) => {
    try {
      await apiFetch(`/api/ai-infra/routing/${rule.id}`, {
        method: 'PUT',
        body: JSON.stringify({ active: !rule.active }),
      });
      fetchRouting();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Failed');
    }
  };

  // ═══════════════════════════════════════════════════════════════════════════════
  // Limits handlers
  // ═══════════════════════════════════════════════════════════════════════════════

  const handleSaveLimits = async () => {
    setSavingLimits(true);
    try {
      await apiFetch('/api/ai-infra/limits', {
        method: 'PUT',
        body: JSON.stringify(limits),
      });
      toast.success('Limits saved');
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Failed');
    } finally {
      setSavingLimits(false);
    }
  };

  // ═══════════════════════════════════════════════════════════════════════════════
  // Logs handlers
  // ═══════════════════════════════════════════════════════════════════════════════

  const handleClearLogs = async () => {
    try {
      await apiFetch('/api/ai-infra/logs', {
        method: 'DELETE',
        body: JSON.stringify({ olderThanDays: 30 }),
      });
      toast.success('Old logs cleared');
      fetchLogs(1);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Failed');
    }
  };

  const handleExportCsv = () => {
    const header = 'Time,Provider,Model,Type,Tokens,Cost ($),Duration (ms),Status\n';
    const rows = logs.map(l =>
      `${l.timestamp},${l.provider},${l.model},${l.type},${l.tokens},${l.cost.toFixed(4)},${l.duration},${l.success ? 'success' : 'fail'}`
    ).join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ai-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('CSV exported');
  };

  // ═══════════════════════════════════════════════════════════════════════════════
  // Health handlers
  // ═══════════════════════════════════════════════════════════════════════════════

  const handleCheckAllHealth = async () => {
    setCheckingAllHealth(true);
    try {
      await apiFetch('/api/ai-infra/health', { method: 'POST' });
      toast.success('Health checks initiated');
      setTimeout(fetchHealth, 2000);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Failed');
    } finally {
      setCheckingAllHealth(false);
    }
  };

  const handleCheckProviderHealth = async (pId: string) => {
    setCheckingProviderHealth(pId);
    try {
      await apiFetch('/api/ai-infra/health', {
        method: 'POST',
        body: JSON.stringify({ providerId: pId }),
      });
      toast.success('Health check triggered');
      setTimeout(fetchHealth, 1500);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Failed');
    } finally {
      setCheckingProviderHealth(null);
    }
  };

  // ═══════════════════════════════════════════════════════════════════════════════
  // Credential handlers
  // ═══════════════════════════════════════════════════════════════════════════════

  const handleRevealKey = (id: string) => {
    if (revealTimer.current) clearTimeout(revealTimer.current);
    setRevealedKey(id);
    revealTimer.current = setTimeout(() => setRevealedKey(null), 5000);
  };

  const handleRotateKey = async (p: ProviderRecord) => {
    try {
      const newKey = prompt(`Enter new API key for ${p.name}:`);
      if (!newKey) return;
      await apiFetch(`/api/ai-infra/providers/${p.id}`, {
        method: 'PUT',
        body: JSON.stringify({ apiKey: newKey }),
      });
      toast.success('API key rotated');
      fetchProviders();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Failed');
    }
  };

  const handleCopyKey = (key: string) => {
    navigator.clipboard.writeText(key);
    toast.success('Copied to clipboard');
  };

  // ═══════════════════════════════════════════════════════════════════════════════
  // Loading Spinner helper
  // ═══════════════════════════════════════════════════════════════════════════════

  const Spin = ({ className }: { className?: string }) => (
    <Loader2 className={`w-4 h-4 animate-spin ${className || ''}`} />
  );

  // ═══════════════════════════════════════════════════════════════════════════════
  // Tab 1: Providers
  // ═══════════════════════════════════════════════════════════════════════════════

  const renderProviders = () => {
    if (providersLoading) {
      return <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28" />)}</div>;
    }

    const total = providers.length;
    const active = providers.filter(p => p.isActive).length;
    const withModels = providers.filter(p => p.modelCount > 0).length;
    const needsAttention = providers.filter(p => !p.isActive || (p.lastTestedAt && p.lastTestLatency && p.lastTestLatency > 5000)).length;

    return (
      <div className="space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { label: 'Total Providers', value: total, icon: Plug, color: 'text-bh' },
            { label: 'Active', value: active, icon: CheckCircle2, color: 'text-emerald-500' },
            { label: 'With Models', value: withModels, icon: Cpu, color: 'text-blue-500' },
            { label: 'Needs Attention', value: needsAttention, icon: AlertTriangle, color: 'text-amber-500' },
          ].map(s => (
            <Card key={s.label} className="py-4">
              <CardContent className="flex items-center gap-3">
                <div className={`p-2 rounded-lg bg-muted ${s.color}`}><s.icon className="w-5 h-5" /></div>
                <div>
                  <p className="text-2xl font-bold">{s.value}</p>
                  <p className="text-xs text-muted-foreground">{s.label}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Actions */}
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">Providers</h3>
          <Button size="sm" onClick={openAddProvider} disabled={!isAdmin}><Plus className="w-4 h-4 mr-1.5" />Add Provider</Button>
        </div>

        {/* Provider list */}
        {providers.length === 0 ? (
          <Card className="py-8">
            <CardContent className="text-center text-muted-foreground text-sm">
              <Plug className="w-8 h-8 mx-auto mb-2 opacity-40" />
              <p>No providers configured yet. Add your first provider to get started.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {providers.map(p => {
              const def = PROVIDERS[p.providerType];
              return (
                <Card key={p.id} className="py-4">
                  <CardContent className="space-y-3">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: def?.color || '#64748b' }} />
                        <div>
                          <p className="font-medium text-sm">{p.name}</p>
                          <p className="text-xs text-muted-foreground">{def?.name || p.providerType}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {p.isActive ? <Badge className="bg-emerald-500/15 text-emerald-600 border-emerald-500/20 text-[10px] px-1.5">Active</Badge> : <Badge variant="secondary" className="text-[10px] px-1.5">Inactive</Badge>}
                      </div>
                    </div>
                    <div className="flex items-center gap-4 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1"><Cpu className="w-3 h-3" />{p.modelCount} models</span>
                      {p.lastTestLatency != null && <span className="flex items-center gap-1"><Zap className="w-3 h-3" />{p.lastTestLatency}ms</span>}
                      {p.lastTestedAt && <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{fmtDate(p.lastTestedAt)}</span>}
                    </div>
                    <div className="flex items-center gap-1.5 pt-1">
                      {!p.isActive && (
                        <TooltipProvider><Tooltip><TooltipTrigger asChild>
                          <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => handleSetActive(p.id)}><CheckCircle2 className="w-3 h-3 mr-1" />Activate</Button>
                        </TooltipTrigger><TooltipContent>Set as active</TooltipContent></Tooltip></TooltipProvider>
                      )}
                      <Button variant="outline" size="sm" className="h-7 text-xs" disabled={refreshingId === p.id} onClick={() => handleRefreshModels(p.id)}>
                        {refreshingId === p.id ? <Spin /> : <RefreshCw className="w-3 h-3 mr-1" />}Refresh
                      </Button>
                      <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => handleEditProvider(p)}><Pencil className="w-3 h-3 mr-1" />Edit</Button>
                      <AlertDialog>
                        <AlertDialogTrigger asChild><Button variant="outline" size="sm" className="h-7 text-xs text-destructive hover:bg-destructive/10"><Trash2 className="w-3 h-3 mr-1" />Delete</Button></AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader><AlertDialogTitle>Delete {p.name}?</AlertDialogTitle><AlertDialogDescription>This will remove the provider and all its model configurations. This action cannot be undone.</AlertDialogDescription></AlertDialogHeader>
                          <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={() => handleDeleteProvider(p.id)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction></AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {/* Add Provider Dialog */}
        <Dialog open={showAddProvider} onOpenChange={(open) => { if (!open) { setShowAddProvider(false); resetAddForm(); } }}>
          <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader><DialogTitle>Add Provider</DialogTitle><DialogDescription>Configure a new AI provider in {addStep}/4</DialogDescription></DialogHeader>

            {/* Step indicators */}
            <div className="flex gap-2 mb-2">
              {[1, 2, 3, 4].map(s => (
                <div key={s} className={`h-1 flex-1 rounded-full ${s <= addStep ? 'bg-bh' : 'bg-muted'}`} />
              ))}
            </div>

            <div className="space-y-4">
              {/* Step 1: Name & Type */}
              {addStep >= 1 && (
                <div className="space-y-3">
                  <div><Label className="text-xs">Provider Name</Label><Input value={formName} onChange={e => setFormName(e.target.value)} placeholder="e.g., My OpenAI" className="mt-1" /></div>
                  <div>
                    <Label className="text-xs">Provider Type</Label>
                    <Select value={formType} onValueChange={handleTypeChange}>
                      <SelectTrigger className="w-full mt-1"><SelectValue /></SelectTrigger>
                      <SelectContent className="max-h-64">
                        {PROVIDER_LIST.map(p => (
                          <SelectItem key={p.id} value={p.id}>
                            <div className="flex items-center gap-2"><div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: p.color }} /><span>{p.name}</span><span className="text-xs text-muted-foreground">{p.description}</span></div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}

              {/* Step 2: API Key & Base URL */}
              {addStep >= 2 && (
                <div className="space-y-3">
                  <Separator />
                  <div>
                    <Label className="text-xs">API Key</Label>
                    <div className="relative mt-1">
                      <Input type={formShowKey ? 'text' : 'password'} value={formApiKey} onChange={e => setFormApiKey(e.target.value)} placeholder="sk-..." className="pr-10" />
                      <Button variant="ghost" size="sm" className="absolute right-0 top-0 h-full px-2" onClick={() => setFormShowKey(!formShowKey)}>{formShowKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</Button>
                    </div>
                  </div>
                  {PROVIDERS[formType]?.supportsCustomBaseUrl && (
                    <div>
                      <Label className="text-xs">Base URL</Label>
                      <Input value={formBaseUrl} onChange={e => setFormBaseUrl(e.target.value)} placeholder="https://api.openai.com/v1" className="mt-1" />
                    </div>
                  )}
                  <Button className="w-full" onClick={handleTestConnection} disabled={!formName || !formApiKey || testingConn}>
                    {testingConn ? <><Spin className="mr-2" />Testing...</> : 'Test Connection'}
                  </Button>
                  {testResult && (
                    <div className="flex items-center gap-2 p-3 rounded-lg bg-emerald-500/10 text-emerald-600 text-sm">
                      <CheckCircle2 className="w-4 h-4" />
                      Connected in {testResult.latency}ms — {testResult.modelCount} models found
                    </div>
                  )}
                </div>
              )}

              {/* Step 3: Optional fields */}
              {addStep >= 3 && (
                <div className="space-y-3">
                  <Separator />
                  {PROVIDERS[formType]?.needsOrgId && (
                    <div><Label className="text-xs">Organization ID</Label><Input value={formOrgId} onChange={e => setFormOrgId(e.target.value)} className="mt-1" /></div>
                  )}
                  {PROVIDERS[formType]?.needsProjectId && (
                    <div><Label className="text-xs">Project ID</Label><Input value={formProjectId} onChange={e => setFormProjectId(e.target.value)} className="mt-1" /></div>
                  )}
                  {PROVIDERS[formType]?.needsRegion && (
                    <div><Label className="text-xs">Region</Label><Input value={formRegion} onChange={e => setFormRegion(e.target.value)} placeholder="us-east-1" className="mt-1" /></div>
                  )}
                  <div className="grid grid-cols-2 gap-3">
                    <div><Label className="text-xs">Timeout (ms)</Label><Input type="number" value={formTimeout} onChange={e => setFormTimeout(Number(e.target.value))} className="mt-1" /></div>
                    <div><Label className="text-xs">Retry Count</Label><Input type="number" value={formRetryCount} onChange={e => setFormRetryCount(Number(e.target.value))} className="mt-1" /></div>
                  </div>
                </div>
              )}

              {/* Step 4: Default model */}
              {addStep >= 4 && fetchedModels.length > 0 && (
                <div className="space-y-3">
                  <Separator />
                  <div>
                    <Label className="text-xs">Default Model</Label>
                    <Select value={formDefaultModel} onValueChange={setFormDefaultModel}>
                      <SelectTrigger className="w-full mt-1"><SelectValue placeholder="Select default model" /></SelectTrigger>
                      <SelectContent className="max-h-64">
                        {fetchedModels.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <Button className="w-full" onClick={handleSaveProvider} disabled={!formName || savingProvider}>
                    {savingProvider ? <><Spin className="mr-2" />Saving...</> : 'Save Provider'}
                  </Button>
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>

        {/* Edit Provider Dialog */}
        <Dialog open={showEditDialog} onOpenChange={(open) => { if (!open) setShowEditDialog(false); }}>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader><DialogTitle>Edit Provider</DialogTitle><DialogDescription>Update provider settings</DialogDescription></DialogHeader>
            <div className="space-y-4">
              <div><Label className="text-xs">Name</Label><Input value={formName} onChange={e => setFormName(e.target.value)} className="mt-1" /></div>
              {PROVIDERS[formType]?.supportsCustomBaseUrl && (
                <div><Label className="text-xs">Base URL</Label><Input value={formBaseUrl} onChange={e => setFormBaseUrl(e.target.value)} className="mt-1" /></div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div><Label className="text-xs">Timeout (ms)</Label><Input type="number" value={formTimeout} onChange={e => setFormTimeout(Number(e.target.value))} className="mt-1" /></div>
                <div><Label className="text-xs">Retry Count</Label><Input type="number" value={formRetryCount} onChange={e => setFormRetryCount(Number(e.target.value))} className="mt-1" /></div>
              </div>
              <Button className="w-full" onClick={handleSaveEditProvider} disabled={savingProvider}>{savingProvider ? <><Spin className="mr-2" />Saving...</> : 'Update'}</Button>
            </div>
          </DialogContent>
        </Dialog>


        {/* Sync Report Dialog */}
        <Dialog open={showSyncReport} onOpenChange={(open) => { if (!open) { setShowSyncReport(false); setSyncReport(null); } }}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2"><RefreshCw className="w-5 h-5 text-bh" />Sync Report</DialogTitle>
              <DialogDescription>Model synchronization results</DialogDescription>
            </DialogHeader>
            {syncReport && (
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-3">
                  <Card className="py-3"><CardContent className="text-center space-y-1"><p className="text-2xl font-bold text-bh">{syncReport.found}</p><p className="text-[11px] text-muted-foreground">Found</p></CardContent></Card>
                  <Card className="py-3"><CardContent className="text-center space-y-1"><p className="text-2xl font-bold text-emerald-500">{syncReport.added}</p><p className="text-[11px] text-muted-foreground">Added</p></CardContent></Card>
                  <Card className="py-3"><CardContent className="text-center space-y-1"><p className="text-2xl font-bold text-blue-500">{syncReport.updated}</p><p className="text-[11px] text-muted-foreground">Updated</p></CardContent></Card>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <Card className="py-3"><CardContent className="text-center space-y-1"><p className="text-2xl font-bold text-red-500">{syncReport.removed}</p><p className="text-[11px] text-muted-foreground">Removed</p></CardContent></Card>
                  <Card className="py-3"><CardContent className="text-center space-y-1"><p className="text-2xl font-bold text-amber-500">{syncReport.unavailable}</p><p className="text-[11px] text-muted-foreground">Unavailable</p></CardContent></Card>
                  <Card className="py-3"><CardContent className="text-center space-y-1"><p className="text-2xl font-bold text-emerald-600">{syncReport.enabled}</p><p className="text-[11px] text-muted-foreground">Enabled</p></CardContent></Card>
                </div>
                <Separator />
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex items-center gap-2 p-2.5 rounded-lg bg-emerald-500/10">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    <div><p className="text-sm font-semibold text-emerald-600">{syncReport.verifiedAvailable}</p><p className="text-[11px] text-muted-foreground">Verified Available</p></div>
                  </div>
                  <div className="flex items-center gap-2 p-2.5 rounded-lg bg-red-500/10">
                    <XCircle className="w-4 h-4 text-red-500 shrink-0" />
                    <div><p className="text-sm font-semibold text-red-600">{syncReport.verifiedUnavailable}</p><p className="text-[11px] text-muted-foreground">Verified Unavailable</p></div>
                  </div>
                </div>
              </div>
            )}
            <DialogFooter>
              <DialogClose asChild><Button variant="outline">Close</Button></DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>      </div>
    );
  };

  // ═══════════════════════════════════════════════════════════════════════════════
  // Tab 2: Models
  // ═══════════════════════════════════════════════════════════════════════════════

  const renderModels = () => {
    const enabledModels = models.filter(m => m.enabled);
    const uniqueProviders = [...new Set(models.map(m => m.providerType))].sort();

    const filtered = models.filter(m => {
      if (modelSearch && !m.modelId.toLowerCase().includes(modelSearch.toLowerCase())) return false;
      if (modelProviderFilter !== 'all' && m.providerType !== modelProviderFilter) return false;
      if (modelCapabilityFilter !== 'all') {
        if (modelCapabilityFilter === 'vision' && !m.capabilities?.vision) return false;
        if (modelCapabilityFilter === 'reasoning' && !m.capabilities?.reasoning) return false;
        if (modelCapabilityFilter === 'functionCalling' && !m.capabilities?.functionCalling) return false;
      }
      if (modelStatusFilter === 'enabled' && !m.enabled) return false;
      if (modelStatusFilter === 'disabled' && m.enabled) return false;
      if (modelStatusFilter === 'unavailable' && m.providerStatus !== 'unavailable') return false;
      if (modelStatusFilter === 'deprecated' && m.providerStatus !== 'deprecated') return false;
      if (modelStatusFilter === 'verified' && !m.providerVerified) return false;
      return true;
    });

    return (
      <div className="space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { label: 'Total Models', value: models.length },
            { label: 'Enabled', value: models.filter(m => m.enabled).length },
            { label: 'Unavailable', value: models.filter(m => m.providerStatus === 'unavailable').length },
            { label: 'Verified', value: models.filter(m => m.providerVerified).length },
          ].map(s => (
            <Card key={s.label} className="py-4"><CardContent className="flex items-center gap-3"><div className="p-2 rounded-lg bg-muted text-bh"><Cpu className="w-5 h-5" /></div><div><p className="text-2xl font-bold">{s.value}</p><p className="text-xs text-muted-foreground">{s.label}</p></div></CardContent></Card>
          ))}
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input placeholder="Search models..." value={modelSearch} onChange={e => setModelSearch(e.target.value)} className="pl-9" />
          </div>
          <Select value={modelProviderFilter} onValueChange={setModelProviderFilter}>
            <SelectTrigger className="w-[160px]"><SelectValue placeholder="Provider" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Providers</SelectItem>
              {uniqueProviders.map(p => <SelectItem key={p} value={p}><div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full" style={{ backgroundColor: providerColor(p) }} />{providerName(p)}</div></SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={modelCapabilityFilter} onValueChange={setModelCapabilityFilter}>
            <SelectTrigger className="w-[140px]"><SelectValue placeholder="Capability" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="vision">Vision</SelectItem>
              <SelectItem value="reasoning">Reasoning</SelectItem>
              <SelectItem value="functionCalling">Function Calling</SelectItem>
            </SelectContent>
          </Select>
          <Select value={modelStatusFilter} onValueChange={setModelStatusFilter}>
            <SelectTrigger className="w-[130px]"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="enabled">Enabled</SelectItem>
              <SelectItem value="disabled">Disabled</SelectItem>
              <SelectItem value="unavailable">Unavailable</SelectItem>
              <SelectItem value="deprecated">Deprecated</SelectItem>
              <SelectItem value="verified">Verified</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" onClick={() => { fetchModels(); }}><RefreshCw className="w-4 h-4 mr-1.5" />Refresh</Button>
        </div>

        {/* Table */}
        {modelsLoading ? (
          <Card className="py-4"><CardContent className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10" />)}</CardContent></Card>
        ) : filtered.length === 0 ? (
          <Card className="py-8"><CardContent className="text-center text-muted-foreground text-sm"><Cpu className="w-8 h-8 mx-auto mb-2 opacity-40" /><p>No models found</p></CardContent></Card>
        ) : (
          <Card className="py-0 overflow-hidden">
            <Table>
              <TableHeader><TableRow>
                <TableHead>Model</TableHead>
                <TableHead className="hidden sm:table-cell">Provider</TableHead>
                <TableHead className="hidden md:table-cell">Context</TableHead>
                <TableHead className="hidden lg:table-cell text-center">Vision</TableHead>
                <TableHead className="hidden lg:table-cell text-center">Reason</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden md:table-cell">Health</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {filtered.map(m => {
                  const caps = m.capabilities || {};
                  return (
                  <TableRow key={m.id} className={!m.enabled ? 'opacity-60' : ''}>
                    <TableCell>
                      <div className="flex items-center gap-2 min-w-0">
                        <button onClick={() => handleToggleFavorite(m)} className="text-muted-foreground hover:text-amber-500 transition-colors shrink-0">
                          {m.favorite ? <Star className="w-4 h-4 fill-amber-500 text-amber-500" /> : <StarOff className="w-4 h-4" />}
                        </button>
                        <div className="min-w-0">
                          <span className="font-medium text-sm block truncate">{m.modelName || m.modelId}</span>
                          <span className="text-[10px] text-muted-foreground block truncate">{m.modelId}</span>
                        </div>
                        {m.isDefault && <Badge className="text-[9px] px-1 py-0 bg-bh/15 text-bh border-bh/20 shrink-0">Default</Badge>}
                        {m.providerVerified && <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />}
                      </div>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">
                      <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full" style={{ backgroundColor: providerColor(m.providerType) }} /><span className="text-xs">{providerName(m.providerType)}</span></div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-xs text-muted-foreground">{m.contextWindow ? `${fmt(m.contextWindow)}` : '—'}</TableCell>
                    <TableCell className="hidden lg:table-cell text-center">{caps.vision ? <CheckCircle2 className="w-4 h-4 text-emerald-500 mx-auto" /> : <span className="text-muted-foreground/30">—</span>}</TableCell>
                    <TableCell className="hidden lg:table-cell text-center">{caps.reasoning ? <CheckCircle2 className="w-4 h-4 text-emerald-500 mx-auto" /> : <span className="text-muted-foreground/30">—</span>}</TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-0.5">
                        {m.enabled
                          ? <Badge className="bg-emerald-500/15 text-emerald-600 border-emerald-500/20 text-[10px] px-1.5 w-fit">Enabled</Badge>
                          : <Badge variant="secondary" className="text-[10px] px-1.5 w-fit">Disabled</Badge>
                        }
                        {m.providerStatus && m.providerStatus !== 'available' && (
                          <Badge variant="outline" className={`text-[9px] px-1 w-fit ${
                            m.providerStatus === 'unavailable' ? 'border-amber-500/30 text-amber-600' :
                            m.providerStatus === 'deprecated' ? 'border-red-500/30 text-red-600' :
                            m.providerStatus === 'beta' ? 'border-blue-500/30 text-blue-600' :
                            m.providerStatus === 'preview' ? 'border-purple-500/30 text-purple-600' :
                            m.providerStatus === 'private' ? 'border-zinc-500/30 text-zinc-600' : ''
                          }`}>{m.providerStatus}</Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      {m.lastTestedAt ? (
                        <div className="flex items-center gap-1 text-[10px]">
                          <span className={`w-1.5 h-1.5 rounded-full ${m.health === 'healthy' ? 'bg-emerald-500' : m.health === 'slow' ? 'bg-amber-500' : 'bg-red-500'}`} />
                          <span className="text-muted-foreground">{fmtDuration(m.latencyMs)}</span>
                        </div>
                      ) : <span className="text-[10px] text-muted-foreground/50">Never tested</span>}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-0.5">
                        <TooltipProvider><Tooltip><TooltipTrigger asChild>
                          <Button variant="ghost" size="sm" className="h-7 w-7 p-0" disabled={testingModel === m.id} onClick={() => handleTestModel(m)}>
                            {testingModel === m.id ? <Spin /> : <Zap className="w-3.5 h-3.5" />}
                          </Button>
                        </TooltipTrigger><TooltipContent>Test model</TooltipContent></Tooltip></TooltipProvider>
                        <TooltipProvider><Tooltip><TooltipTrigger asChild>
                          <Button variant="ghost" size="sm" className={`h-7 w-7 p-0 ${m.enabled ? 'text-emerald-600 hover:text-emerald-700' : 'text-muted-foreground'}`} disabled={togglingModel === m.id} onClick={() => handleToggleModel(m)}>
                            {togglingModel === m.id ? <Spin /> : <Power className="w-3.5 h-3.5" />}
                          </Button>
                        </TooltipTrigger><TooltipContent>{m.enabled ? 'Disable — exclude from routing' : 'Enable — visible to creators'}</TooltipContent></Tooltip></TooltipProvider>
                        {!m.isDefault && m.enabled && (
                          <TooltipProvider><Tooltip><TooltipTrigger asChild>
                            <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => handleSetDefaultModel(m)}><Star className="w-3.5 h-3.5" /></Button>
                          </TooltipTrigger><TooltipContent>Set as default</TooltipContent></Tooltip></TooltipProvider>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card>
        )}
      </div>
    );
  };

  // Helper component for Power icon since it's not in the list
  const Power = ({ className }: { className?: string }) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M18.36 6.64a9 9 0 1 1-12.73 0"/><line x1="12" y1="2" x2="12" y2="12"/></svg>
  );

  // ═══════════════════════════════════════════════════════════════════════════════
  // Tab 3: Defaults
  // ═══════════════════════════════════════════════════════════════════════════════

  const renderDefaults = () => {
    const enabledModels = models.filter(m => m.enabled);
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold">Use Case Defaults</h3>
            <p className="text-xs text-muted-foreground">Assign a default model to each use case</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => { fetchModels(); fetchDefaults(); }}><RefreshCw className="w-4 h-4 mr-1.5" />Refresh</Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {USE_CASES.map(uc => {
            const Icon = USE_CASE_ICONS[uc.icon] || Settings;
            const current = defaults[uc.id];
            return (
              <Card key={uc.id} className="py-4">
                <CardContent className="space-y-3">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-lg bg-muted text-bh"><Icon className="w-4 h-4" /></div>
                    <div>
                      <p className="font-medium text-sm">{uc.label}</p>
                      {current && (
                        <p className="text-xs text-muted-foreground flex items-center gap-1">
                          <div className="w-2 h-2 rounded-full" style={{ backgroundColor: providerColor(current.providerId) }} />
                          {current.modelId}
                        </p>
                      )}
                    </div>
                  </div>
                  <Select
                    value={current?.modelId || ''}
                    onValueChange={(v) => {
                      const m = enabledModels.find(em => em.modelId === v);
                      if (m) handleSaveDefault(uc.id, m.modelId, m.providerType);
                    }}
                    disabled={savingDefault === uc.id || defaultsLoading}
                  >
                    <SelectTrigger className="w-full"><SelectValue placeholder={defaultsLoading ? 'Loading...' : 'Select model'} /></SelectTrigger>
                    <SelectContent className="max-h-64">
                      {enabledModels.map(m => (
                        <SelectItem key={m.modelId} value={m.modelId}>
                          <div className="flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full" style={{ backgroundColor: providerColor(m.providerType) }} />
                            <span>{m.modelId}</span>
                            <span className="text-xs text-muted-foreground">{providerName(m.providerType)}</span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {savingDefault === uc.id && <div className="flex items-center gap-1.5 text-xs text-muted-foreground"><Spin />Saving...</div>}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    );
  };

  // ═══════════════════════════════════════════════════════════════════════════════
  // Tab 4: Usage
  // ═══════════════════════════════════════════════════════════════════════════════

  const renderUsage = () => {
    const u = usage || {
      totalRequests: 0, totalTokens: 0, totalCost: 0, errorRate: 0, avgLatency: 0,
      streamingRequests: 0, imageRequests: 0, videoRequests: 0,
      costByModel: [], costByProvider: [], dailyRequests: [],
    };

    const statsCards = [
      { label: 'Total Requests', value: fmt(u.totalRequests), change: pctChange(u.totalRequests, u.prevTotalRequests) },
      { label: 'Total Tokens', value: fmt(u.totalTokens), change: pctChange(u.totalTokens, u.prevTotalTokens) },
      { label: 'Total Cost', value: fmtCost(u.totalCost), change: pctChange(u.totalCost, u.prevTotalCost) },
      { label: 'Error Rate', value: `${u.errorRate.toFixed(1)}%`, change: u.prevErrorRate != null ? { value: Math.abs(u.errorRate - u.prevErrorRate).toFixed(1) as unknown as number, up: u.errorRate > u.prevErrorRate } : null },
      { label: 'Avg Latency', value: fmtDuration(u.avgLatency), change: pctChange(u.avgLatency, u.prevAvgLatency) },
      { label: 'Streaming Requests', value: fmt(u.streamingRequests) },
      { label: 'Image Requests', value: fmt(u.imageRequests) },
      { label: 'Video Requests', value: fmt(u.videoRequests) },
    ];

    return (
      <div className="space-y-6">
        {/* Period selector */}
        <div className="flex items-center gap-2">
          {PERIODS.map(p => (
            <Button key={p.value} variant={usagePeriod === p.value ? 'default' : 'outline'} size="sm" className="text-xs" onClick={() => setUsagePeriod(p.value)}>{p.label}</Button>
          ))}
        </div>

        {/* Stats */}
        {usageLoading ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-24" />)}</div>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {statsCards.map(s => (
                <Card key={s.label} className="py-4">
                  <CardContent className="space-y-1">
                    <p className="text-xs text-muted-foreground">{s.label}</p>
                    <p className="text-xl font-bold">{s.value}</p>
                    {s.change && (
                      <p className={`text-xs flex items-center gap-0.5 ${s.label === 'Error Rate' ? (s.change.up ? 'text-red-500' : 'text-emerald-500') : (s.change.up ? 'text-emerald-500' : 'text-red-500')}`}>
                        {s.change.up ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                        {s.change.value}% vs prev
                      </p>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* Cost breakdown */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card className="py-4">
                <CardHeader className="pb-2"><CardTitle className="text-sm">Cost by Model</CardTitle></CardHeader>
                <CardContent>
                  {u.costByModel.length === 0 ? (
                    <p className="text-xs text-muted-foreground text-center py-4">No cost data yet</p>
                  ) : (
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {u.costByModel.slice(0, 10).map((item, i) => {
                        const maxCost = Math.max(...u.costByModel.map(c => c.cost), 0.01);
                        return (
                          <div key={i} className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="truncate mr-2">{item.model}</span>
                              <span className="shrink-0 font-medium">{fmtCost(item.cost)}</span>
                            </div>
                            <div className="h-2 rounded-full bg-muted overflow-hidden"><div className="h-full rounded-full bg-bh" style={{ width: `${Math.max(2, (item.cost / maxCost) * 100)}%` }} /></div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
              <Card className="py-4">
                <CardHeader className="pb-2"><CardTitle className="text-sm">Cost by Provider</CardTitle></CardHeader>
                <CardContent>
                  {u.costByProvider.length === 0 ? (
                    <p className="text-xs text-muted-foreground text-center py-4">No cost data yet</p>
                  ) : (
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {u.costByProvider.slice(0, 10).map((item, i) => {
                        const maxCost = Math.max(...u.costByProvider.map(c => c.cost), 0.01);
                        return (
                          <div key={i} className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="truncate mr-2 flex items-center gap-1.5"><div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: providerColor(item.provider) }} />{providerName(item.provider)}</span>
                              <span className="shrink-0 font-medium">{fmtCost(item.cost)}</span>
                            </div>
                            <div className="h-2 rounded-full bg-muted overflow-hidden"><div className="h-full rounded-full bg-bh" style={{ width: `${Math.max(2, (item.cost / maxCost) * 100)}%` }} /></div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Daily requests */}
            <Card className="py-4">
              <CardHeader className="pb-2"><CardTitle className="text-sm">Daily Requests</CardTitle></CardHeader>
              <CardContent>
                {u.dailyRequests.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-4">No usage data yet — requests will appear here once you start using AI models</p>
                ) : (
                  <div className="space-y-2 max-h-72 overflow-y-auto">
                    {u.dailyRequests.map((d, i) => {
                      const maxCount = Math.max(...u.dailyRequests.map(dd => dd.count), 1);
                      return (
                        <div key={i} className="flex items-center gap-3 text-xs">
                          <span className="w-20 shrink-0 text-muted-foreground">{d.date}</span>
                          <div className="flex-1 h-4 rounded bg-muted overflow-hidden"><div className="h-full rounded bg-bh/70 transition-all" style={{ width: `${Math.max(1, (d.count / maxCount) * 100)}%` }} /></div>
                          <span className="w-12 text-right font-medium">{fmt(d.count)}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>
    );
  };

  // ═══════════════════════════════════════════════════════════════════════════════
  // Tab 5: Routing
  // ═══════════════════════════════════════════════════════════════════════════════

  const renderRouting = () => {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold">Routing Rules</h3>
            <p className="text-xs text-muted-foreground">Define fallback routing for use cases</p>
          </div>
          <Button size="sm" onClick={() => { setEditingRule(null); setRuleFormUseCase(''); setRuleFormPrimary(''); setRuleFormFallback(''); setRuleFormPriority(1); setShowAddRule(true); }} disabled={!isAdmin}><Plus className="w-4 h-4 mr-1.5" />Add Rule</Button>
        </div>

        {routingLoading ? (
          <Skeleton className="h-48" />
        ) : routingRules.length === 0 ? (
          <Card className="py-8"><CardContent className="text-center text-muted-foreground text-sm"><Route className="w-8 h-8 mx-auto mb-2 opacity-40" /><p>No routing rules configured</p></CardContent></Card>
        ) : (
          <Card className="py-0 overflow-hidden">
            <Table>
              <TableHeader><TableRow>
                <TableHead>Use Case</TableHead>
                <TableHead>Primary Model</TableHead>
                <TableHead>Fallback Model</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {routingRules.map(r => (
                  <TableRow key={r.id}>
                    <TableCell><Badge variant="outline" className="text-xs capitalize">{r.useCase}</Badge></TableCell>
                    <TableCell className="font-mono text-xs">{r.primaryModel}</TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">{r.fallbackModel || '—'}</TableCell>
                    <TableCell className="text-xs">{r.priority}</TableCell>
                    <TableCell>
                      <Switch checked={r.active} onCheckedChange={() => handleToggleRule(r)} disabled={!isAdmin} />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => {
                          setEditingRule(r); setRuleFormUseCase(r.useCase); setRuleFormPrimary(r.primaryModel);
                          setRuleFormFallback(r.fallbackModel); setRuleFormPriority(r.priority); setShowAddRule(true);
                        }}><Pencil className="w-3.5 h-3.5" /></Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild><Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-destructive"><Trash2 className="w-3.5 h-3.5" /></Button></AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader><AlertDialogTitle>Delete rule?</AlertDialogTitle><AlertDialogDescription>This routing rule will be permanently removed.</AlertDialogDescription></AlertDialogHeader>
                            <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={() => handleDeleteRule(r.id)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction></AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )}

        {/* Add/Edit Rule Dialog */}
        <Dialog open={showAddRule} onOpenChange={setShowAddRule}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader><DialogTitle>{editingRule ? 'Edit Rule' : 'Add Rule'}</DialogTitle><DialogDescription>Configure routing behavior</DialogDescription></DialogHeader>
            <div className="space-y-4">
              <div>
                <Label className="text-xs">Use Case</Label>
                <Select value={ruleFormUseCase} onValueChange={setRuleFormUseCase}>
                  <SelectTrigger className="w-full mt-1"><SelectValue placeholder="Select use case" /></SelectTrigger>
                  <SelectContent>{USE_CASES.map(uc => <SelectItem key={uc.id} value={uc.id}>{uc.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Primary Model</Label>
                <Select value={ruleFormPrimary} onValueChange={setRuleFormPrimary}>
                  <SelectTrigger className="w-full mt-1"><SelectValue placeholder="Select model" /></SelectTrigger>
                  <SelectContent className="max-h-64">{models.filter(m => m.enabled).map(m => <SelectItem key={m.modelId} value={m.modelId}>{m.modelId}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Fallback Model</Label>
                <Select value={ruleFormFallback} onValueChange={setRuleFormFallback}>
                  <SelectTrigger className="w-full mt-1"><SelectValue placeholder="Optional fallback" /></SelectTrigger>
                  <SelectContent className="max-h-64">{models.filter(m => m.enabled).map(m => <SelectItem key={m.modelId} value={m.modelId}>{m.modelId}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Priority</Label>
                <Input type="number" value={ruleFormPriority} onChange={e => setRuleFormPriority(Number(e.target.value))} className="mt-1" />
              </div>
              <Button className="w-full" onClick={handleSaveRule} disabled={!ruleFormUseCase || !ruleFormPrimary || savingRule}>
                {savingRule ? <><Spin className="mr-2" />Saving...</> : (editingRule ? 'Update Rule' : 'Create Rule')}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    );
  };

  // ═══════════════════════════════════════════════════════════════════════════════
  // Tab 6: Credentials
  // ═══════════════════════════════════════════════════════════════════════════════

  const renderCredentials = () => {
    return (
      <div className="space-y-6">
        {/* Security banner */}
        <div className="flex items-start gap-3 p-4 rounded-lg bg-emerald-500/5 border border-emerald-500/20">
          <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <p className="font-medium text-emerald-600">API keys are encrypted at rest using AES-256-GCM</p>
            <p className="text-muted-foreground">Keys are never stored in plaintext. All connections use TLS 1.3.</p>
          </div>
        </div>

        {providersLoading ? (
          <div className="space-y-4">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-32" />)}</div>
        ) : providers.length === 0 ? (
          <Card className="py-8"><CardContent className="text-center text-muted-foreground text-sm"><KeyRound className="w-8 h-8 mx-auto mb-2 opacity-40" /><p>No credentials stored yet</p></CardContent></Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {providers.map(p => {
              const def = PROVIDERS[p.providerType];
              const isRevealed = revealedKey === p.id;
              return (
                <Card key={p.id} className="py-4">
                  <CardContent className="space-y-3">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: def?.color || '#64748b' }} />
                      <p className="font-medium text-sm">{p.name}</p>
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground shrink-0">API Key:</span>
                        <code className="flex-1 text-xs bg-muted px-2 py-1 rounded font-mono truncate">{isRevealed ? p.apiKey : maskKey(p.apiKey)}</code>
                        <Button variant="ghost" size="sm" className="h-6 w-6 p-0 shrink-0" onClick={() => handleCopyKey(p.apiKey)}><Copy className="w-3 h-3" /></Button>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                        <span>Created: {fmtDate(p.createdAt)}</span>
                        <span>Last used: {fmtDate(p.lastTestedAt)}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 pt-1">
                      <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => handleRevealKey(p.id)}>
                        {isRevealed ? <><EyeOff className="w-3 h-3 mr-1" />Hide</> : <><Eye className="w-3 h-3 mr-1" />Reveal</>}
                        {isRevealed && <span className="text-[10px] text-amber-500">5s</span>}
                      </Button>
                      <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => handleRotateKey(p)}><RotateCw className="w-3 h-3 mr-1" />Rotate</Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  // ═══════════════════════════════════════════════════════════════════════════════
  // Tab 7: Limits
  // ═══════════════════════════════════════════════════════════════════════════════

  const renderLimits = () => {
    const fields: Array<{ key: keyof LimitsConfig; label: string; desc: string; prefix?: string; suffix?: string }> = [
      { key: 'monthlyBudget', label: 'Monthly Budget', desc: 'Max spend per month ($)', prefix: '$' },
      { key: 'dailyBudget', label: 'Daily Budget', desc: 'Max spend per day ($)', prefix: '$' },
      { key: 'monthlyTokens', label: 'Monthly Tokens', desc: 'Max tokens per month' },
      { key: 'dailyTokens', label: 'Daily Tokens', desc: 'Max tokens per day' },
      { key: 'monthlyRequests', label: 'Monthly Requests', desc: 'Max requests per month' },
      { key: 'dailyRequests', label: 'Daily Requests', desc: 'Max requests per day' },
      { key: 'concurrentRequests', label: 'Concurrent Requests', desc: 'Max parallel requests' },
      { key: 'perUserDailyRequests', label: 'Per-User Daily Requests', desc: 'Max daily requests per user' },
      { key: 'perProjectDailyRequests', label: 'Per-Project Daily Requests', desc: 'Max daily requests per project' },
      { key: 'perAgentDailyRequests', label: 'Per-Agent Daily Requests', desc: 'Max daily requests per agent' },
    ];

    return (
      <div className="space-y-6">
        {/* Current usage cards */}
        {usage && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <Card className="py-4"><CardContent><p className="text-xs text-muted-foreground">Spend this month</p><p className="text-lg font-bold">{fmtCost(usage.totalCost)}</p></CardContent></Card>
            <Card className="py-4"><CardContent><p className="text-xs text-muted-foreground">Requests today</p><p className="text-lg font-bold">{fmt(usage.totalRequests)}</p></CardContent></Card>
            <Card className="py-4"><CardContent><p className="text-xs text-muted-foreground">Tokens used</p><p className="text-lg font-bold">{fmt(usage.totalTokens)}</p></CardContent></Card>
            <Card className="py-4"><CardContent><p className="text-xs text-muted-foreground">Error rate</p><p className="text-lg font-bold">{usage.errorRate.toFixed(1)}%</p></CardContent></Card>
          </div>
        )}

        <Card className="py-4">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Rate & Budget Limits</CardTitle>
            <CardDescription>Set limits to control API usage. Set to 0 for unlimited.</CardDescription>
          </CardHeader>
          <CardContent>
            {limitsLoading ? (
              <div className="space-y-4">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12" />)}</div>
            ) : (
              <div className="space-y-4">
                {fields.map(f => (
                  <div key={f.key} className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
                    <div className="flex-1 min-w-0">
                      <Label className="text-xs font-medium">{f.label}</Label>
                      <p className="text-[11px] text-muted-foreground">{f.desc}</p>
                    </div>
                    <div className="relative w-full sm:w-40">
                      {f.prefix && <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">{f.prefix}</span>}
                      <Input
                        type="number"
                        value={limits[f.key] || 0}
                        onChange={e => setLimits({ ...limits, [f.key]: Number(e.target.value) })}
                        className={f.prefix ? 'pl-7' : ''}
                        min={0}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Button onClick={handleSaveLimits} disabled={savingLimits || !isAdmin}>
          {savingLimits ? <><Spin className="mr-2" />Saving...</> : 'Save Limits'}
        </Button>
      </div>
    );
  };

  // ═══════════════════════════════════════════════════════════════════════════════
  // Tab 8: Logs
  // ═══════════════════════════════════════════════════════════════════════════════

  const renderLogs = () => {
    const uniqueLogProviders = [...new Set(logs.map(l => l.providerType))].sort();

    return (
      <div className="space-y-6">
        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input placeholder="Search models..." value={logModelSearch} onChange={e => setLogModelSearch(e.target.value)} className="pl-9" />
          </div>
          <Select value={logProviderFilter} onValueChange={v => { setLogProviderFilter(v); setLogsPage(1); }}>
            <SelectTrigger className="w-[160px]"><SelectValue placeholder="Provider" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Providers</SelectItem>
              {uniqueLogProviders.map(p => <SelectItem key={p} value={p}>{providerName(p)}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={logTypeFilter} onValueChange={v => { setLogTypeFilter(v); setLogsPage(1); }}>
            <SelectTrigger className="w-[130px]"><SelectValue placeholder="Type" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              {REQUEST_TYPES.map(t => <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>)}
            </SelectContent>
          </Select>
          <div className="flex items-center gap-2">
            {(['all', 'success', 'fail'] as const).map(s => (
              <Button key={s} variant={logStatusFilter === s ? 'default' : 'outline'} size="sm" className="text-xs capitalize h-8" onClick={() => { setLogStatusFilter(s); setLogsPage(1); }}>{s}</Button>
            ))}
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExportCsv}><Download className="w-4 h-4 mr-1.5" />Export CSV</Button>
          <AlertDialog>
            <AlertDialogTrigger asChild><Button variant="outline" size="sm" className="text-destructive hover:bg-destructive/10"><Trash2 className="w-4 h-4 mr-1.5" />Clear Old Logs</Button></AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader><AlertDialogTitle>Clear old logs?</AlertDialogTitle><AlertDialogDescription>This will permanently delete logs older than 30 days.</AlertDialogDescription></AlertDialogHeader>
              <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={handleClearLogs} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Clear</AlertDialogAction></AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>

        {/* Table */}
        {logsLoading ? (
          <Skeleton className="h-48" />
        ) : logs.length === 0 ? (
          <Card className="py-8"><CardContent className="text-center text-muted-foreground text-sm"><ScrollText className="w-8 h-8 mx-auto mb-2 opacity-40" /><p>No log entries found</p></CardContent></Card>
        ) : (
          <Card className="py-0 overflow-hidden">
            <Table>
              <TableHeader><TableRow>
                <TableHead className="hidden sm:table-cell">Time</TableHead>
                <TableHead>Provider</TableHead>
                <TableHead>Model</TableHead>
                <TableHead className="hidden md:table-cell">Type</TableHead>
                <TableHead className="hidden lg:table-cell">Tokens</TableHead>
                <TableHead className="hidden lg:table-cell">Cost</TableHead>
                <TableHead className="hidden md:table-cell">Duration</TableHead>
                <TableHead>Status</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {logs.map(l => (
                  <TableRow key={l.id}>
                    <TableCell className="hidden sm:table-cell text-xs text-muted-foreground whitespace-nowrap">{fmtDate(l.timestamp)}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full" style={{ backgroundColor: providerColor(l.providerType) }} /><span className="text-xs">{providerName(l.providerType)}</span></div>
                    </TableCell>
                    <TableCell className="font-mono text-xs">{l.model}</TableCell>
                    <TableCell className="hidden md:table-cell"><Badge variant="outline" className="text-[10px] px-1.5 capitalize">{l.type}</Badge></TableCell>
                    <TableCell className="hidden lg:table-cell text-xs">{fmt(l.tokens)}</TableCell>
                    <TableCell className="hidden lg:table-cell text-xs">{fmtCost(l.cost)}</TableCell>
                    <TableCell className="hidden md:table-cell text-xs">{fmtDuration(l.duration)}</TableCell>
                    <TableCell>{l.success ? <Badge className="bg-emerald-500/15 text-emerald-600 border-emerald-500/20 text-[10px] px-1.5">OK</Badge> : <Badge className="bg-red-500/15 text-red-600 border-red-500/20 text-[10px] px-1.5">Fail</Badge>}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )}

        {/* Pagination */}
        {logsTotalPages > 1 && (
          <div className="flex items-center justify-center gap-2">
            <Button variant="outline" size="sm" className="h-8 w-8 p-0" disabled={logsPage <= 1} onClick={() => fetchLogs(logsPage - 1)}><ChevronLeft className="w-4 h-4" /></Button>
            <span className="text-xs text-muted-foreground">Page {logsPage} of {logsTotalPages}</span>
            <Button variant="outline" size="sm" className="h-8 w-8 p-0" disabled={logsPage >= logsTotalPages} onClick={() => fetchLogs(logsPage + 1)}><ChevronRight className="w-4 h-4" /></Button>
          </div>
        )}
      </div>
    );
  };

  // ═══════════════════════════════════════════════════════════════════════════════
  // Tab 9: Health
  // ═══════════════════════════════════════════════════════════════════════════════

  const renderHealth = () => {
    const total = healthData.length;
    const healthy = healthData.filter(h => h.status === 'healthy').length;
    const degraded = healthData.filter(h => h.status === 'degraded').length;
    const down = healthData.filter(h => h.status === 'down').length;

    return (
      <div className="space-y-6">
        {/* Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { label: 'Total', value: total, color: 'text-foreground', bg: 'bg-muted' },
            { label: 'Healthy', value: healthy, color: 'text-emerald-500', bg: 'bg-emerald-500/10' },
            { label: 'Degraded', value: degraded, color: 'text-amber-500', bg: 'bg-amber-500/10' },
            { label: 'Down', value: down, color: 'text-red-500', bg: 'bg-red-500/10' },
          ].map(s => (
            <Card key={s.label} className="py-4"><CardContent className="flex items-center gap-3"><div className={`p-2 rounded-lg ${s.bg} ${s.color}`}><HeartPulse className="w-5 h-5" /></div><div><p className="text-2xl font-bold">{s.value}</p><p className="text-xs text-muted-foreground">{s.label}</p></div></CardContent></Card>
          ))}
        </div>

        {/* Actions */}
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground">Auto-refreshing every 60 seconds</p>
          <Button size="sm" onClick={handleCheckAllHealth} disabled={checkingAllHealth}>
            {checkingAllHealth ? <><Spin className="mr-2" />Checking...</> : <><Activity className="w-4 h-4 mr-1.5" />Check All</>}
          </Button>
        </div>

        {/* Health table */}
        {healthLoading ? (
          <Skeleton className="h-48" />
        ) : healthData.length === 0 ? (
          <Card className="py-8"><CardContent className="text-center text-muted-foreground text-sm"><HeartPulse className="w-8 h-8 mx-auto mb-2 opacity-40" /><p>No providers to check. Add providers first.</p></CardContent></Card>
        ) : (
          <Card className="py-0 overflow-hidden">
            <Table>
              <TableHeader><TableRow>
                <TableHead>Provider</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden sm:table-cell">Last Success</TableHead>
                <TableHead className="hidden md:table-cell">Last Failure</TableHead>
                <TableHead className="hidden md:table-cell">Failures</TableHead>
                <TableHead className="hidden lg:table-cell">Avg Latency</TableHead>
                <TableHead className="hidden lg:table-cell">Last Checked</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {healthData.map(h => (
                  <TableRow key={h.providerId}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full" style={{ backgroundColor: providerColor(h.providerType) }} />
                        <span className="font-medium text-sm">{h.providerName || providerName(h.providerType)}</span>
                      </div>
                    </TableCell>
                    <TableCell>{statusBadge(h.status)}</TableCell>
                    <TableCell className="hidden sm:table-cell text-xs text-muted-foreground">{fmtDate(h.lastSuccess)}</TableCell>
                    <TableCell className="hidden md:table-cell text-xs text-muted-foreground">{fmtDate(h.lastFailure)}</TableCell>
                    <TableCell className="hidden md:table-cell text-xs">{h.consecutiveFailures > 0 ? <span className="text-red-500 font-medium">{h.consecutiveFailures}</span> : <span className="text-muted-foreground">0</span>}</TableCell>
                    <TableCell className="hidden lg:table-cell text-xs">{h.avgLatency > 0 ? `${h.avgLatency}ms` : '—'}</TableCell>
                    <TableCell className="hidden lg:table-cell text-xs text-muted-foreground">{fmtDate(h.lastChecked)}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="outline" size="sm" className="h-7 text-xs" disabled={checkingProviderHealth === h.providerId} onClick={() => handleCheckProviderHealth(h.providerId)}>
                        {checkingProviderHealth === h.providerId ? <Spin /> : <Activity className="w-3 h-3 mr-1" />}Check
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )}
      </div>
    );
  };

  // ═══════════════════════════════════════════════════════════════════════════════
  // Main render
  // ═══════════════════════════════════════════════════════════════════════════════

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      {/* Sub-tabs navigation */}
      <div className="shrink-0 border-b border-border bg-background/80 backdrop-blur-sm">
        <div className="px-6">
          <nav className="flex items-center gap-1 -mb-px overflow-x-auto" role="tablist">
            {TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-all whitespace-nowrap cursor-pointer shrink-0 ${
                    isActive
                      ? 'border-bh text-bh'
                      : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Tab content */}
      <ScrollArea className="flex-1 min-h-0">
        <div className="p-6 max-w-5xl mx-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.15 }}
            >
              {activeTab === 'providers' && renderProviders()}
              {activeTab === 'models' && renderModels()}
              {activeTab === 'defaults' && renderDefaults()}
              {activeTab === 'usage' && renderUsage()}
              {activeTab === 'routing' && <CapabilityRoutingTab authHeaders={authHeaders} />}
              {activeTab === 'credentials' && renderCredentials()}
              {activeTab === 'limits' && renderLimits()}
              {activeTab === 'logs' && renderLogs()}
              {activeTab === 'health' && renderHealth()}
            </motion.div>
          </AnimatePresence>
        </div>
      </ScrollArea>
    </div>
  );
}

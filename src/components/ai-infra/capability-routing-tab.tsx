'use client';

import { useEffect, useState, useCallback } from 'react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';

import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { ScrollArea } from '@/components/ui/scroll-area';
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
  DialogDescription,
  DialogFooter,
  DialogClose,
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
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';

import {
  Leaf,
  Scale,
  Crown,
  Gem,
  Settings,
  MessageSquare,
  Brain,
  Code,
  PenLine,
  Search,
  Eye,
  Image,
  Video,
  AudioLines,
  Database,
  Bot,
  GitBranch,
  ChevronDown,
  Loader2,
  Check,
  Zap,
} from 'lucide-react';

// ═══════════════════════════════════════════════════════════════════════════════
// Types
// ═══════════════════════════════════════════════════════════════════════════════

interface CapabilityRoutingTabProps {
  authHeaders: () => Record<string, string>;
}

interface CapabilityDef {
  id: string;
  label: string;
  useCase: string;
}

interface CapabilityCategoryDef {
  id: string;
  label: string;
  capabilities: readonly CapabilityDef[];
}

interface CostProfileDef {
  id: string;
  label: string;
  description: string;
  icon: string;
}

interface DefaultModelRecord {
  id: string;
  useCase: string;
  providerId: string;
  modelId: string;
  createdAt?: string;
  updatedAt?: string;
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
  isFavorite: boolean;
  isEnabled: boolean;
  isDefault: boolean;
  status: string;
  providerStatus: string;
  health: string;
  providerVerified: boolean;
  provider: {
    id: string;
    name: string;
    providerType: string;
    status: string;
    isActive: boolean;
  } | null;
}

interface RoutingData {
  capabilityCategories: CapabilityCategoryDef[];
  costProfiles: CostProfileDef[];
  useCases: Array<{ id: string; label: string; icon: string }>;
  defaults: DefaultModelRecord[];
  rules: Array<Record<string, unknown>>;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Constants
// ═══════════════════════════════════════════════════════════════════════════════

const NOVA_COLOR = 'oklch(0.696 0.17 162.48)';

const PROFILE_ICONS: Record<string, React.ElementType> = {
  Leaf,
  Scale,
  Crown,
  Gem,
  Settings,
};

const CATEGORY_ICONS: Record<string, React.ElementType> = {
  'text-chat': MessageSquare,
  'image-ai': Image,
  'video-ai': Video,
  'audio-ai': AudioLines,
  embeddings: Database,
  'ai-employees': Bot,
};

/** Map from useCase ID to the capability field name for filtering models */
const USE_CASE_CAPABILITY_MAP: Record<string, keyof ModelRecord['capabilities']> = {
  chat: 'streaming',
  reasoning: 'reasoning',
  coding: 'functionCalling',
  writing: 'streaming',
  research: 'reasoning',
  vision: 'vision',
  image: 'image',
  video: 'video',
  audio: 'audio',
  embeddings: 'embedding',
  employees: 'streaming',
  workflows: 'streaming',
};

const PROVIDER_TYPE_COLORS: Record<string, string> = {
  openai: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20',
  anthropic: 'bg-orange-500/10 text-orange-600 border-orange-500/20',
  'google-gemini': 'bg-blue-500/10 text-blue-600 border-blue-500/20',
  xai: 'bg-neutral-500/10 text-neutral-600 border-neutral-500/20',
  openrouter: 'bg-violet-500/10 text-violet-600 border-violet-500/20',
  groq: 'bg-orange-500/10 text-orange-500 border-orange-500/20',
  deepseek: 'bg-cyan-500/10 text-cyan-600 border-cyan-500/20',
  mistral: 'bg-sky-500/10 text-sky-600 border-sky-500/20',
  together: 'bg-pink-500/10 text-pink-600 border-pink-500/20',
  fireworks: 'bg-amber-500/10 text-amber-600 border-amber-500/20',
  cohere: 'bg-indigo-500/10 text-indigo-600 border-indigo-500/20',
  perplexity: 'bg-teal-500/10 text-teal-600 border-teal-500/20',
  ollama: 'bg-gray-500/10 text-gray-600 border-gray-500/20',
  lmstudio: 'bg-purple-500/10 text-purple-600 border-purple-500/20',
  bedrock: 'bg-yellow-500/10 text-yellow-700 border-yellow-500/20',
  azure: 'bg-sky-500/10 text-sky-600 border-sky-500/20',
  vertex: 'bg-red-500/10 text-red-600 border-red-500/20',
};

const DEFAULT_PROVIDER_COLOR = 'bg-muted text-muted-foreground border-muted';

// ═══════════════════════════════════════════════════════════════════════════════
// Helpers
// ═══════════════════════════════════════════════════════════════════════════════

function formatCost(inputCost: number, outputCost: number): string {
  const total = inputCost + outputCost;
  if (total === 0) return 'Free';
  if (total < 0.01) return `$${total.toFixed(4)}`;
  if (total < 1) return `$${total.toFixed(2)}`;
  return `$${total.toFixed(1)}`;
}

function getProviderBadgeColor(providerType: string): string {
  return PROVIDER_TYPE_COLORS[providerType] || DEFAULT_PROVIDER_COLOR;
}

function getProviderDisplayName(providerType: string): string {
  const names: Record<string, string> = {
    openai: 'OpenAI',
    anthropic: 'Anthropic',
    'google-gemini': 'Google',
    xai: 'xAI',
    openrouter: 'OpenRouter',
    groq: 'Groq',
    deepseek: 'DeepSeek',
    mistral: 'Mistral',
    together: 'Together',
    fireworks: 'Fireworks',
    cohere: 'Cohere',
    perplexity: 'Perplexity',
    ollama: 'Ollama',
    lmstudio: 'LM Studio',
    bedrock: 'Bedrock',
    azure: 'Azure',
    vertex: 'Vertex',
  };
  return names[providerType] || providerType;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Component
// ═══════════════════════════════════════════════════════════════════════════════

export function CapabilityRoutingTab({ authHeaders }: CapabilityRoutingTabProps) {
  // ─── State ─────────────────────────────────────────────────────────────────
  const [routingData, setRoutingData] = useState<RoutingData | null>(null);
  const [models, setModels] = useState<ModelRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeProfile, setActiveProfile] = useState<string>('custom');

  // Collapsible open state per category
  const [openCategories, setOpenCategories] = useState<Set<string>>(
    new Set(['text-chat']),
  );

  // Model change dialog
  const [changeDialogOpen, setChangeDialogOpen] = useState(false);
  const [changeTarget, setChangeTarget] = useState<CapabilityDef | null>(null);
  const [selectedModelId, setSelectedModelId] = useState<string>('');
  const [savingModel, setSavingModel] = useState(false);

  // Profile apply dialog
  const [profileDialogOpen, setProfileDialogOpen] = useState(false);
  const [applyTarget, setApplyTarget] = useState<CostProfileDef | null>(null);
  const [applyingProfile, setApplyingProfile] = useState(false);

  // ─── Fetch routing data ─────────────────────────────────────────────────────
  const fetchRouting = useCallback(async () => {
    try {
      const res = await fetch('/api/ai-infra/routing', {
        headers: authHeaders(),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to fetch routing config');
      }
      const data: RoutingData = await res.json();
      setRoutingData(data);
    } catch (err) {
      console.error('Failed to fetch routing:', err);
      toast.error('Failed to load routing configuration');
    }
  }, [authHeaders]);

  // ─── Fetch models ───────────────────────────────────────────────────────────
  const fetchModels = useCallback(async () => {
    try {
      const params = new URLSearchParams({ isEnabled: 'true', limit: '200' });
      const res = await fetch(`/api/ai-infra/models?${params}`, {
        headers: authHeaders(),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to fetch models');
      }
      const data = await res.json();
      setModels(data.models || []);
    } catch (err) {
      console.error('Failed to fetch models:', err);
    }
  }, [authHeaders]);

  // ─── Initial load ───────────────────────────────────────────────────────────
  useEffect(() => {
    Promise.all([fetchRouting(), fetchModels()]).finally(() => setLoading(false));
  }, [fetchRouting, fetchModels]);

  // ─── Derived data ───────────────────────────────────────────────────────────
  const categories = routingData?.capabilityCategories || [];
  const costProfiles = routingData?.costProfiles || [];
  const defaults = routingData?.defaults || [];

  /** Get default model for a useCase */
  const getDefaultForUseCase = (useCase: string): DefaultModelRecord | undefined => {
    return defaults.find((d) => d.useCase === useCase);
  };

  /** Find a model record by modelId */
  const findModel = (modelId: string): ModelRecord | undefined => {
    return models.find((m) => m.modelId === modelId);
  };

  /** Get models filtered by capability for a given useCase */
  const getModelsForUseCase = (useCase: string): ModelRecord[] => {
    const capField = USE_CASE_CAPABILITY_MAP[useCase];
    if (!capField) return models;
    const withCap = models.filter((m) => m.capabilities[capField]);
    return withCap.length > 0 ? withCap : models;
  };

  // ─── Handlers ───────────────────────────────────────────────────────────────
  const toggleCategory = (categoryId: string) => {
    setOpenCategories((prev) => {
      const next = new Set(prev);
      if (next.has(categoryId)) {
        next.delete(categoryId);
      } else {
        next.add(categoryId);
      }
      return next;
    });
  };

  const openChangeModel = (cap: CapabilityDef) => {
    setChangeTarget(cap);
    const current = getDefaultForUseCase(cap.useCase);
    setSelectedModelId(current?.modelId || '');
    setChangeDialogOpen(true);
  };

  const handleSaveModel = async () => {
    if (!changeTarget || !selectedModelId) return;
    setSavingModel(true);
    try {
      const model = findModel(selectedModelId);
      const res = await fetch('/api/ai-infra/routing', {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify({
          useCase: changeTarget.useCase,
          modelId: selectedModelId,
          providerId: model?.providerId,
          capabilityId: changeTarget.id,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to update model');
      }
      toast.success(`Updated ${changeTarget.label} → ${model?.modelName || selectedModelId}`);
      setChangeDialogOpen(false);
      setActiveProfile('custom');
      await fetchRouting();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to update';
      toast.error(msg);
    } finally {
      setSavingModel(false);
    }
  };

  const openApplyProfile = (profile: CostProfileDef) => {
    if (profile.id === 'custom') return;
    setApplyTarget(profile);
    setProfileDialogOpen(true);
  };

  const handleApplyProfile = async () => {
    if (!applyTarget) return;
    setApplyingProfile(true);
    try {
      const res = await fetch('/api/ai-infra/routing', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ profileId: applyTarget.id }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to apply profile');
      }
      const data = await res.json();
      toast.success(`Applied ${applyTarget.label} profile — ${data.configured || 0} capabilities updated`);
      setProfileDialogOpen(false);
      setActiveProfile(applyTarget.id);
      await fetchRouting();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to apply profile';
      toast.error(msg);
    } finally {
      setApplyingProfile(false);
    }
  };

  // ─── Render: Loading skeleton ───────────────────────────────────────────────
  if (loading) {
    return (
      <div className="space-y-6">
        {/* Profile cards skeleton */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
        </div>
        {/* Category skeletons */}
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-48 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  // ─── Render: Cost Profile Cards ─────────────────────────────────────────────
  const renderProfileCards = () => (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3"
    >
      {costProfiles.map((profile) => {
        const isActive = activeProfile === profile.id;
        const Icon = PROFILE_ICONS[profile.icon] || Settings;
        const isCustom = profile.id === 'custom';

        return (
          <motion.div
            key={profile.id}
            whileHover={{ y: -2 }}
            transition={{ duration: 0.15 }}
          >
            <Card
              className={cn(
                'relative overflow-hidden transition-all duration-200 cursor-pointer',
                isActive
                  ? 'border-2 shadow-sm'
                  : 'border border-muted hover:border-muted-foreground/30',
              )}
              style={
                isActive
                  ? {
                      borderColor: NOVA_COLOR,
                      boxShadow: `0 0 12px ${NOVA_COLOR}15`,
                    }
                  : undefined
              }
              onClick={() => !isCustom && openApplyProfile(profile)}
            >
              <CardContent className="p-4">
                <div className="flex items-start justify-between mb-2">
                  <div
                    className={cn(
                      'w-9 h-9 rounded-lg flex items-center justify-center',
                      isActive
                        ? 'bg-[oklch(0.696_0.17_162.48/0.1)]'
                        : 'bg-muted',
                    )}
                  >
                    <Icon
                      className={cn(
                        'w-4.5 h-4.5',
                        isActive ? 'text-[oklch(0.696_0.17_162.48)]' : 'text-muted-foreground',
                      )}
                    />
                  </div>
                  {isActive && (
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                    >
                      <Check
                        className="w-4 h-4"
                        style={{ color: NOVA_COLOR }}
                      />
                    </motion.div>
                  )}
                </div>
                <h4 className="text-sm font-semibold mb-0.5">{profile.label}</h4>
                <p className="text-[11px] text-muted-foreground leading-tight mb-3">
                  {profile.description}
                </p>
                {!isCustom && (
                  <Button
                    size="sm"
                    variant={isActive ? 'default' : 'outline'}
                    className={cn(
                      'w-full h-7 text-xs',
                      isActive && 'bg-[oklch(0.696_0.17_162.48)] hover:bg-[oklch(0.696_0.17_162.48/0.9)] text-white border-0',
                    )}
                    onClick={(e) => {
                      e.stopPropagation();
                      openApplyProfile(profile);
                    }}
                  >
                    {isActive ? 'Active' : 'Apply'}
                  </Button>
                )}
                {isCustom && (
                  <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <Zap className="w-3 h-3" />
                    <span>Current config</span>
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>
        );
      })}
    </motion.div>
  );

  // ─── Render: Capability Row ─────────────────────────────────────────────────
  const renderCapabilityRow = (cap: CapabilityDef) => {
    const defaultModel = getDefaultForUseCase(cap.useCase);
    const modelInfo = defaultModel ? findModel(defaultModel.modelId) : undefined;
    const displayName = modelInfo?.modelName || defaultModel?.modelId || 'Not configured';
    const providerType = modelInfo?.providerType || '';
    const cost = modelInfo
      ? formatCost(modelInfo.inputCost, modelInfo.outputCost)
      : null;

    return (
      <motion.div
        key={cap.id}
        initial={{ opacity: 0, x: -8 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.2 }}
        className="flex items-center justify-between gap-3 py-2.5 px-3 rounded-lg hover:bg-muted/50 transition-colors group"
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <span className="text-sm font-medium truncate">{cap.label}</span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {modelInfo && providerType && (
            <Badge
              variant="outline"
              className={cn(
                'text-[10px] px-1.5 py-0 h-5 font-medium border',
                getProviderBadgeColor(providerType),
              )}
            >
              {getProviderDisplayName(providerType)}
            </Badge>
          )}
          <span className="text-xs text-muted-foreground font-mono max-w-[180px] truncate">
            {displayName}
          </span>
          {cost && (
            <span className="text-[10px] text-muted-foreground hidden sm:inline">
              {cost}/1M
            </span>
          )}
          <Button
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs opacity-0 group-hover:opacity-100 transition-opacity"
            onClick={() => openChangeModel(cap)}
          >
            Change
          </Button>
        </div>
      </motion.div>
    );
  };

  // ─── Render: Category Section ───────────────────────────────────────────────
  const renderCategorySection = (category: CapabilityCategoryDef) => {
    const isOpen = openCategories.has(category.id);
    const CategoryIcon = CATEGORY_ICONS[category.id] || MessageSquare;
    const configuredCount = category.capabilities.filter(
      (cap) => getDefaultForUseCase(cap.useCase),
    ).length;

    return (
      <motion.div
        key={category.id}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, delay: 0.05 }}
      >
        <Collapsible open={isOpen} onOpenChange={() => toggleCategory(category.id)}>
          <Card className="overflow-hidden">
            <CollapsibleTrigger asChild>
              <div
                className={cn(
                  'flex items-center justify-between px-4 py-3 cursor-pointer select-none transition-colors',
                  'hover:bg-muted/50',
                )}
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center">
                    <CategoryIcon className="w-4 h-4 text-muted-foreground" />
                  </div>
                  <div className="text-left">
                    <h4 className="text-sm font-semibold">{category.label}</h4>
                    <p className="text-[11px] text-muted-foreground">
                      {configuredCount}/{category.capabilities.length} configured
                    </p>
                  </div>
                </div>
                <motion.div
                  animate={{ rotate: isOpen ? 180 : 0 }}
                  transition={{ duration: 0.2 }}
                >
                  <ChevronDown className="w-4 h-4 text-muted-foreground" />
                </motion.div>
              </div>
            </CollapsibleTrigger>
            <AnimatePresence initial={false}>
              {isOpen && (
                <CollapsibleContent forceMount>
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.25, ease: 'easeInOut' }}
                    className="overflow-hidden"
                  >
                    <div className="px-2 pb-3 pt-1 space-y-0.5 border-t border-muted/50">
                      {category.capabilities.map(renderCapabilityRow)}
                    </div>
                  </motion.div>
                </CollapsibleContent>
              )}
            </AnimatePresence>
          </Card>
        </Collapsible>
      </motion.div>
    );
  };

  // ─── Render: Model Change Dialog ────────────────────────────────────────────
  const renderModelChangeDialog = () => {
    if (!changeTarget) return null;

    const availableModels = getModelsForUseCase(changeTarget.useCase);

    return (
      <Dialog open={changeDialogOpen} onOpenChange={setChangeDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Change Model for {changeTarget.label}</DialogTitle>
            <DialogDescription>
              Select a model to handle the &quot;{changeTarget.label}&quot; capability. Models are
              filtered to those that support the required capabilities.
            </DialogDescription>
          </DialogHeader>

          <div className="py-2">
            <label className="text-xs font-medium text-muted-foreground mb-1.5 block">
              Select Model
            </label>
            <Select value={selectedModelId} onValueChange={setSelectedModelId}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Choose a model..." />
              </SelectTrigger>
              <SelectContent className="max-h-72">
                {availableModels.length === 0 && (
                  <div className="px-3 py-6 text-center text-sm text-muted-foreground">
                    No enabled models available for this capability.
                  </div>
                )}
                {availableModels.map((m) => {
                  const costStr = formatCost(m.inputCost, m.outputCost);
                  return (
                    <SelectItem key={`${m.providerId}::${m.modelId}`} value={m.modelId}>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{m.modelName}</span>
                        <Badge
                          variant="outline"
                          className={cn(
                            'text-[9px] px-1 py-0 h-4 border shrink-0',
                            getProviderBadgeColor(m.providerType),
                          )}
                        >
                          {getProviderDisplayName(m.providerType)}
                        </Badge>
                        <span className="text-[10px] text-muted-foreground ml-auto shrink-0">
                          {costStr}/1M tokens
                        </span>
                      </div>
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>

            {selectedModelId && (
              <motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-3 p-3 rounded-lg bg-muted/50 border border-muted"
              >
                {(() => {
                  const sel = findModel(selectedModelId);
                  if (!sel) return null;
                  return (
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                      <div className="text-muted-foreground">Model ID</div>
                      <div className="font-mono truncate">{sel.modelId}</div>
                      <div className="text-muted-foreground">Context Window</div>
                      <div>{sel.contextWindow > 0 ? `${(sel.contextWindow / 1000).toFixed(0)}K` : 'N/A'}</div>
                      <div className="text-muted-foreground">Input Cost</div>
                      <div>${sel.inputCost.toFixed(4)}/1M tokens</div>
                      <div className="text-muted-foreground">Output Cost</div>
                      <div>${sel.outputCost.toFixed(4)}/1M tokens</div>
                      <div className="text-muted-foreground">Health</div>
                      <div className="capitalize">{sel.health || 'unknown'}</div>
                    </div>
                  );
                })()}
              </motion.div>
            )}
          </div>

          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" size="sm">
                Cancel
              </Button>
            </DialogClose>
            <Button
              size="sm"
              disabled={!selectedModelId || savingModel}
              onClick={handleSaveModel}
            >
              {savingModel && <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  };

  // ─── Render: Profile Apply Confirmation Dialog ──────────────────────────────
  const renderProfileApplyDialog = () => {
    if (!applyTarget) return null;

    return (
      <AlertDialog open={profileDialogOpen} onOpenChange={setProfileDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Apply {applyTarget.label} Profile?</AlertDialogTitle>
            <AlertDialogDescription>
              This will automatically select the best models for all capabilities based
              on the &quot;{applyTarget.label}&quot; strategy. Your current manual selections will be
              overwritten.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={applyingProfile}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleApplyProfile}
              disabled={applyingProfile}
              className="bg-[oklch(0.696_0.17_162.48)] hover:bg-[oklch(0.696_0.17_162.48/0.9)] text-white"
            >
              {applyingProfile && <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />}
              Apply {applyTarget.label}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    );
  };

  // ─── Main Render ────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6">
      {/* Section header */}
      <div>
        <h3 className="text-sm font-semibold">Capability Routing</h3>
        <p className="text-xs text-muted-foreground mt-0.5">
          Configure which AI models handle each capability. Apply a cost profile or
          fine-tune individual capabilities.
        </p>
      </div>

      {/* Cost Profile Cards */}
      {renderProfileCards()}

      {/* Category Sections */}
      <ScrollArea className="max-h-[calc(100vh-380px)]">
        <div className="space-y-3 pr-3">
          {categories.map(renderCategorySection)}
        </div>
      </ScrollArea>

      {/* Dialogs */}
      {renderModelChangeDialog()}
      {renderProfileApplyDialog()}
    </div>
  );
}

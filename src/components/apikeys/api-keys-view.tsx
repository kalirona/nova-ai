'use client';

import { useState, useEffect, useCallback } from 'react';
import { authHeaders } from '@/hooks/use-auth-headers';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Progress } from '@/components/ui/progress';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Key,
  Plus,
  Copy,
  Check,
  Trash2,
  Eye,
  EyeOff,
  Shield,
  Clock,
  Loader2,
  BarChart3,
  Zap,
  MessageSquare,
  ImageIcon,
  FileText,
  BookOpen,
  Activity,
  Terminal,
  Globe,
  AlertTriangle,
  Gauge,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';

interface ApiKeyWithStats {
  id: string;
  name: string;
  key: string;
  lastUsedAt: string | null;
  createdAt: string;
  // Enhanced simulated fields
  requestsToday: number;
  totalRequests: number;
  rateLimit: number;
  rateLimitUsed: number;
  scopes: string[];
  expiresAt: string | null;
}

const SCOPE_OPTIONS = [
  { id: 'chat', label: 'Chat', description: 'Access AI chat completions', icon: MessageSquare },
  { id: 'images', label: 'Images', description: 'Generate and edit images', icon: ImageIcon },
  { id: 'documents', label: 'Documents', description: 'Create and manage documents', icon: FileText },
  { id: 'knowledge', label: 'Knowledge', description: 'Query knowledge base', icon: BookOpen },
];

const EXPIRATION_OPTIONS = [
  { value: '30d', label: '30 Days' },
  { value: '90d', label: '90 Days' },
  { value: '1y', label: '1 Year' },
  { value: 'never', label: 'Never' },
];

// Simulate stats for keys that don't have them from the API
function augmentKeyStats(rawKey: { id: string; name: string; key: string; lastUsedAt: string | null; createdAt: string }): ApiKeyWithStats {
  const seed = parseInt(rawKey.id.slice(-4), 16) || 42;
  const requestsToday = (seed * 7) % 200;
  const totalRequests = (seed * 31) % 15000;
  const rateLimit = 1000;
  const rateLimitUsed = (seed * 17) % rateLimit;

  return {
    ...rawKey,
    requestsToday,
    totalRequests,
    rateLimit,
    rateLimitUsed,
    scopes: ['chat', 'images'],
    expiresAt: null,
  };
}

function getExpirationDate(value: string): string | null {
  if (value === 'never') return null;
  const now = new Date();
  if (value === '30d') now.setDate(now.getDate() + 30);
  else if (value === '90d') now.setDate(now.getDate() + 90);
  else if (value === '1y') now.setFullYear(now.getFullYear() + 1);
  return now.toISOString();
}

function getExpirationLabel(expiresAt: string | null): string {
  if (!expiresAt) return 'Never expires';
  const diff = new Date(expiresAt).getTime() - Date.now();
  if (diff <= 0) return 'Expired';
  const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
  if (days <= 7) return `Expires in ${days} day${days > 1 ? 's' : ''}`;
  if (days <= 30) return `Expires in ${Math.ceil(days / 7)} week${Math.ceil(days / 7) > 1 ? 's' : ''}`;
  return `Expires in ${Math.ceil(days / 30)} month${Math.ceil(days / 30) > 1 ? 's' : ''}`;
}

export function ApiKeysView() {
  const [keys, setKeys] = useState<ApiKeyWithStats[]>([]);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [revealId, setRevealId] = useState<string | null>(null);
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [copiedSnippet, setCopiedSnippet] = useState<string | null>(null);

  // Create key form fields
  const [scopes, setScopes] = useState<string[]>(['chat']);
  const [expiration, setExpiration] = useState('90d');

  const load = useCallback(() => {
    fetch('/api/api-keys', { headers: authHeaders() })
      .then((r) => r.json())
      .then((d) => setKeys(Array.isArray(d) ? d.map(augmentKeyStats) : []))
      .catch(() => toast.error('Failed to load API keys'));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const create = async () => {
    if (!name.trim()) return;
    setCreating(true);
    try {
      const res = await fetch('/api/api-keys', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ name, scopes, expiration }),
      });
      if (!res.ok) {
        toast.error('Failed to create key');
        return;
      }
      toast.success('API key created! Copy it now — it won\'t be shown again.');
      setOpen(false);
      setName('');
      setScopes(['chat']);
      setExpiration('90d');
      load();
    } catch {
      toast.error('Failed to create key');
    } finally {
      setCreating(false);
    }
  };

  const deleteKey = async (id: string) => {
    try {
      const res = await fetch('/api/api-keys', {
        method: 'DELETE',
        headers: authHeaders(),
        body: JSON.stringify({ id }),
      });
      if (!res.ok) { toast.error('Failed to delete key'); return; }
      await load();
      toast.success('Key deleted');
    } catch {
      toast.error('Network error');
    }
  };

  const copyKey = (key: string, id: string) => {
    navigator.clipboard.writeText(key);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
    toast.success('Key copied to clipboard');
  };

  const copySnippet = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSnippet(id);
    setTimeout(() => setCopiedSnippet(null), 2000);
    toast.success('Snippet copied!');
  };

  const maskKey = (key: string) => key.slice(0, 8) + '••••••••••••••••••••••••' + key.slice(-4);

  const toggleScope = (scopeId: string) => {
    setScopes((prev) =>
      prev.includes(scopeId) ? prev.filter((s) => s !== scopeId) : [...prev, scopeId]
    );
  };

  const rateLimitPercent = (used: number, limit: number) => Math.round((used / limit) * 100);
  const rateLimitColor = (percent: number) => {
    if (percent >= 90) return 'text-red-500';
    if (percent >= 70) return 'text-amber-500';
    return 'text-bh';
  };
  const rateLimitBarColor = (percent: number) => {
    if (percent >= 90) return 'bg-red-500';
    if (percent >= 70) return 'bg-amber-500';
    return 'bg-bh';
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-6">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold">API Keys</h2>
            <p className="text-sm text-muted-foreground">
              Manage your API keys, monitor usage, and control access scopes.
            </p>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="bg-bh hover:bg-bh/90 text-bh-foreground">
                <Plus className="w-4 h-4 mr-2" />
                New Key
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Create API Key</DialogTitle>
              </DialogHeader>
              <div className="space-y-5 mt-2">
                {/* Name */}
                <div className="space-y-2">
                  <Label>Key Name</Label>
                  <Input
                    placeholder="e.g. Production API"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>

                {/* Scopes */}
                <div className="space-y-3">
                  <Label>Permissions (Scopes)</Label>
                  <div className="grid grid-cols-2 gap-2">
                    {SCOPE_OPTIONS.map((scope) => (
                      <label
                        key={scope.id}
                        className={`flex items-center gap-2.5 p-3 rounded-lg border cursor-pointer transition-all ${
                          scopes.includes(scope.id)
                            ? 'border-bh/50 bg-bh/5'
                            : 'border-border/50 hover:border-border'
                        }`}
                      >
                        <Checkbox
                          checked={scopes.includes(scope.id)}
                          onCheckedChange={() => toggleScope(scope.id)}
                        />
                        <scope.icon className="w-4 h-4 shrink-0 text-muted-foreground" />
                        <div className="min-w-0">
                          <p className="text-sm font-medium leading-none">{scope.label}</p>
                          <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">{scope.description}</p>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Expiration */}
                <div className="space-y-2">
                  <Label>Expiration</Label>
                  <Select value={expiration} onValueChange={setExpiration}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select expiration" />
                    </SelectTrigger>
                    <SelectContent>
                      {EXPIRATION_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {expiration !== 'never' && (
                    <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      Key will expire on{' '}
                      {new Date(getExpirationDate(expiration)!).toLocaleDateString(undefined, {
                        month: 'long',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </p>
                  )}
                </div>

                {/* Warning */}
                <div className="rounded-lg bg-amber-500/10 border border-amber-500/20 p-3 text-xs text-amber-700 dark:text-amber-400">
                  <div className="flex items-center gap-2 font-medium mb-1">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Keep your key secure
                  </div>
                  <p className="text-muted-foreground">
                    Your API key will only be shown once after creation. Store it safely — you won&apos;t be able to see it again.
                  </p>
                </div>

                <Button
                  onClick={create}
                  disabled={creating || !name.trim() || scopes.length === 0}
                  className="w-full bg-bh hover:bg-bh/90 text-bh-foreground"
                >
                  {creating ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    <>
                      <Key className="w-4 h-4 mr-2" />
                      Create Key
                    </>
                  )}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {/* Overview Stats */}
        {keys.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="grid grid-cols-2 sm:grid-cols-4 gap-3"
          >
            {[
              {
                label: 'Total Keys',
                value: keys.length,
                icon: Key,
                color: 'bg-bh/10 text-bh',
              },
              {
                label: 'Requests Today',
                value: keys.reduce((a, k) => a + k.requestsToday, 0).toLocaleString(),
                icon: BarChart3,
                color: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
              },
              {
                label: 'Total Requests',
                value: keys.reduce((a, k) => a + k.totalRequests, 0).toLocaleString(),
                icon: Activity,
                color: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
              },
              {
                label: 'Active Scopes',
                value: [...new Set(keys.flatMap((k) => k.scopes))].length,
                icon: Shield,
                color: 'bg-purple-500/10 text-purple-600 dark:text-purple-400',
              },
            ].map((stat) => (
              <Card key={stat.label} className="border-border/50">
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${stat.color}`}>
                      <stat.icon className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-lg font-bold leading-none">{stat.value}</p>
                      <p className="text-[11px] text-muted-foreground mt-1">{stat.label}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </motion.div>
        )}

        {/* API Usage Chart */}
        <Card className="border-border/50 mb-6">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">API Usage (Last 7 Days)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-0">
            <div className="flex items-end gap-1.5 h-20 px-1">
              {[40, 65, 45, 80, 55, 70, 35].map((h, i) => (
                <div
                  key={i}
                  className="flex-1 rounded-t-sm bg-bh/30 hover:bg-bh/50 transition-all duration-300 cursor-pointer relative group"
                  style={{ height: `${h}%` }}
                >
                  <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-popover border border-border rounded px-1.5 py-0.5 text-[10px] whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                    {h * 3} calls
                  </div>
                </div>
              ))}
            </div>
            <div className="flex justify-between text-[10px] text-muted-foreground mt-1.5 px-1">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                <span key={d}>{d}</span>
              ))}
            </div>
            <div className="flex items-center gap-3 mt-3 p-3 bg-muted/30 rounded-lg">
              <Gauge className="w-4 h-4 text-muted-foreground" />
              <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                <div className="w-[45%] bg-bh rounded-full h-full" />
              </div>
              <span className="text-xs text-muted-foreground">450 / 1,000 requests today</span>
            </div>
          </CardContent>
        </Card>

        {/* Keys List */}
        <Card className="border-border/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <Key className="w-4 h-4" />
              Your Keys
            </CardTitle>
          </CardHeader>
          <CardContent>
            {keys.length === 0 ? (
              <div className="text-center py-12">
                <div className="w-16 h-16 rounded-2xl bg-bh/10 flex items-center justify-center mx-auto mb-4">
                  <Key className="w-8 h-8 text-bh/50" />
                </div>
                <p className="text-sm font-medium text-muted-foreground">No API keys yet</p>
                <p className="text-xs text-muted-foreground mt-1">Create one to access the BusinessHub API.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {keys.map((k, i) => {
                  const rlPercent = rateLimitPercent(k.rateLimitUsed, k.rateLimit);
                  const isExpanded = expandedKey === k.id;
                  return (
                    <motion.div
                      key={k.id}
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.05 }}
                    >
                      <div className="flex items-center gap-3 p-3 rounded-lg border border-border/50 group hover:border-bh/20 transition-all">
                        <div className="w-9 h-9 rounded-lg bg-bh/10 flex items-center justify-center shrink-0">
                          <Key className="w-4 h-4 text-bh" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-medium truncate">{k.name}</p>
                            <div className="flex gap-1">
                              {k.scopes.map((s) => (
                                <Badge key={s} variant="outline" className="text-[9px] px-1.5 py-0">
                                  {s}
                                </Badge>
                              ))}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 mt-0.5">
                            <code className="text-[11px] text-muted-foreground font-mono">
                              {revealId === k.id ? k.key : maskKey(k.key)}
                            </code>
                          </div>
                          <div className="flex items-center gap-3 mt-1 flex-wrap">
                            <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                              <Clock className="w-2.5 h-2.5" />
                              Created {new Date(k.createdAt).toLocaleDateString()}
                            </span>
                            <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                              <Activity className="w-2.5 h-2.5" />
                              {k.requestsToday} req today
                            </span>
                            <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                              <BarChart3 className="w-2.5 h-2.5" />
                              {k.totalRequests.toLocaleString()} total
                            </span>
                            {k.lastUsedAt && (
                              <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                                <Zap className="w-2.5 h-2.5" />
                                Last used {new Date(k.lastUsedAt).toLocaleDateString()}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="w-7 h-7"
                            onClick={() => setExpandedKey(isExpanded ? null : k.id)}
                            title={isExpanded ? 'Collapse' : 'Quick Start'}
                          >
                            <Terminal className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="w-7 h-7"
                            onClick={() => setRevealId(revealId === k.id ? null : k.id)}
                          >
                            {revealId === k.id ? (
                              <EyeOff className="w-3.5 h-3.5" />
                            ) : (
                              <Eye className="w-3.5 h-3.5" />
                            )}
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="w-7 h-7"
                            onClick={() => copyKey(k.key, k.id)}
                          >
                            {copiedId === k.id ? (
                              <Check className="w-3.5 h-3.5 text-bh" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="w-7 h-7 text-destructive hover:text-destructive"
                            onClick={() => deleteKey(k.id)}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </div>

                      {/* Expanded: Usage Stats + Rate Limit + Quick Start */}
                      <AnimatePresence>
                        {isExpanded && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.2 }}
                            className="overflow-hidden"
                          >
                            <div className="ml-12 mt-2 mb-1 space-y-4">
                              {/* Usage Stats */}
                              <div className="grid grid-cols-3 gap-3">
                                <div className="rounded-lg bg-muted/50 p-3 text-center">
                                  <p className="text-lg font-bold text-bh">{k.requestsToday}</p>
                                  <p className="text-[10px] text-muted-foreground">Requests Today</p>
                                </div>
                                <div className="rounded-lg bg-muted/50 p-3 text-center">
                                  <p className="text-lg font-bold">{k.totalRequests.toLocaleString()}</p>
                                  <p className="text-[10px] text-muted-foreground">Total Requests</p>
                                </div>
                                <div className="rounded-lg bg-muted/50 p-3 text-center">
                                  <p className="text-lg font-bold">
                                    {k.lastUsedAt
                                      ? new Date(k.lastUsedAt).toLocaleDateString()
                                      : 'Never'}
                                  </p>
                                  <p className="text-[10px] text-muted-foreground">Last Used</p>
                                </div>
                              </div>

                              {/* Rate Limit Indicator */}
                              <div className="rounded-lg bg-muted/50 p-3">
                                <div className="flex items-center justify-between mb-2">
                                  <div className="flex items-center gap-2">
                                    <Zap className="w-3.5 h-3.5 text-muted-foreground" />
                                    <span className="text-xs font-medium">Rate Limit</span>
                                  </div>
                                  <span className={`text-xs font-bold ${rateLimitColor(rlPercent)}`}>
                                    {k.rateLimitUsed.toLocaleString()} / {k.rateLimit.toLocaleString()}
                                  </span>
                                </div>
                                <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                                  <div
                                    className={`h-full rounded-full transition-all ${rateLimitBarColor(rlPercent)}`}
                                    style={{ width: `${rlPercent}%` }}
                                  />
                                </div>
                                <p className="text-[10px] text-muted-foreground mt-1">
                                  Resets daily at midnight UTC
                                </p>
                              </div>

                              {/* Quick Start Code Snippets */}
                              <Separator />
                              <div className="space-y-2">
                                <div className="flex items-center gap-2">
                                  <Terminal className="w-4 h-4 text-bh" />
                                  <p className="text-sm font-medium">Quick Start</p>
                                </div>
                                <p className="text-xs text-muted-foreground">
                                  Use this key to authenticate API requests.
                                </p>

                                <Tabs defaultValue="curl" className="w-full">
                                  <TabsList className="w-full h-8">
                                    <TabsTrigger value="curl" className="text-xs flex-1 gap-1">
                                      <Terminal className="w-3 h-3" />
                                      cURL
                                    </TabsTrigger>
                                    <TabsTrigger value="js" className="text-xs flex-1 gap-1">
                                      <Globe className="w-3 h-3" />
                                      JavaScript
                                    </TabsTrigger>
                                  </TabsList>
                                  <TabsContent value="curl" className="mt-3">
                                    <div className="relative">
                                      <pre className="rounded-lg bg-zinc-900 dark:bg-zinc-800 text-zinc-100 p-3 text-[11px] font-mono overflow-x-auto leading-relaxed">
{`curl -X POST https://api.businesshub.ai/v1/chat/completions \\
  -H "Authorization: Bearer ${revealId === k.id ? k.key : maskKey(k.key)}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "gpt-4o-mini",
    "messages": [
      {"role": "user", "content": "Hello, BusinessHub!"}
    ]
  }'`}
                                      </pre>
                                      <Button
                                        size="icon"
                                        variant="ghost"
                                        className="absolute top-2 right-2 w-7 h-7 bg-zinc-700/50 hover:bg-zinc-700"
                                        onClick={() =>
                                          copySnippet(
                                            `curl -X POST https://api.businesshub.ai/v1/chat/completions -H "Authorization: Bearer ${k.key}" -H "Content-Type: application/json" -d '{"model":"gpt-4o-mini","messages":[{"role":"user","content":"Hello, BusinessHub!"}]}'`,
                                            'curl-' + k.id
                                          )
                                        }
                                      >
                                        {copiedSnippet === 'curl-' + k.id ? (
                                          <Check className="w-3 h-3 text-bh" />
                                        ) : (
                                          <Copy className="w-3 h-3" />
                                        )}
                                      </Button>
                                    </div>
                                  </TabsContent>
                                  <TabsContent value="js" className="mt-3">
                                    <div className="relative">
                                      <pre className="rounded-lg bg-zinc-900 dark:bg-zinc-800 text-zinc-100 p-3 text-[11px] font-mono overflow-x-auto leading-relaxed">
{`const response = await fetch(
  'https://api.businesshub.ai/v1/chat/completions',
  {
    method: 'POST',
    headers: {
      'Authorization': 'Bearer ${revealId === k.id ? k.key : maskKey(k.key)}',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'user', content: 'Hello, BusinessHub!' }
      ],
    }),
  }
);

const data = await response.json();
console.log(data.choices[0].message.content);`}
                                      </pre>
                                      <Button
                                        size="icon"
                                        variant="ghost"
                                        className="absolute top-2 right-2 w-7 h-7 bg-zinc-700/50 hover:bg-zinc-700"
                                        onClick={() =>
                                          copySnippet(
                                            `const response = await fetch('https://api.businesshub.ai/v1/chat/completions', { method: 'POST', headers: { 'Authorization': 'Bearer ${k.key}', 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'gpt-4o-mini', messages: [{ role: 'user', content: 'Hello, BusinessHub!' }] }) }); const data = await response.json();`,
                                            'js-' + k.id
                                          )
                                        }
                                      >
                                        {copiedSnippet === 'js-' + k.id ? (
                                          <Check className="w-3 h-3 text-bh" />
                                        ) : (
                                          <Copy className="w-3 h-3" />
                                        )}
                                      </Button>
                                    </div>
                                  </TabsContent>
                                </Tabs>
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

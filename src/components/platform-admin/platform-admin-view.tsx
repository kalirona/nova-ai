'use client';

import { useEffect, useState, useCallback } from 'react';
import { authHeaders } from '@/hooks/use-auth-headers';
import { useAppStore } from '@/lib/store';
// Models fetched from AI Infrastructure API
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import {
  Cpu, Globe, Gauge, Paintbrush, Wrench, Mail, ShieldCheck, Users, Database,
  HardDrive, Activity, Save, Loader2, Search, ChevronLeft, ChevronRight, Trash2,
  Edit2, Eye, Download, RefreshCw, AlertTriangle, Clock, Server, MemoryStick,
  MessageSquare, Bot, FileText, Image as ImageIcon, BookOpen, Workflow,
  MessageSquareCode, Key, CheckCircle2, XCircle, ArrowUpDown, TrendingUp, Zap,
  CreditCard,
} from 'lucide-react';
import AdminPlanManager from '@/components/admin/admin-plan-manager';
import PaymentProviderManager from '@/components/admin/payment-provider-manager';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type TabId = 'overview' | 'ai-provider' | 'users' | 'plans' | 'payment-providers' | 'registration' | 'rate-limiting' |
  'branding' | 'email' | 'security' | 'maintenance' | 'storage' | 'audit-logs';

interface PlatformSettings {
  [key: string]: string;
}

interface AdminUser {
  id: string; email: string; name: string | null; image: string | null;
  role: string; credits: number; createdAt: string; updatedAt: string;
  _count: {
    chats: number; agents: number; documents: number; images: number;
    knowledge: number; apiKeys: number; workflows: number;
  };
}

interface AuditLogEntry {
  id: string; userId: string; workspaceId: string | null;
  action: string; resource: string; resourceId: string | null;
  details: string | null; ip: string | null; userAgent: string | null;
  status: string; createdAt: string;
}

interface PlatformStats {
  users: { total: number; activeToday: number; recentSignups: number };
  content: { chats: number; messages: number; agents: number; documents: number; images: number; knowledge: number; workflows: number; widgetConversations: number };
  credits: { _sum: { credits: number | null }; _avg: { credits: number | null }; _min: { credits: number | null }; _max: { credits: number | null } };
  topModels: Array<{ model: string; _count: number }>;
  roleDistribution: Array<{ role: string; _count: number }>;
  planDistribution: Array<{ plan: string; _count: number }>;
}

// ---------------------------------------------------------------------------
// Tab definitions
// ---------------------------------------------------------------------------

const TABS: Array<{ id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Overview', icon: Activity },
  { id: 'ai-provider', label: 'AI Provider', icon: Cpu },
  { id: 'users', label: 'Users', icon: Users },
  { id: 'plans', label: 'Plans', icon: CreditCard },
  { id: 'payment-providers', label: 'Payment Providers', icon: Key },
  { id: 'registration', label: 'Registration', icon: Globe },
  { id: 'rate-limiting', label: 'Rate Limiting', icon: Gauge },
  { id: 'branding', label: 'Branding', icon: Paintbrush },
  { id: 'email', label: 'Email', icon: Mail },
  { id: 'security', label: 'Security', icon: ShieldCheck },
  { id: 'maintenance', label: 'Maintenance', icon: Wrench },
  { id: 'storage', label: 'Storage', icon: HardDrive },
  { id: 'audit-logs', label: 'Audit Logs', icon: Eye },
];

// ---------------------------------------------------------------------------
// Animation variants
// ---------------------------------------------------------------------------

const cardVariant = {
  hidden: { opacity: 0, y: 8 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.25 } },
};

// ---------------------------------------------------------------------------
// Stat card component
// ---------------------------------------------------------------------------

function StatCard({ icon: Icon, label, value, sub, color = 'text-bh' }: {
  icon: React.ComponentType<{ className?: string }>;
  label: string; value: string | number; sub?: string; color?: string;
}) {
  return (
    <Card className="border-border/50">
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground font-medium">{label}</p>
            <p className={`text-2xl font-bold tracking-tight ${color}`}>{value}</p>
            {sub && <p className="text-[11px] text-muted-foreground">{sub}</p>}
          </div>
          <div className="p-2 rounded-lg bg-muted/50">
            <Icon className={`w-4 h-4 ${color}`} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Section header
// ---------------------------------------------------------------------------

function SectionHeader({ icon: Icon, title, description }: {
  icon: React.ComponentType<{ className?: string }>; title: string; description: string;
}) {
  return (
    <div className="space-y-1 mb-4">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
        <Icon className="w-3.5 h-3.5" />{title}
      </h3>
      <p className="text-xs text-muted-foreground/70">{description}</p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main Component
// ---------------------------------------------------------------------------

export function PlatformAdminView() {
  const { user } = useAppStore();
  const isPlatformAdmin = user?.role === 'owner' || user?.role === 'admin';

  // Tab state
  const [activeTab, setActiveTab] = useState<TabId>('overview');

  // Settings state
  const [settings, setSettings] = useState<PlatformSettings>({});
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [dirtyFields, setDirtyFields] = useState(new Set<string>());

  // Users state
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersPage, setUsersPage] = useState(1);
  const [usersTotal, setUsersTotal] = useState(0);
  const [usersSearch, setUsersSearch] = useState('');
  const [usersRoleFilter, setUsersRoleFilter] = useState('');
  const [editUserDialog, setEditUserDialog] = useState<AdminUser | null>(null);
  const [editRole, setEditRole] = useState('');
  const [editCredits, setEditCredits] = useState('');

  // Audit logs state
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditPage, setAuditPage] = useState(1);
  const [auditTotal, setAuditTotal] = useState(0);

  // Stats state
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);

  // Password field tracking
  const [apiKeyDirty, setApiKeyDirty] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [smtpPassDirty, setSmtpPassDirty] = useState(false);
  const [smtpPassInput, setSmtpPassInput] = useState('');

  // Confirmation dialogs
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [purgeConfirmDays, setPurgeConfirmDays] = useState<number | null>(null);

  // Fetch settings
  const fetchSettings = useCallback(async () => {
    setSettingsLoading(true);
    try {
      const res = await fetch('/api/admin/settings', { headers: authHeaders() });
      if (res.ok) {
        const data = await res.json();
        setSettings(data);
        if (data.openrouter_api_key) setApiKeyInput(data.openrouter_api_key);
        if (data.email_smtp_pass) setSmtpPassInput(data.email_smtp_pass);
        setDirtyFields(new Set());
      }
    } catch { /* ignore */ }
    finally { setSettingsLoading(false); }
  }, []);

  // Fetch users
  const fetchUsers = useCallback(async () => {
    setUsersLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(usersPage),
        limit: '15',
        ...(usersSearch ? { search: usersSearch } : {}),
        ...(usersRoleFilter ? { role: usersRoleFilter } : {}),
      });
      const res = await fetch(`/api/admin/users?${params}`, { headers: authHeaders() });
      if (res.ok) {
        const data = await res.json();
        setUsers(data.users);
        setUsersTotal(data.pagination.total);
      }
    } catch { /* ignore */ }
    finally { setUsersLoading(false); }
  }, [usersPage, usersSearch, usersRoleFilter]);

  // Fetch audit logs
  const fetchAuditLogs = useCallback(async () => {
    setAuditLoading(true);
    try {
      const params = new URLSearchParams({ page: String(auditPage), limit: '20' });
      const res = await fetch(`/api/admin/audit-logs?${params}`, { headers: authHeaders() });
      if (res.ok) {
        const data = await res.json();
        setAuditLogs(data.logs);
        setAuditTotal(data.pagination.total);
      }
    } catch { /* ignore */ }
    finally { setAuditLoading(false); }
  }, [auditPage]);

  // Fetch stats
  const fetchStats = useCallback(async () => {
    setStatsLoading(true);
    try {
      const res = await fetch('/api/admin/stats', { headers: authHeaders() });
      if (res.ok) setStats(await res.json());
    } catch { /* ignore */ }
    finally { setStatsLoading(false); }
  }, []);

  // Load on mount and tab switch
  useEffect(() => { fetchSettings(); }, [fetchSettings]);
  useEffect(() => { if (activeTab === 'overview') fetchStats(); }, [activeTab, fetchStats]);
  useEffect(() => { if (activeTab === 'users') fetchUsers(); }, [activeTab, fetchUsers]);
  useEffect(() => { if (activeTab === 'audit-logs') fetchAuditLogs(); }, [activeTab, fetchAuditLogs]);

  // Settings helpers
  const handleFieldChange = (key: string, value: string) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
    setDirtyFields((prev) => new Set(prev).add(key));
  };

  const handleToggle = (key: string) => {
    handleFieldChange(key, settings[key] === 'true' ? 'false' : 'true');
  };

  const saveSettings = async () => {
    setSettingsSaving(true);
    try {
      // Only send dirty fields — avoids overwriting changes made by other admins
      const payload: PlatformSettings = {};
      for (const key of dirtyFields) {
        if (key === 'openrouter_api_key') {
          if (apiKeyDirty && apiKeyInput.trim()) payload[key] = apiKeyInput.trim();
        } else if (key === 'email_smtp_pass') {
          if (smtpPassDirty && smtpPassInput.trim()) payload[key] = smtpPassInput.trim();
        } else {
          payload[key] = settings[key] ?? '';
        }
      }

      if (Object.keys(payload).length === 0) {
        toast.info('No changes to save');
        setSettingsSaving(false);
        return;
      }

      const res = await fetch('/api/admin/settings', {
        method: 'PUT', headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        toast.success('Platform settings saved');
        setApiKeyDirty(false);
        setSmtpPassDirty(false);
        await fetchSettings();
      } else {
        const errData = await res.json().catch(() => null);
        toast.error(errData?.error || `Failed to save settings (${res.status})`);
      }
    } catch { toast.error('Failed to save settings'); }
    finally { setSettingsSaving(false); }
  };

  // User management
  const handleUpdateUser = async () => {
    if (!editUserDialog) return;
    try {
      const body: Record<string, unknown> = { userId: editUserDialog.id };
      if (editRole && editRole !== editUserDialog.role) body.role = editRole;
      if (editCredits !== String(editUserDialog.credits)) body.credits = parseInt(editCredits, 10);

      const res = await fetch('/api/admin/users', {
        method: 'PATCH', headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        toast.success('User updated');
        setEditUserDialog(null);
        fetchUsers();
      } else {
        const d = await res.json();
        toast.error(d.error || 'Failed to update user');
      }
    } catch { toast.error('Failed to update user'); }
  };

  const handleDeleteUser = async (userId: string) => {
    try {
      const res = await fetch(`/api/admin/users?userId=${userId}`, {
        method: 'DELETE', headers: authHeaders(),
      });
      if (res.ok) {
        toast.success('User deleted');
        fetchUsers();
      } else {
        toast.error('Failed to delete user');
      }
    } catch { toast.error('Failed to delete user'); }
  };

  // Purge audit logs
  const handlePurgeLogs = async (days: number) => {
    try {
      const res = await fetch(`/api/admin/audit-logs?keepDays=${days}`, {
        method: 'DELETE', headers: authHeaders(),
      });
      if (res.ok) {
        const data = await res.json();
        toast.success(`Purged ${data.deleted} old log entries`);
        fetchAuditLogs();
      }
    } catch { toast.error('Failed to purge logs'); }
  };

  // Not admin — show access denied
  if (!isPlatformAdmin) {
    return (
      <div className="flex-1 min-h-0 overflow-y-auto p-6">
        <div className="max-w-lg mx-auto text-center py-20 space-y-4">
          <ShieldCheck className="w-12 h-12 mx-auto text-muted-foreground/30" />
          <h2 className="text-lg font-semibold">Access Denied</h2>
          <p className="text-sm text-muted-foreground">Platform Administration is only available to workspace owners and admins.</p>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // Render: Overview Tab
  // ---------------------------------------------------------------------------

  const renderOverview = () => {
    if (statsLoading) {
      return <div className="flex items-center justify-center py-20"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>;
    }
    if (!stats) return null;

    const s = stats;
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard icon={Users} label="Total Users" value={s.users.total} sub={`${s.users.activeToday} active today`} />
          <StatCard icon={MessageSquare} label="Total Messages" value={s.content.messages} sub={`${s.content.chats} chats`} />
          <StatCard icon={Bot} label="AI Agents" value={s.content.agents} sub={`${s.content.widgetConversations} widget convos`} />
          <StatCard icon={Zap} label="Credits Distributed" value={s.credits._sum.credits?.toLocaleString() || '0'} sub={`avg: ${Math.round(s.credits._avg.credits || 0)}`} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard icon={FileText} label="Documents" value={s.content.documents} />
          <StatCard icon={ImageIcon} label="Images" value={s.content.images} />
          <StatCard icon={BookOpen} label="Knowledge Base" value={s.content.knowledge} />
          <StatCard icon={Workflow} label="Workflows" value={s.content.workflows} />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Top AI Models */}
          <Card className="border-border/50">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2"><TrendingUp className="w-4 h-4" />Top AI Models</CardTitle>
            </CardHeader>
            <CardContent>
              {s.topModels.length === 0 ? (
                <p className="text-xs text-muted-foreground">No model usage data yet</p>
              ) : (
                <div className="space-y-2">
                  {s.topModels.map((m, i) => (
                    <div key={m.model} className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono text-muted-foreground w-4">#{i + 1}</span>
                        <span className="text-xs font-medium">{m.model}</span>
                      </div>
                      <Badge variant="secondary" className="text-[10px] font-mono">{m._count}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Role Distribution */}
          <Card className="border-border/50">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2"><Users className="w-4 h-4" />Role Distribution</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {s.roleDistribution.map((r) => (
                  <div key={r.role} className="flex items-center justify-between">
                    <span className="text-xs font-medium capitalize">{r.role}</span>
                    <div className="flex items-center gap-2">
                      <div className="w-24 h-1.5 bg-muted rounded-full overflow-hidden">
                        <div className="h-full bg-bh rounded-full" style={{ width: `${s.users.total > 0 ? (r._count / s.users.total) * 100 : 0}%` }} />
                      </div>
                      <span className="text-xs font-mono text-muted-foreground w-8 text-right">{r._count}</span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Plan Distribution */}
          <Card className="border-border/50">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2"><Server className="w-4 h-4" />Plan Distribution</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {s.planDistribution.map((p) => (
                  <div key={p.plan} className="flex items-center justify-between">
                    <Badge variant="outline" className="text-[10px] capitalize">{p.plan}</Badge>
                    <span className="text-xs font-mono font-medium">{p._count}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Quick Actions */}
          <Card className="border-border/50">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2"><Zap className="w-4 h-4" />Quick Actions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button variant="outline" size="sm" className="w-full justify-start text-xs" onClick={() => { fetchStats(); toast.success('Stats refreshed'); }}>
                <RefreshCw className="w-3.5 h-3.5 mr-2" />Refresh Statistics
              </Button>
              <Button variant="outline" size="sm" className="w-full justify-start text-xs" onClick={() => setActiveTab('users')}>
                <Users className="w-3.5 h-3.5 mr-2" />Manage Users
              </Button>
              <Button variant="outline" size="sm" className="w-full justify-start text-xs" onClick={() => setActiveTab('ai-provider')}>
                <Cpu className="w-3.5 h-3.5 mr-2" />Configure AI Provider
              </Button>
              <Button variant="outline" size="sm" className="w-full justify-start text-xs" onClick={() => setActiveTab('maintenance')}>
                <Wrench className="w-3.5 h-3.5 mr-2" />Maintenance Mode
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  };

  // ---------------------------------------------------------------------------
  // Render: AI Provider Tab
  // ---------------------------------------------------------------------------

  const renderAIProvider = () => {
    const provider = settings.ai_provider || 'zai_sdk';
    return (
      <div className="space-y-6">
        <motion.div variants={cardVariant} initial="hidden" animate="visible">
          <Card className="border-border/50">
            <CardHeader className="pb-4">
              <CardTitle className="text-sm flex items-center gap-2"><Cpu className="w-4 h-4" />AI Provider Configuration</CardTitle>
              <CardDescription className="text-xs">Choose and configure the AI provider for all chat and agent features</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Provider</Label>
                <Select value={provider} onValueChange={(v) => handleFieldChange('ai_provider', v)}>
                  <SelectTrigger className="w-full max-w-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="zai_sdk">Built-in AI (ZAI SDK)</SelectItem>
                    <SelectItem value="openrouter">OpenRouter</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Default Model</Label>
                <Select value={settings.default_model || ''} onValueChange={(v) => handleFieldChange('default_model', v)}>
                  <SelectTrigger className="w-full max-w-xs"><SelectValue placeholder="Resolved by AI Gateway" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">Resolved by AI Gateway</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-[11px] text-muted-foreground">This model is used when users don&apos;t specify one</p>
              </div>

              {provider === 'openrouter' && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="space-y-3 pl-0">
                  <Separator />
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">OpenRouter Settings</h4>

                  <div className="space-y-2">
                    <Label htmlFor="or_api_key">API Key</Label>
                    <Input
                      id="or_api_key" type="password" placeholder="sk-or-v1-..."
                      value={apiKeyDirty ? apiKeyInput : ''}
                      onChange={(e) => { setApiKeyInput(e.target.value); setApiKeyDirty(true); }}
                      className="max-w-md"
                    />
                    {!apiKeyDirty && settings.openrouter_api_key && (
                      <p className="text-[11px] text-muted-foreground">Configured: {settings.openrouter_api_key}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-md">
                    <div className="space-y-2">
                      <Label htmlFor="or_site_url">Site URL</Label>
                      <Input id="or_site_url" placeholder="https://yourapp.com" value={settings.openrouter_site_url || ''} onChange={(e) => handleFieldChange('openrouter_site_url', e.target.value)} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="or_site_name">Site Name</Label>
                      <Input id="or_site_name" placeholder="My App" value={settings.openrouter_site_name || ''} onChange={(e) => handleFieldChange('openrouter_site_name', e.target.value)} />
                    </div>
                  </div>
                </motion.div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>
    );
  };

  // ---------------------------------------------------------------------------
  // Render: Users Tab
  // ---------------------------------------------------------------------------

  const renderUsers = () => {
    const totalPages = Math.max(1, Math.ceil(usersTotal / 15));
    return (
      <div className="space-y-4">
        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input
              placeholder="Search by name or email..." value={usersSearch}
              onChange={(e) => { setUsersSearch(e.target.value); setUsersPage(1); }}
              className="pl-8 h-8 text-xs"
            />
          </div>
          <Select value={usersRoleFilter} onValueChange={(v) => { setUsersRoleFilter(v === '_all' ? '' : v); setUsersPage(1); }}>
            <SelectTrigger className="w-32 h-8 text-xs"><SelectValue placeholder="All Roles" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="_all">All Roles</SelectItem>
              <SelectItem value="owner">Owner</SelectItem>
              <SelectItem value="admin">Admin</SelectItem>
              <SelectItem value="manager">Manager</SelectItem>
              <SelectItem value="member">Member</SelectItem>
              <SelectItem value="guest">Guest</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" className="h-8 text-xs" onClick={fetchUsers}><RefreshCw className="w-3 h-3 mr-1" />Refresh</Button>
        </div>

        {/* Table */}
        <Card className="border-border/50">
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-[11px]">User</TableHead>
                    <TableHead className="text-[11px]">Role</TableHead>
                    <TableHead className="text-[11px]">Credits</TableHead>
                    <TableHead className="text-[11px]">Resources</TableHead>
                    <TableHead className="text-[11px]">Joined</TableHead>
                    <TableHead className="text-[11px] text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {usersLoading ? (
                    <TableRow><TableCell colSpan={6} className="py-12 text-center"><Loader2 className="w-5 h-5 animate-spin mx-auto text-muted-foreground" /></TableCell></TableRow>
                  ) : users.length === 0 ? (
                    <TableRow><TableCell colSpan={6} className="py-12 text-center text-xs text-muted-foreground">No users found</TableCell></TableRow>
                  ) : users.map((u) => (
                    <TableRow key={u.id}>
                      <TableCell>
                        <div className="flex items-center gap-2 min-w-[160px]">
                          <div className="w-7 h-7 rounded-full bg-muted flex items-center justify-center text-[10px] font-medium shrink-0">
                            {(u.name || u.email).slice(0, 2).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-medium truncate">{u.name || 'No name'}</p>
                            <p className="text-[10px] text-muted-foreground truncate">{u.email}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell><Badge variant="outline" className="text-[10px] capitalize">{u.role}</Badge></TableCell>
                      <TableCell className="text-xs font-mono">{u.credits.toLocaleString()}</TableCell>
                      <TableCell className="text-[10px] text-muted-foreground">
                        {u._count.chats} chats, {u._count.agents} agents
                      </TableCell>
                      <TableCell className="text-[10px] text-muted-foreground">{new Date(u.createdAt).toLocaleDateString()}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button variant="ghost" size="icon" className="w-7 h-7" onClick={() => { setEditUserDialog(u); setEditRole(u.role); setEditCredits(String(u.credits)); }}>
                            <Edit2 className="w-3.5 h-3.5" />
                          </Button>
                          <Button variant="ghost" size="icon" className="w-7 h-7 text-destructive hover:text-destructive" onClick={() => setDeleteConfirmId(u.id)}>
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between">
            <p className="text-[11px] text-muted-foreground">{usersTotal} total users</p>
            <div className="flex items-center gap-1">
              <Button variant="outline" size="icon" className="w-7 h-7" disabled={usersPage <= 1} onClick={() => setUsersPage((p) => p - 1)}><ChevronLeft className="w-3.5 h-3.5" /></Button>
              <span className="text-xs px-2">{usersPage} / {totalPages}</span>
              <Button variant="outline" size="icon" className="w-7 h-7" disabled={usersPage >= totalPages} onClick={() => setUsersPage((p) => p + 1)}><ChevronRight className="w-3.5 h-3.5" /></Button>
            </div>
          </div>
        )}

        {/* Edit User Dialog */}
        <Dialog open={!!editUserDialog} onOpenChange={() => setEditUserDialog(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit User</DialogTitle>
              <DialogDescription>{editUserDialog?.email}</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div className="space-y-2">
                <Label>Role</Label>
                <Select value={editRole} onValueChange={setEditRole}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="owner">Owner</SelectItem>
                    <SelectItem value="admin">Admin</SelectItem>
                    <SelectItem value="manager">Manager</SelectItem>
                    <SelectItem value="member">Member</SelectItem>
                    <SelectItem value="guest">Guest</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Credits</Label>
                <Input type="number" value={editCredits} onChange={(e) => setEditCredits(e.target.value)} />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setEditUserDialog(null)}>Cancel</Button>
              <Button onClick={handleUpdateUser}>Save Changes</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete User Confirmation */}
        <AlertDialog open={!!deleteConfirmId} onOpenChange={(open) => { if (!open) setDeleteConfirmId(null); }}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete User</AlertDialogTitle>
              <AlertDialogDescription>
                This will permanently delete this user and all their data (chats, documents, images, agents, etc.). This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                onClick={() => { if (deleteConfirmId) { handleDeleteUser(deleteConfirmId); setDeleteConfirmId(null); } }}
              >
                Delete User
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    );
  };

  // ---------------------------------------------------------------------------
  // Render: Registration Tab
  // ---------------------------------------------------------------------------

  const renderRegistration = () => (
    <div className="space-y-6">
      <motion.div variants={cardVariant} initial="hidden" animate="visible">
        <Card className="border-border/50">
          <CardHeader className="pb-4">
            <CardTitle className="text-sm flex items-center gap-2"><Globe className="w-4 h-4" />Registration Settings</CardTitle>
            <CardDescription className="text-xs">Control who can join the platform and initial setup</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div><p className="text-sm font-medium">Allow new registrations</p><p className="text-xs text-muted-foreground">Let new users sign up for the platform</p></div>
              <Switch checked={settings.registration_enabled !== 'false'} onCheckedChange={() => handleToggle('registration_enabled')} />
            </div>
            <Separator />
            <div className="space-y-2 max-w-xs">
              <Label htmlFor="credits_signup">Credits per new signup</Label>
              <Input id="credits_signup" type="number" placeholder="100" value={settings.credits_per_signup || ''} onChange={(e) => handleFieldChange('credits_per_signup', e.target.value)} />
              <p className="text-[11px] text-muted-foreground">Credits given to each new user on registration</p>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );

  // ---------------------------------------------------------------------------
  // Render: Rate Limiting Tab
  // ---------------------------------------------------------------------------

  const renderRateLimiting = () => (
    <div className="space-y-6">
      <motion.div variants={cardVariant} initial="hidden" animate="visible">
        <Card className="border-border/50">
          <CardHeader className="pb-4">
            <CardTitle className="text-sm flex items-center gap-2"><Gauge className="w-4 h-4" />Rate Limiting</CardTitle>
            <CardDescription className="text-xs">Control request rates to prevent abuse and manage costs</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-2xl">
              <div className="space-y-2">
                <Label htmlFor="rl_chat">Chat (per min)</Label>
                <Input id="rl_chat" type="number" placeholder="20" value={settings.rate_limit_chat || ''} onChange={(e) => handleFieldChange('rate_limit_chat', e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="rl_widget">Widget (per min)</Label>
                <Input id="rl_widget" type="number" placeholder="30" value={settings.rate_limit_widget || ''} onChange={(e) => handleFieldChange('rate_limit_widget', e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="rl_api">API (per min)</Label>
                <Input id="rl_api" type="number" placeholder="60" value={settings.rate_limit_api || ''} onChange={(e) => handleFieldChange('rate_limit_api', e.target.value)} />
              </div>
            </div>
            <p className="text-[11px] text-muted-foreground">Set to 0 to disable rate limiting for that endpoint (not recommended).</p>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );

  // ---------------------------------------------------------------------------
  // Render: Branding Tab
  // ---------------------------------------------------------------------------

  const renderBranding = () => (
    <div className="space-y-6">
      <motion.div variants={cardVariant} initial="hidden" animate="visible">
        <Card className="border-border/50">
          <CardHeader className="pb-4">
            <CardTitle className="text-sm flex items-center gap-2"><Paintbrush className="w-4 h-4" />Platform Branding</CardTitle>
            <CardDescription className="text-xs">Customize the look and feel of your platform</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-lg">
              <div className="space-y-2">
                <Label htmlFor="brand_name">Platform Name</Label>
                <Input id="brand_name" placeholder="BusinessHub AI" value={settings.platform_name || ''} onChange={(e) => handleFieldChange('platform_name', e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="brand_tagline">Tagline</Label>
                <Input id="brand_tagline" placeholder="Build, Manage & Grow with AI" value={settings.platform_tagline || ''} onChange={(e) => handleFieldChange('platform_tagline', e.target.value)} />
              </div>
            </div>
            <div className="space-y-2 max-w-lg">
              <Label htmlFor="brand_logo">Logo URL</Label>
              <Input id="brand_logo" placeholder="https://example.com/logo.png" value={settings.platform_logo || ''} onChange={(e) => handleFieldChange('platform_logo', e.target.value)} />
              <p className="text-[11px] text-muted-foreground">URL to a logo image (PNG, SVG). Leave empty for default.</p>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );

  // ---------------------------------------------------------------------------
  // Render: Email Tab
  // ---------------------------------------------------------------------------

  const renderEmail = () => (
    <div className="space-y-6">
      <motion.div variants={cardVariant} initial="hidden" animate="visible">
        <Card className="border-border/50">
          <CardHeader className="pb-4">
            <CardTitle className="text-sm flex items-center gap-2"><Mail className="w-4 h-4" />Email Configuration</CardTitle>
            <CardDescription className="text-xs">Configure SMTP for transactional emails</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-lg">
              <div className="space-y-2">
                <Label htmlFor="smtp_host">SMTP Host</Label>
                <Input id="smtp_host" placeholder="smtp.gmail.com" value={settings.email_smtp_host || ''} onChange={(e) => handleFieldChange('email_smtp_host', e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="smtp_port">SMTP Port</Label>
                <Input id="smtp_port" type="number" placeholder="587" value={settings.email_smtp_port || ''} onChange={(e) => handleFieldChange('email_smtp_port', e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="smtp_user">SMTP Username</Label>
                <Input id="smtp_user" placeholder="user@gmail.com" value={settings.email_smtp_user || ''} onChange={(e) => handleFieldChange('email_smtp_user', e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="smtp_pass">SMTP Password</Label>
                <Input id="smtp_pass" type="password" placeholder="••••••••"
                  value={smtpPassDirty ? smtpPassInput : ''}
                  onChange={(e) => { setSmtpPassInput(e.target.value); setSmtpPassDirty(true); }}
                />
                {!smtpPassDirty && settings.email_smtp_pass && (
                  <p className="text-[11px] text-muted-foreground">Configured: {settings.email_smtp_pass}</p>
                )}
              </div>
            </div>
            <Separator />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-lg">
              <div className="space-y-2">
                <Label htmlFor="from_name">From Display Name</Label>
                <Input id="from_name" placeholder="BusinessHub AI" value={settings.email_from_name || ''} onChange={(e) => handleFieldChange('email_from_name', e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="from_email">From Email Address</Label>
                <Input id="from_email" placeholder="noreply@yourapp.com" value={settings.email_from_email || ''} onChange={(e) => handleFieldChange('email_from_email', e.target.value)} />
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );

  // ---------------------------------------------------------------------------
  // Render: Security Tab
  // ---------------------------------------------------------------------------

  const renderSecurity = () => (
    <div className="space-y-6">
      <motion.div variants={cardVariant} initial="hidden" animate="visible">
        <Card className="border-border/50">
          <CardHeader className="pb-4">
            <CardTitle className="text-sm flex items-center gap-2"><ShieldCheck className="w-4 h-4" />Security Settings</CardTitle>
            <CardDescription className="text-xs">Configure session management and password policies</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-lg">
              <div className="space-y-2">
                <Label htmlFor="session_ttl">Session Duration (minutes)</Label>
                <Input id="session_ttl" type="number" placeholder="1440" value={settings.security_session_ttl || ''} onChange={(e) => handleFieldChange('security_session_ttl', e.target.value)} />
                <p className="text-[11px] text-muted-foreground">Default: 1440 (24 hours). Set 0 for session-only.</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="min_pwd_len">Min Password Length</Label>
                <Input id="min_pwd_len" type="number" placeholder="8" value={settings.security_password_min_length || ''} onChange={(e) => handleFieldChange('security_password_min_length', e.target.value)} />
              </div>
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <div><p className="text-sm font-medium">Require Email Verification</p><p className="text-xs text-muted-foreground">Users must verify their email before accessing the platform</p></div>
              <Switch checked={settings.security_require_email_verification === 'true'} onCheckedChange={() => handleToggle('security_require_email_verification')} />
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );

  // ---------------------------------------------------------------------------
  // Render: Maintenance Tab
  // ---------------------------------------------------------------------------

  const renderMaintenance = () => {
    const isMaintenance = settings.maintenance_mode === 'true';
    return (
      <div className="space-y-6">
        <motion.div variants={cardVariant} initial="hidden" animate="visible">
          <Card className={isMaintenance ? 'border-amber-500/40 bg-amber-500/5' : 'border-border/50'}>
            <CardHeader className="pb-4">
              <CardTitle className={`text-sm flex items-center gap-2 ${isMaintenance ? 'text-amber-600 dark:text-amber-400' : ''}`}><Wrench className="w-4 h-4" />Maintenance Mode</CardTitle>
              <CardDescription className="text-xs">Temporarily disable access for non-admin users</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {isMaintenance ? <AlertTriangle className="w-5 h-5 text-amber-500" /> : <CheckCircle2 className="w-5 h-5 text-emerald-500" />}
                  <div>
                    <p className="text-sm font-medium">Maintenance Mode</p>
                    <p className="text-xs text-muted-foreground">
                      {isMaintenance ? 'Platform is currently in maintenance mode' : 'Platform is operating normally'}
                    </p>
                  </div>
                </div>
                <Switch checked={isMaintenance} onCheckedChange={() => handleToggle('maintenance_mode')} />
              </div>
              <Separator />
              <div className="space-y-2 max-w-lg">
                <Label htmlFor="maint_msg">Maintenance Message</Label>
                <Input id="maint_msg" placeholder="We are performing scheduled maintenance. Please check back shortly." value={settings.maintenance_message || ''} onChange={(e) => handleFieldChange('maintenance_message', e.target.value)} />
                <p className="text-[11px] text-muted-foreground">Message displayed to non-admin users during maintenance</p>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    );
  };

  // ---------------------------------------------------------------------------
  // Render: Storage Tab
  // ---------------------------------------------------------------------------

  const renderStorage = () => (
    <div className="space-y-6">
      <motion.div variants={cardVariant} initial="hidden" animate="visible">
        <Card className="border-border/50">
          <CardHeader className="pb-4">
            <CardTitle className="text-sm flex items-center gap-2"><HardDrive className="w-4 h-4" />Storage Settings</CardTitle>
            <CardDescription className="text-xs">Configure file upload limits and storage quotas per plan</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-lg">
              <div className="space-y-2">
                <Label htmlFor="max_file_size">Max File Size (MB)</Label>
                <Input id="max_file_size" type="number" placeholder="25" value={settings.storage_max_file_size || ''} onChange={(e) => handleFieldChange('storage_max_file_size', e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="allowed_types">Allowed File Types</Label>
                <Input id="allowed_types" placeholder="pdf,txt,md,csv,json,png,jpg" value={settings.storage_allowed_types || ''} onChange={(e) => handleFieldChange('storage_allowed_types', e.target.value)} />
                <p className="text-[11px] text-muted-foreground">Comma-separated file extensions</p>
              </div>
            </div>
            <Separator />
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Storage Quotas per Plan (MB)</h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-2xl">
              <div className="space-y-2">
                <Label htmlFor="quota_free">Free Plan</Label>
                <Input id="quota_free" type="number" placeholder="1024" value={settings.storage_quota_free || ''} onChange={(e) => handleFieldChange('storage_quota_free', e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="quota_pro">Pro Plan</Label>
                <Input id="quota_pro" type="number" placeholder="51200" value={settings.storage_quota_pro || ''} onChange={(e) => handleFieldChange('storage_quota_pro', e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="quota_business">Business Plan</Label>
                <Input id="quota_business" type="number" placeholder="512000" value={settings.storage_quota_business || ''} onChange={(e) => handleFieldChange('storage_quota_business', e.target.value)} />
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );

  // ---------------------------------------------------------------------------
  // Render: Audit Logs Tab
  // ---------------------------------------------------------------------------

  const renderAuditLogs = () => {
    const totalPages = Math.max(1, Math.ceil(auditTotal / 20));
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground">{auditTotal} total log entries</p>
          <Button variant="outline" size="sm" className="text-xs" onClick={() => setPurgeConfirmDays(90)}>
            <Trash2 className="w-3 h-3 mr-1.5" />Purge Logs Older Than 90 Days
          </Button>
        </div>

        <Card className="border-border/50">
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-[11px]">Time</TableHead>
                    <TableHead className="text-[11px]">User ID</TableHead>
                    <TableHead className="text-[11px]">Action</TableHead>
                    <TableHead className="text-[11px]">Resource</TableHead>
                    <TableHead className="text-[11px]">Status</TableHead>
                    <TableHead className="text-[11px]">IP</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {auditLoading ? (
                    <TableRow><TableCell colSpan={6} className="py-12 text-center"><Loader2 className="w-5 h-5 animate-spin mx-auto text-muted-foreground" /></TableCell></TableRow>
                  ) : auditLogs.length === 0 ? (
                    <TableRow><TableCell colSpan={6} className="py-12 text-center text-xs text-muted-foreground">No audit logs yet</TableCell></TableRow>
                  ) : auditLogs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell className="text-[10px] text-muted-foreground whitespace-nowrap">
                        {new Date(log.createdAt).toLocaleString()}
                      </TableCell>
                      <TableCell className="text-[10px] font-mono max-w-[80px] truncate">{log.userId.slice(0, 8)}...</TableCell>
                      <TableCell><Badge variant="outline" className="text-[10px] font-mono">{log.action}</Badge></TableCell>
                      <TableCell className="text-[10px]">{log.resource}{log.resourceId ? `:${log.resourceId.slice(0, 8)}` : ''}</TableCell>
                      <TableCell>
                        {log.status === 'success' ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5 text-rose-500" />
                        )}
                      </TableCell>
                      <TableCell className="text-[10px] font-mono text-muted-foreground">{log.ip || '-'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        {totalPages > 1 && (
          <div className="flex items-center justify-end gap-1">
            <Button variant="outline" size="icon" className="w-7 h-7" disabled={auditPage <= 1} onClick={() => setAuditPage((p) => p - 1)}><ChevronLeft className="w-3.5 h-3.5" /></Button>
            <span className="text-xs px-2">{auditPage} / {totalPages}</span>
            <Button variant="outline" size="icon" className="w-7 h-7" disabled={auditPage >= totalPages} onClick={() => setAuditPage((p) => p + 1)}><ChevronRight className="w-3.5 h-3.5" /></Button>
          </div>
        )}

        {/* Purge Logs Confirmation */}
        <AlertDialog open={purgeConfirmDays !== null} onOpenChange={(open) => { if (!open) setPurgeConfirmDays(null); }}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Purge Audit Logs</AlertDialogTitle>
              <AlertDialogDescription>
                This will permanently delete all audit log entries older than {purgeConfirmDays} days. This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                onClick={() => { if (purgeConfirmDays !== null) { handlePurgeLogs(purgeConfirmDays); setPurgeConfirmDays(null); } }}
              >
                Purge Logs
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    );
  };

  // ---------------------------------------------------------------------------
  // Tab content router
  // ---------------------------------------------------------------------------

  const renderTabContent = () => {
    // Settings-dependent tabs need settings to be loaded first
    const needsSettings = ['ai-provider', 'registration', 'rate-limiting', 'branding', 'email', 'security', 'maintenance', 'storage'];
    if (needsSettings.includes(activeTab) && settingsLoading) {
      return (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      );
    }
    switch (activeTab) {
      case 'overview': return renderOverview();
      case 'ai-provider': return renderAIProvider();
      case 'users': return renderUsers();
      case 'plans': return <AdminPlanManager />;
      case 'payment-providers': return <PaymentProviderManager />;
      case 'registration': return renderRegistration();
      case 'rate-limiting': return renderRateLimiting();
      case 'branding': return renderBranding();
      case 'email': return renderEmail();
      case 'security': return renderSecurity();
      case 'maintenance': return renderMaintenance();
      case 'storage': return renderStorage();
      case 'audit-logs': return renderAuditLogs();
      default: return null;
    }
  };

  // ---------------------------------------------------------------------------
  // Main Render
  // ---------------------------------------------------------------------------

  return (
    <div className="flex-1 min-h-0 overflow-y-auto">
      <div className="flex flex-col h-full">
        {/* Header */}
        <div className="shrink-0 border-b border-border/50 px-6 py-4 bg-background">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-amber-500/10">
                <ShieldCheck className="w-5 h-5 text-amber-600 dark:text-amber-400" />
              </div>
              <div>
                <h2 className="text-lg font-bold">Platform Administration</h2>
                <p className="text-xs text-muted-foreground">Manage platform settings, users, and system configuration</p>
              </div>
            </div>
            {dirtyFields.size > 0 && (
              <Button onClick={saveSettings} disabled={settingsSaving} className="bg-amber-600 hover:bg-amber-700 text-white">
                {settingsSaving ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving...</> : <><Save className="w-4 h-4 mr-2" />Save Changes ({dirtyFields.size})</>}
              </Button>
            )}
          </div>

          {/* Tabs */}
          <div className="flex gap-1 overflow-x-auto pb-0 -mb-px scrollbar-none">
            {TABS.map((tab) => {
              const TabIcon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-t-lg border-b-2 transition-colors whitespace-nowrap
                    ${isActive
                      ? 'border-amber-500 text-amber-600 dark:text-amber-400 bg-amber-500/5'
                      : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
                    }`}
                >
                  <TabIcon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Tab content */}
        <div className="flex-1 min-h-0 overflow-y-auto p-6">
          <div className="max-w-4xl mx-auto">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.15 }}
              >
                {renderTabContent()}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}

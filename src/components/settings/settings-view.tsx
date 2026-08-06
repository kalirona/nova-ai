'use client';
import { authHeaders } from '@/hooks/use-auth-headers';

import { useEffect, useState, useCallback } from 'react';
import { useAppStore } from '@/lib/store';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { useTheme } from 'next-themes';
import {
  User, Palette, Shield, Bell, Camera, Download, Trash2,
  Keyboard, Languages, Save, Moon, Sun, AlertTriangle, Link2,
  ExternalLink, Loader2, Cpu, ArrowRight, Users, UserPlus, Mail, X, Clock,
  Plug, Eye, EyeOff, CheckCircle2, XCircle, RefreshCw, Pencil, Plus, TrashIcon,
  Zap, Globe, ChevronDown, Info,
} from 'lucide-react';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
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
import { ScrollArea } from '@/components/ui/scroll-area';
import { motion, AnimatePresence } from 'framer-motion';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------
const LANGUAGES = [
  { value: 'en', label: 'English' },
  { value: 'es', label: 'Spanish' },
  { value: 'fr', label: 'French' },
  { value: 'de', label: 'German' },
  { value: 'ja', label: 'Japanese' },
  { value: 'zh', label: 'Chinese' },
];

const KEYBOARD_SHORTCUTS = [
  { keys: '⌘K', description: 'Command Palette' },
  { keys: '⌘N', description: 'New Chat' },
  { keys: '⌘B', description: 'Toggle Sidebar' },
];

const PROVIDER_OPTIONS = [
  { value: 'openai', label: 'OpenAI', color: '#10a37f', defaultUrl: 'https://api.openai.com/v1' },
  { value: 'anthropic', label: 'Anthropic', color: '#d4a574', defaultUrl: 'https://api.anthropic.com/v1' },
  { value: 'google', label: 'Google Gemini', color: '#4285f4', defaultUrl: 'https://generativelanguage.googleapis.com/v1beta' },
  { value: 'ollama', label: 'Ollama (Local)', color: '#f97316', defaultUrl: 'http://localhost:11434' },
  { value: 'openrouter', label: 'OpenRouter', color: '#8b5cf6', defaultUrl: 'https://openrouter.ai/api/v1' },
  { value: 'custom', label: 'Custom (OpenAI-compatible)', color: '#64748b', defaultUrl: '' },
];

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
type SettingsTab = 'profile' | 'appearance' | 'notifications' | 'ai-providers' | 'team' | 'security';

interface AiProviderRecord {
  id: string;
  name: string;
  provider: string;
  apiKey: string;
  baseUrl: string;
  selectedModel: string;
  isActive: boolean;
  models: string;
  createdAt: string;
}

interface TeamMember {
  id: string;
  role: string;
  joinedAt: string;
  user: { id: string; email: string; name: string | null; image: string | null; role: string; createdAt: string };
}

interface PendingInvite {
  id: string;
  email: string;
  role: string;
  expiresAt: string;
  createdAt: string;
  inviter: { id: string; name: string | null; email: string };
}

// ---------------------------------------------------------------------------
// Sub-tab definitions
// ---------------------------------------------------------------------------
const SETTINGS_TABS: Array<{ id: SettingsTab; label: string; icon: React.ElementType }> = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'ai-providers', label: 'AI Providers', icon: Plug },
  { id: 'appearance', label: 'Appearance', icon: Palette },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'team', label: 'Team', icon: Users },
  { id: 'security', label: 'Security', icon: Shield },
];

// ---------------------------------------------------------------------------
// Main Component
// ---------------------------------------------------------------------------
export function SettingsView() {
  const { user, setUser, workspace, setView, setWorkspace, memberRole } = useAppStore();
  const { theme, setTheme } = useTheme();

  // Tab state
  const [activeTab, setActiveTab] = useState<SettingsTab>('profile');

  // Profile state
  const [name, setName] = useState(user?.name || '');
  const [saving, setSaving] = useState(false);
  const [autoSave, setAutoSave] = useState(true);
  const [language, setLanguage] = useState('en');

  // Notification state
  const [emailNotifs, setEmailNotifs] = useState(true);
  const [pushNotifs, setPushNotifs] = useState(false);
  const [weeklyDigest, setWeeklyDigest] = useState(false);
  const [marketingEmails, setMarketingEmails] = useState(false);

  // Security state
  const [deleting, setDeleting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [resetting, setResetting] = useState(false);

  // Team state
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [invites, setInvites] = useState<PendingInvite[]>([]);
  const [membersLoading, setMembersLoading] = useState(true);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('member');
  const [inviting, setInviting] = useState(false);
  const [removingMember, setRemovingMember] = useState<string | null>(null);
  const [revokingInvite, setRevokingInvite] = useState<string | null>(null);

  // AI Provider state
  const [providers, setProviders] = useState<AiProviderRecord[]>([]);
  const [providersLoading, setProvidersLoading] = useState(true);
  const [showAddProvider, setShowAddProvider] = useState(false);
  const [editingProviderId, setEditingProviderId] = useState<string | null>(null);
  // New provider form
  const [newProviderName, setNewProviderName] = useState('');
  const [newProviderType, setNewProviderType] = useState('openai');
  const [newApiKey, setNewApiKey] = useState('');
  const [newBaseUrl, setNewBaseUrl] = useState('');
  const [newSelectedModel, setNewSelectedModel] = useState('');
  const [fetchedModels, setFetchedModels] = useState<string[]>([]);
  const [testingConnection, setTestingConnection] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string; latency?: number } | null>(null);
  const [savingProvider, setSavingProvider] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);

  const canManageTeam = memberRole === 'owner' || memberRole === 'admin' || memberRole === 'manager';
  const canRevoke = memberRole === 'owner' || memberRole === 'admin';

  // Profile completion
  const profileCompletion = (() => {
    let score = 0;
    if (name.trim()) score += 25;
    if (user?.email) score += 25;
    if (user?.image) score += 25;
    if (workspace?.name) score += 25;
    return score;
  })();
  const MAX_NAME_LENGTH = 50;
  const nameCharCount = name.length;
  const nameOverLimit = nameCharCount > MAX_NAME_LENGTH;

  // ------------------------------------------------------------------------
  // Data fetching
  // ------------------------------------------------------------------------
  const fetchTeamData = useCallback(() => {
    setMembersLoading(true);
    Promise.all([
      fetch('/api/workspaces/members', { headers: authHeaders() }).then((r) => r.ok ? r.json() : []).catch(() => []),
      fetch('/api/workspaces/invites', { headers: authHeaders() }).then((r) => r.ok ? r.json() : { invites: [] }).catch(() => ({ invites: [] })),
    ]).then(([membersData, invitesData]) => {
      setMembers(membersData?.members || []);
      setInvites(invitesData?.invites || []);
      setMembersLoading(false);
    });
  }, []);

  const fetchProviders = useCallback(() => {
    setProvidersLoading(true);
    fetch('/api/settings/ai-providers', { headers: authHeaders() })
      .then((r) => r.json())
      .then((data) => {
        setProviders(data.providers || []);
        setProvidersLoading(false);
      })
      .catch(() => {
        setProviders([]);
        setProvidersLoading(false);
      });
  }, []);

  useEffect(() => { fetchTeamData(); }, [fetchTeamData]);
  useEffect(() => { fetchProviders(); }, [fetchProviders]);

  // When provider type changes, auto-fill base URL
  useEffect(() => {
    const opt = PROVIDER_OPTIONS.find((p) => p.value === newProviderType);
    if (opt) setNewBaseUrl(opt.defaultUrl);
    setFetchedModels([]);
    setTestResult(null);
  }, [newProviderType]);

  // ------------------------------------------------------------------------
  // Handlers
  // ------------------------------------------------------------------------
  const save = useCallback(async () => {
    if (nameOverLimit) { toast.error('Display name exceeds 50 characters'); return; }
    setSaving(true);
    try {
      const res = await fetch('/api/settings', { method: 'PUT', headers: authHeaders(), body: JSON.stringify({ name }) });
      if (res.ok) {
        const updated = await res.json();
        setUser({ ...user!, name: updated.name });
        toast.success('Profile updated!');
      }
    } catch { toast.error('Failed to save'); } finally { setSaving(false); }
  }, [name, nameOverLimit, user, setUser]);

  useEffect(() => {
    if (autoSave && user && name !== user.name && name.length > 0 && name.length <= MAX_NAME_LENGTH) {
      const timer = setTimeout(() => save(), 1500);
      return () => clearTimeout(timer);
    }
  }, [name, autoSave, user, save]);

  const handleExportData = async () => {
    setExporting(true);
    try {
      const res = await fetch('/api/user/export', { headers: authHeaders() });
      if (res.ok) {
        const data = await res.json();
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a'); a.href = url; a.download = 'bh-data-export.json';
        document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
        toast.success('Data exported successfully!');
      } else { toast.error('Failed to export data'); }
    } catch { toast.error('Failed to export data'); } finally { setExporting(false); }
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    try {
      const res = await fetch('/api/user/delete', { method: 'DELETE', headers: authHeaders() });
      if (res.ok) { localStorage.removeItem('bh_token'); setUser(null); setWorkspace(null); setView('auth'); toast.success('Account deleted'); }
      else { toast.error('Failed to delete account'); }
    } catch { toast.error('Failed to delete account'); } finally { setDeleting(false); }
  };

  const handleInvite = async () => {
    if (!inviteEmail.trim()) { toast.error('Please enter an email address'); return; }
    setInviting(true);
    try {
      const res = await fetch('/api/workspaces/invites', { method: 'POST', headers: authHeaders(), body: JSON.stringify({ email: inviteEmail, role: inviteRole }) });
      const data = await res.json();
      if (!res.ok) { toast.error(data.error || 'Failed to send invite'); return; }
      toast.success(`Invitation sent to ${inviteEmail}`); setInviteEmail(''); setInviteRole('member'); fetchTeamData();
    } catch { toast.error('Failed to send invite'); } finally { setInviting(false); }
  };

  const handleRemoveMember = async (memberId: string, memberName: string) => {
    setRemovingMember(memberId);
    try {
      const res = await fetch(`/api/workspaces/members/${memberId}`, { method: 'DELETE', headers: authHeaders() });
      const data = await res.json();
      if (!res.ok) { toast.error(data.error || 'Failed to remove member'); return; }
      toast.success(`${memberName} has been removed`); fetchTeamData();
    } catch { toast.error('Failed to remove member'); } finally { setRemovingMember(null); }
  };

  const handleRevokeInvite = async (inviteId: string, email: string) => {
    setRevokingInvite(inviteId);
    try {
      const res = await fetch('/api/workspaces/invites', { method: 'DELETE', headers: authHeaders(), body: JSON.stringify({ inviteId }) });
      const data = await res.json();
      if (!res.ok) { toast.error(data.error || 'Failed to revoke invite'); return; }
      toast.success(`Invitation to ${email} has been revoked`); fetchTeamData();
    } catch { toast.error('Failed to revoke invite'); } finally { setRevokingInvite(null); }
  };

  // AI Provider handlers
  const handleTestConnection = async () => {
    if (!newApiKey.trim()) { toast.error('Please enter an API key'); return; }
    setTestingConnection(true);
    setTestResult(null);
    setFetchedModels([]);
    try {
      const res = await fetch('/api/settings/ai-providers/test', {
        method: 'POST',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider: newProviderType, apiKey: newApiKey, baseUrl: newBaseUrl }),
      });
      const data = await res.json();
      if (data.success) {
        setTestResult({ success: true, message: `Connected! Found ${data.models.length} models`, latency: data.latency });
        setFetchedModels(data.models || []);
        if (data.models?.length > 0 && !newSelectedModel) {
          setNewSelectedModel(data.models[0]);
        }
      } else {
        setTestResult({ success: false, message: data.error || 'Connection failed' });
      }
    } catch {
      setTestResult({ success: false, message: 'Network error — could not reach the provider' });
    } finally { setTestingConnection(false); }
  };

  const handleSaveProvider = async () => {
    if (!newProviderName.trim()) { toast.error('Please enter a provider name'); return; }
    if (!newApiKey.trim()) { toast.error('Please enter an API key'); return; }
    setSavingProvider(true);
    try {
      const body: Record<string, string> = {
        name: newProviderName,
        provider: newProviderType,
        apiKey: newApiKey,
        baseUrl: newBaseUrl,
        selectedModel: newSelectedModel,
      };
      const res = await fetch('/api/settings/ai-providers', {
        method: 'POST',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) { toast.error(data.error || 'Failed to save provider'); return; }
      toast.success('Provider saved!');
      resetProviderForm();
      fetchProviders();
    } catch { toast.error('Failed to save provider'); } finally { setSavingProvider(false); }
  };

  const handleSetProvider = async (providerId: string) => {
    try {
      await fetch('/api/settings/ai-providers', {
        method: 'PUT',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: providerId, isActive: true }),
      });
      setProviders((prev) => prev.map((p) => ({ ...p, isActive: p.id === providerId })));
      toast.success('Active provider updated');
    } catch { toast.error('Failed to update provider'); }
  };

  const handleDeleteProvider = async (providerId: string, providerName: string) => {
    try {
      const res = await fetch('/api/settings/ai-providers', {
        method: 'DELETE',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: providerId }),
      });
      if (!res.ok) { toast.error('Failed to delete provider'); return; }
      toast.success(`${providerName} deleted`);
      fetchProviders();
    } catch { toast.error('Failed to delete provider'); }
  };

  const resetProviderForm = () => {
    setNewProviderName('');
    setNewProviderType('openai');
    setNewApiKey('');
    setNewBaseUrl(PROVIDER_OPTIONS[0].defaultUrl);
    setNewSelectedModel('');
    setFetchedModels([]);
    setTestResult(null);
    setShowAddProvider(false);
  };

  // ------------------------------------------------------------------------
  // Tab content renderers
  // ------------------------------------------------------------------------
  const renderProfileTab = () => (
    <div className="space-y-6">
      {/* Profile Completion */}
      <Card className="border-border/50">
        <CardHeader className="pb-4">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <User className="w-4 h-4 text-bh" />Profile
          </CardTitle>
          <CardDescription className="text-xs">Manage your account information</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex items-center gap-4">
            <div className="relative w-16 h-16 shrink-0">
              <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64">
                <circle cx="32" cy="32" r="28" fill="none" stroke="currentColor" strokeWidth="4" className="text-muted/30" />
                <circle cx="32" cy="32" r="28" fill="none" strokeWidth="4" strokeLinecap="round" stroke="var(--bh)" strokeDasharray={`${2 * Math.PI * 28}`} strokeDashoffset={`${2 * Math.PI * 28 * (1 - profileCompletion / 100)}`} className="transition-all duration-500" />
              </svg>
              <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-bh">{profileCompletion}%</span>
            </div>
            <div>
              <p className="text-sm font-medium">Profile Completion</p>
              <p className="text-xs text-muted-foreground">Complete your profile to unlock all features</p>
            </div>
          </div>
          <Separator />
          <div className="flex items-center gap-4">
            <button onClick={() => toast.info('Avatar upload coming soon!')} className="relative group cursor-pointer" aria-label="Change avatar">
              <Avatar className="w-16 h-16"><AvatarFallback className="text-lg bg-bh/10 text-bh font-medium">{user?.name?.slice(0, 2)?.toUpperCase() || 'U'}</AvatarFallback></Avatar>
              <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity"><Camera className="w-5 h-5 text-white" /></div>
            </button>
            <div className="flex-1">
              <p className="font-medium">{user?.name}</p>
              <p className="text-sm text-muted-foreground">{user?.email}</p>
              <Badge variant="outline" className="text-[10px] mt-1 capitalize">{user?.role || 'member'}</Badge>
            </div>
          </div>
          <Separator />
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="displayName">Display Name</Label>
              <span className={`text-[11px] ${nameOverLimit ? 'text-destructive font-medium' : 'text-muted-foreground'}`}>{nameCharCount}/{MAX_NAME_LENGTH}</span>
            </div>
            <Input id="displayName" value={name} onChange={(e) => { if (e.target.value.length <= MAX_NAME_LENGTH) setName(e.target.value); }} maxLength={MAX_NAME_LENGTH} className={nameOverLimit ? 'border-destructive focus-visible:ring-destructive' : ''} />
          </div>
          <div className="space-y-2">
            <Label>Email</Label>
            <Input value={user?.email || ''} disabled />
          </div>
          <div className="space-y-2">
            <Label className="flex items-center gap-1.5"><Languages className="w-3.5 h-3.5" />Language</Label>
            <Select value={language} onValueChange={setLanguage}>
              <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
              <SelectContent>{LANGUAGES.map((lang) => (<SelectItem key={lang.value} value={lang.value}>{lang.label}</SelectItem>))}</SelectContent>
            </Select>
          </div>
          <div className="flex items-center justify-between py-1">
            <div><p className="text-sm font-medium">Auto-save</p><p className="text-xs text-muted-foreground">Automatically save changes as you type</p></div>
            <Switch checked={autoSave} onCheckedChange={setAutoSave} />
          </div>
          {!autoSave && <Button onClick={save} disabled={saving || nameOverLimit} className="bg-bh hover:bg-bh/90 text-bh-foreground">{saving ? 'Saving...' : 'Save Changes'}</Button>}
          {autoSave && <p className="text-xs text-muted-foreground flex items-center gap-1"><Save className="w-3 h-3" />Changes are saved automatically</p>}
        </CardContent>
      </Card>

      {/* Workspace Info */}
      <Card className="border-border/50">
        <CardHeader className="pb-4">
          <CardTitle className="text-sm font-semibold flex items-center gap-2"><Shield className="w-4 h-4 text-bh" />Workspace</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex justify-between"><span className="text-sm">Workspace</span><span className="text-sm text-muted-foreground">{workspace?.name}</span></div>
          <div className="flex justify-between"><span className="text-sm">Plan</span><Badge variant="outline" className="capitalize">{workspace?.plan || 'free'}</Badge></div>
          <div className="flex justify-between"><span className="text-sm">Member since</span><span className="text-sm text-muted-foreground">{user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'N/A'}</span></div>
        </CardContent>
      </Card>

      {/* Connected Accounts */}
      <Card className="border-border/50">
        <CardHeader className="pb-4">
          <CardTitle className="text-sm font-semibold flex items-center gap-2"><Link2 className="w-4 h-4 text-bh" />Connected Accounts</CardTitle>
          <CardDescription className="text-xs">Manage your third-party integrations</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {['Google', 'GitHub', 'Slack'].map((account) => (
            <div key={account} className="flex items-center justify-between">
              <span className="text-sm font-medium">{account}</span>
              <Button variant="outline" size="sm" className="text-xs" onClick={() => toast.info('Coming soon!')}>Connect</Button>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );

  const renderAiProvidersTab = () => {
    const activeProvider = providers.find((p) => p.isActive);
    return (
      <div className="space-y-6">
        {/* Active Provider Indicator */}
        {activeProvider && (
          <div className="flex items-center gap-3 p-4 rounded-xl bg-emerald-500/5 border border-emerald-500/20">
            <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center shrink-0">
              <Zap className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium">Active: {activeProvider.name}</p>
              <p className="text-xs text-muted-foreground truncate">{activeProvider.provider} · {activeProvider.selectedModel || 'No model selected'} · {activeProvider.baseUrl}</p>
            </div>
            <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-0 text-[10px]">Active</Badge>
          </div>
        )}

        {/* Provider List */}
        <Card className="border-border/50">
          <CardHeader className="pb-4">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-sm font-semibold flex items-center gap-2"><Plug className="w-4 h-4 text-bh" />Configured Providers</CardTitle>
                <CardDescription className="text-xs mt-1">Manage your AI provider connections</CardDescription>
              </div>
              <Button size="sm" className="bg-bh hover:bg-bh/90 text-bh-foreground h-8 text-xs gap-1.5" onClick={() => { resetProviderForm(); setShowAddProvider(true); }}>
                <Plus className="w-3.5 h-3.5" />Add Provider
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {providersLoading ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground py-8 justify-center"><Loader2 className="w-4 h-4 animate-spin" />Loading providers...</div>
            ) : providers.length === 0 && !showAddProvider ? (
              <div className="text-center py-10">
                <div className="w-12 h-12 rounded-xl bg-muted/50 flex items-center justify-center mx-auto mb-3"><Plug className="w-6 h-6 text-muted-foreground" /></div>
                <p className="text-sm font-medium mb-1">No providers configured</p>
                <p className="text-xs text-muted-foreground mb-4">Add an AI provider to start using custom models</p>
                <Button size="sm" className="bg-bh hover:bg-bh/90 text-bh-foreground h-8 text-xs" onClick={() => setShowAddProvider(true)}><Plus className="w-3.5 h-3.5 mr-1.5" />Add Your First Provider</Button>
              </div>
            ) : (
              <div className="space-y-3">
                {providers.map((prov) => {
                  const provOpt = PROVIDER_OPTIONS.find((o) => o.value === prov.provider);
                  return (
                    <div key={prov.id} className={`flex items-center gap-4 p-4 rounded-xl border transition-colors ${prov.isActive ? 'border-emerald-500/30 bg-emerald-500/[0.03]' : 'border-border/50 hover:bg-muted/30'}`}>
                      <div className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0" style={{ backgroundColor: `${provOpt?.color}15` }}>
                        <Globe className="w-5 h-5" style={{ color: provOpt?.color || '#64748b' }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium truncate">{prov.name}</p>
                          {prov.isActive && <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-0 text-[9px] px-1.5 py-0 h-4">Active</Badge>}
                        </div>
                        <p className="text-xs text-muted-foreground truncate mt-0.5">{provOpt?.label || prov.provider} · {prov.selectedModel || 'No model'} · {prov.apiKey}</p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {!prov.isActive && (
                          <Button variant="ghost" size="sm" className="h-8 text-xs text-muted-foreground hover:text-foreground" onClick={() => handleSetProvider(prov.id)}>
                            <CheckCircle2 className="w-3.5 h-3.5 mr-1" />Set Active
                          </Button>
                        )}
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive" onClick={() => handleDeleteProvider(prov.id, prov.name)}>
                          <TrashIcon className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Add / Edit Provider Form */}
        <AnimatePresence>
          {showAddProvider && (
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }}>
              <Card className="border-bh/20 bg-bh/[0.02]">
                <CardHeader className="pb-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-sm font-semibold flex items-center gap-2"><Plus className="w-4 h-4 text-bh" />Add New Provider</CardTitle>
                      <CardDescription className="text-xs mt-1">Configure your AI provider connection</CardDescription>
                    </div>
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={resetProviderForm}><X className="w-4 h-4" /></Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-5">
                  {/* Step 1: Provider Name & Type */}
                  <div className="space-y-4">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">1. Provider Details</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="providerName">Display Name</Label>
                        <Input id="providerName" placeholder="e.g. My OpenAI" value={newProviderName} onChange={(e) => setNewProviderName(e.target.value)} />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="providerType">Provider</Label>
                        <Select value={newProviderType} onValueChange={setNewProviderType}>
                          <SelectTrigger id="providerType"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {PROVIDER_OPTIONS.map((opt) => (
                              <SelectItem key={opt.value} value={opt.value}>
                                <span className="flex items-center gap-2">
                                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: opt.color }} />
                                  {opt.label}
                                </span>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>

                  <Separator />

                  {/* Step 2: API Key & Base URL */}
                  <div className="space-y-4">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">2. Credentials</p>
                    <div className="space-y-2">
                      <Label htmlFor="apiKey">API Key</Label>
                      <div className="relative">
                        <Input id="apiKey" type={showApiKey ? 'text' : 'password'} placeholder="sk-..." value={newApiKey} onChange={(e) => setNewApiKey(e.target.value)} className="pr-10" />
                        <button type="button" onClick={() => setShowApiKey(!showApiKey)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors">
                          {showApiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="baseUrl">Base URL</Label>
                      <Input id="baseUrl" placeholder="https://api.openai.com/v1" value={newBaseUrl} onChange={(e) => setNewBaseUrl(e.target.value)} />
                      <p className="text-[11px] text-muted-foreground">Leave default for standard endpoints, or enter a custom URL for self-hosted/proxy setups</p>
                    </div>
                  </div>

                  <Separator />

                  {/* Step 3: Test Connection */}
                  <div className="space-y-4">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">3. Test Connection</p>
                    <div className="flex items-center gap-3">
                      <Button variant="outline" size="sm" className="h-9 text-xs gap-2" onClick={handleTestConnection} disabled={testingConnection || !newApiKey.trim()}>
                        {testingConnection ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                        {testingConnection ? 'Testing...' : 'Test Connection'}
                      </Button>
                      {testResult && (
                        <div className={`flex items-center gap-1.5 text-xs ${testResult.success ? 'text-emerald-600 dark:text-emerald-400' : 'text-destructive'}`}>
                          {testResult.success ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                          <span>{testResult.message}</span>
                          {testResult.latency && <span className="text-muted-foreground">({testResult.latency}ms)</span>}
                        </div>
                      )}
                    </div>
                    {testResult && !testResult.success && (
                      <div className="flex items-start gap-2 p-3 rounded-lg bg-destructive/5 border border-destructive/20">
                        <Info className="w-4 h-4 text-destructive mt-0.5 shrink-0" />
                        <p className="text-xs text-muted-foreground">Check your API key and base URL. For Ollama, make sure the server is running locally.</p>
                      </div>
                    )}
                  </div>

                  <Separator />

                  {/* Step 4: Select Model */}
                  <div className="space-y-4">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">4. Select Model</p>
                    {fetchedModels.length > 0 ? (
                      <div className="space-y-2">
                        <Select value={newSelectedModel} onValueChange={setNewSelectedModel}>
                          <SelectTrigger className="w-full"><SelectValue placeholder="Choose a model..." /></SelectTrigger>
                          <SelectContent className="max-h-64">
                            {fetchedModels.map((model) => (
                              <SelectItem key={model} value={model}>
                                <span className="font-mono text-xs">{model}</span>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <p className="text-[11px] text-muted-foreground">{fetchedModels.length} models available from this provider</p>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 p-4 rounded-lg bg-muted/30 border border-dashed border-border">
                        <Info className="w-4 h-4 text-muted-foreground shrink-0" />
                        <p className="text-xs text-muted-foreground">Test the connection first to fetch available models</p>
                      </div>
                    )}
                  </div>

                  <Separator />

                  {/* Save */}
                  <div className="flex items-center justify-end gap-3 pt-1">
                    <Button variant="outline" size="sm" onClick={resetProviderForm}>Cancel</Button>
                    <Button size="sm" className="bg-bh hover:bg-bh/90 text-bh-foreground gap-1.5" onClick={handleSaveProvider} disabled={savingProvider || !newProviderName.trim() || !newApiKey.trim()}>
                      {savingProvider ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                      {savingProvider ? 'Saving...' : 'Save Provider'}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Help */}
        <div className="flex items-center gap-2 p-3 rounded-lg bg-muted/30 text-xs text-muted-foreground">
          <Info className="w-4 h-4 shrink-0" />
          <p>The active provider is used for AI Chat, AI Employees, Research, and all AI-powered features. You can switch between providers anytime.</p>
        </div>
      </div>
    );
  };

  const renderAppearanceTab = () => (
    <div className="space-y-6">
      <Card className="border-border/50">
        <CardHeader className="pb-4">
          <CardTitle className="text-sm font-semibold flex items-center gap-2"><Palette className="w-4 h-4 text-bh" />Theme</CardTitle>
          <CardDescription className="text-xs">Customize the look and feel</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Color Mode</Label>
            <div className="grid grid-cols-3 gap-3">
              {(['light', 'dark', 'system'] as const).map((t) => (
                <button key={t} onClick={() => setTheme(t)} className={`flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all cursor-pointer ${theme === t ? 'border-bh bg-bh/5' : 'border-border/50 hover:border-border'}`}>
                  <div className={`w-10 h-10 rounded-lg border ${t === 'light' ? 'bg-white border-gray-200' : t === 'dark' ? 'bg-gray-900 border-gray-700' : 'bg-gradient-to-br from-white to-gray-900 border-gray-400'}`}>
                    <div className="w-full h-full rounded-lg flex items-center justify-center">{t === 'light' ? <Sun className="w-4 h-4 text-amber-500" /> : t === 'dark' ? <Moon className="w-4 h-4 text-blue-400" /> : <div className="w-4 h-4 rounded-full bg-gradient-to-br from-amber-400 to-blue-400" />}</div>
                  </div>
                  <span className="text-xs font-medium capitalize">{t}</span>
                  {theme === t && <CheckCircle2 className="w-3.5 h-3.5 text-bh" />}
                </button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
      <Card className="border-border/50">
        <CardHeader className="pb-4">
          <CardTitle className="text-sm font-semibold flex items-center gap-2"><Keyboard className="w-4 h-4 text-bh" />Keyboard Shortcuts</CardTitle>
          <CardDescription className="text-xs">Quick actions to navigate faster</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-1">
            {KEYBOARD_SHORTCUTS.map((s) => (
              <div key={s.keys} className="flex items-center justify-between py-2.5">
                <span className="text-sm text-muted-foreground">{s.description}</span>
                <kbd className="inline-flex items-center px-2.5 py-1 rounded-md border border-border bg-muted/50 text-[11px] font-mono font-medium text-foreground">{s.keys}</kbd>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );

  const renderNotificationsTab = () => (
    <Card className="border-border/50">
      <CardHeader className="pb-4">
        <CardTitle className="text-sm font-semibold flex items-center gap-2"><Bell className="w-4 h-4 text-bh" />Notification Preferences</CardTitle>
        <CardDescription className="text-xs">Choose how you want to be notified</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {[
          { label: 'Email Notifications', desc: 'Receive important updates via email', value: emailNotifs, setter: setEmailNotifs },
          { label: 'Push Notifications', desc: 'Get real-time browser notifications', value: pushNotifs, setter: setPushNotifs },
          { label: 'Weekly Digest', desc: 'Receive a weekly summary of your activity', value: weeklyDigest, setter: setWeeklyDigest },
          { label: 'Marketing Emails', desc: 'Stay updated on new features and offers', value: marketingEmails, setter: setMarketingEmails },
        ].map((item) => (
          <div key={item.label} className="flex items-center justify-between py-1">
            <div><p className="text-sm font-medium">{item.label}</p><p className="text-xs text-muted-foreground">{item.desc}</p></div>
            <Switch checked={item.value} onCheckedChange={item.setter} />
          </div>
        ))}
      </CardContent>
    </Card>
  );

  const renderTeamTab = () => (
    <Card className="border-border/50">
      <CardHeader className="pb-4">
        <CardTitle className="text-sm font-semibold flex items-center gap-2"><Users className="w-4 h-4 text-bh" />Team</CardTitle>
        <CardDescription className="text-xs">Manage workspace members and invitations</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {canManageTeam && (
          <div className="space-y-3">
            <p className="text-sm font-medium">Invite a Member</p>
            <div className="flex flex-col sm:flex-row gap-2">
              <Input type="email" placeholder="email@example.com" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleInvite()} className="flex-1" />
              <Select value={inviteRole} onValueChange={setInviteRole}>
                <SelectTrigger className="w-full sm:w-36"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="member">Member</SelectItem>
                  <SelectItem value="guest">Guest</SelectItem>
                  {(memberRole === 'owner' || memberRole === 'admin') && <SelectItem value="manager">Manager</SelectItem>}
                </SelectContent>
              </Select>
              <Button onClick={handleInvite} disabled={inviting || !inviteEmail.trim()} className="bg-bh hover:bg-bh/90 text-bh-foreground whitespace-nowrap" size="sm">
                {inviting ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4 mr-1.5" />}{inviting ? 'Sending...' : 'Send Invite'}
              </Button>
            </div>
          </div>
        )}
        <Separator />
        <div className="space-y-3">
          <p className="text-sm font-medium">Current Members ({members.length})</p>
          {membersLoading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground py-4 justify-center"><Loader2 className="w-4 h-4 animate-spin" />Loading...</div>
          ) : members.length === 0 ? (
            <p className="text-sm text-muted-foreground py-2">No members found</p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {members.map((m) => {
                const isSelf = m.user.id === user?.id;
                const canRemove = (canRevoke || canManageTeam) && !isSelf && m.role !== 'owner';
                return (
                  <div key={m.id} className="flex items-center gap-3 py-2.5 px-3 rounded-lg hover:bg-muted/50 transition-colors">
                    <Avatar className="w-8 h-8"><AvatarFallback className="text-xs bg-bh/10 text-bh font-medium">{(m.user.name || m.user.email).slice(0, 2).toUpperCase()}</AvatarFallback></Avatar>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{m.user.name || 'Unnamed User'}{isSelf && <span className="text-muted-foreground font-normal"> (you)</span>}</p>
                      <p className="text-xs text-muted-foreground truncate">{m.user.email}</p>
                    </div>
                    <Badge variant="outline" className="text-[10px] capitalize shrink-0">{m.role}</Badge>
                    {canRemove && <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-destructive h-7 w-7 p-0 shrink-0" onClick={() => handleRemoveMember(m.id, m.user.name || m.user.email)} disabled={removingMember === m.id}>{removingMember === m.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <X className="w-3.5 h-3.5" />}</Button>}
                  </div>
                );
              })}
            </div>
          )}
        </div>
        {canManageTeam && (
          <>
            <Separator />
            <div className="space-y-3">
              <p className="text-sm font-medium">Pending Invitations ({invites.length})</p>
              {invites.length === 0 ? <p className="text-sm text-muted-foreground py-2">No pending invitations</p> : (
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {invites.map((inv) => (
                    <div key={inv.id} className="flex items-center gap-3 py-2.5 px-3 rounded-lg hover:bg-muted/50 transition-colors">
                      <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center shrink-0"><Mail className="w-4 h-4 text-muted-foreground" /></div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{inv.email}</p>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground"><Clock className="w-3 h-3" /><span>Expires {new Date(inv.expiresAt).toLocaleDateString()}</span></div>
                      </div>
                      <Badge variant="outline" className="text-[10px] capitalize shrink-0">{inv.role}</Badge>
                      {canRevoke && <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-destructive h-7 w-7 p-0 shrink-0" onClick={() => handleRevokeInvite(inv.id, inv.email)} disabled={revokingInvite === inv.id}>{revokingInvite === inv.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}</Button>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );

  const renderSecurityTab = () => (
    <div className="space-y-6">
      <Card className="border-destructive/30 bg-destructive/[0.02]">
        <CardHeader className="pb-4">
          <CardTitle className="text-sm font-semibold flex items-center gap-2 text-destructive"><AlertTriangle className="w-4 h-4" />Danger Zone</CardTitle>
          <CardDescription className="text-xs">Irreversible and destructive actions</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex items-center justify-between">
            <div><p className="text-sm font-medium">Export Data</p><p className="text-xs text-muted-foreground">Download all your data as a JSON file</p></div>
            <Button variant="outline" size="sm" className="text-xs" onClick={handleExportData} disabled={exporting}>{exporting ? <><span className="w-3 h-3 border-2 border-current border-t-transparent rounded-full animate-spin mr-1.5" />Exporting...</> : <><Download className="w-3.5 h-3.5 mr-1.5" />Export</>}</Button>
          </div>
          <Separator className="bg-destructive/20" />
          <div className="flex items-center justify-between">
            <div><p className="text-sm font-medium text-destructive">Reset All Data</p><p className="text-xs text-muted-foreground">This will reset your account to its initial state</p></div>
            <Button variant="outline" size="sm" className="text-xs border-destructive/30 text-destructive hover:bg-destructive/10" onClick={() => { if (!window.confirm('Are you sure? This will clear all local data.')) return; localStorage.clear(); useAppStore.getState().reset(); toast.success('All data has been reset'); }} disabled={resetting}>Reset</Button>
          </div>
          <Separator className="bg-destructive/20" />
          <div className="flex items-center justify-between">
            <div><p className="text-sm font-medium text-destructive">Delete Account</p><p className="text-xs text-muted-foreground">Permanently delete your account and all data</p></div>
            <AlertDialog>
              <AlertDialogTrigger asChild><Button variant="destructive" size="sm" className="text-xs" disabled={deleting}><Trash2 className="w-3.5 h-3.5 mr-1.5" />Delete</Button></AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                  <AlertDialogDescription>This action cannot be undone. This will permanently delete your account and remove all your data from our servers.</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={handleDeleteAccount} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">{deleting ? 'Deleting...' : 'Yes, delete my account'}</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </CardContent>
      </Card>
    </div>
  );

  // ------------------------------------------------------------------------
  // Main render with sub-tabs
  // ------------------------------------------------------------------------
  return (
    <div className="flex-1 min-h-0 flex flex-col">
      {/* Sub-tabs navigation */}
      <div className="shrink-0 border-b border-border bg-background/80 backdrop-blur-sm">
        <div className="px-6">
          <nav className="flex items-center gap-1 -mb-px overflow-x-auto" role="tablist">
            {SETTINGS_TABS.map((tab) => {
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
        <div className="p-6 max-w-3xl mx-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.15 }}
            >
              {activeTab === 'profile' && renderProfileTab()}
              {activeTab === 'ai-providers' && renderAiProvidersTab()}
              {activeTab === 'appearance' && renderAppearanceTab()}
              {activeTab === 'notifications' && renderNotificationsTab()}
              {activeTab === 'team' && renderTeamTab()}
              {activeTab === 'security' && renderSecurityTab()}
            </motion.div>
          </AnimatePresence>
        </div>
      </ScrollArea>
    </div>
  );
}

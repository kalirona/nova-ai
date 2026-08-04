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
import { motion } from 'framer-motion';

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

const cardVariant = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.3 } },
};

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

export function SettingsView() {
  const { user, setUser, workspace, setView, setWorkspace, memberRole } = useAppStore();
  const { theme, setTheme } = useTheme();
  const [name, setName] = useState(user?.name || '');
  const [saving, setSaving] = useState(false);
  const [notifications, setNotifications] = useState(true);
  const [autoSave, setAutoSave] = useState(true);
  const [language, setLanguage] = useState('en');
  const [deleting, setDeleting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [emailNotifs, setEmailNotifs] = useState(true);
  const [pushNotifs, setPushNotifs] = useState(false);
  const [weeklyDigest, setWeeklyDigest] = useState(false);
  const [marketingEmails, setMarketingEmails] = useState(false);
  const [resetting, setResetting] = useState(false);

  // AI Configuration state (visible to all users)
  const [aiProvider, setAiProvider] = useState<string>('zai_sdk');
  const [aiConfigLoading, setAiConfigLoading] = useState(true);

  // Team state
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [invites, setInvites] = useState<PendingInvite[]>([]);
  const [membersLoading, setMembersLoading] = useState(true);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('member');
  const [inviting, setInviting] = useState(false);
  const [removingMember, setRemovingMember] = useState<string | null>(null);
  const [revokingInvite, setRevokingInvite] = useState<string | null>(null);

  const canManageTeam = memberRole === 'owner' || memberRole === 'admin' || memberRole === 'manager';
  const canRevoke = memberRole === 'owner' || memberRole === 'admin';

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

  useEffect(() => { fetchTeamData(); }, [fetchTeamData]);

  const handleInvite = async () => {
    if (!inviteEmail.trim()) { toast.error('Please enter an email address'); return; }
    setInviting(true);
    try {
      const res = await fetch('/api/workspaces/invites', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ email: inviteEmail, role: inviteRole }),
      });
      const data = await res.json();
      if (!res.ok) { toast.error(data.error || 'Failed to send invite'); return; }
      toast.success(`Invitation sent to ${inviteEmail}`);
      setInviteEmail('');
      setInviteRole('member');
      fetchTeamData();
    } catch { toast.error('Failed to send invite'); } finally { setInviting(false); }
  };

  const handleRemoveMember = async (memberId: string, memberName: string) => {
    setRemovingMember(memberId);
    try {
      const res = await fetch(`/api/workspaces/members/${memberId}`, {
        method: 'DELETE', headers: authHeaders(),
      });
      const data = await res.json();
      if (!res.ok) { toast.error(data.error || 'Failed to remove member'); return; }
      toast.success(`${memberName} has been removed`);
      fetchTeamData();
    } catch { toast.error('Failed to remove member'); } finally { setRemovingMember(null); }
  };

  const handleRevokeInvite = async (inviteId: string, email: string) => {
    setRevokingInvite(inviteId);
    try {
      const res = await fetch('/api/workspaces/invites', {
        method: 'DELETE',
        headers: authHeaders(),
        body: JSON.stringify({ inviteId }),
      });
      const data = await res.json();
      if (!res.ok) { toast.error(data.error || 'Failed to revoke invite'); return; }
      toast.success(`Invitation to ${email} has been revoked`);
      fetchTeamData();
    } catch { toast.error('Failed to revoke invite'); } finally { setRevokingInvite(null); }
  };

  const isPlatformAdmin = user?.role === 'owner' || user?.role === 'admin';

  // Profile completion calculation
  const profileCompletion = (() => {
    let score = 0;
    if (name.trim()) score += 25;
    if (user?.email) score += 25;
    if (user?.avatar) score += 25;
    if (workspace?.name) score += 25;
    return score;
  })();

  const MAX_NAME_LENGTH = 50;
  const nameCharCount = name.length;
  const nameOverLimit = nameCharCount > MAX_NAME_LENGTH;

  // Fetch AI provider config (visible to all)
  useEffect(() => {
    const fetchAiConfig = async () => {
      setAiConfigLoading(true);
      try {
        const res = await fetch('/api/admin/settings', { headers: authHeaders() });
        if (res.ok) {
          const data = await res.json();
          setAiProvider(data.ai_provider || 'zai_sdk');
        } else {
          setAiProvider('zai_sdk');
        }
      } catch {
        setAiProvider('zai_sdk');
      } finally {
        setAiConfigLoading(false);
      }
    };
    fetchAiConfig();
  }, []);

  const save = useCallback(async () => {
    if (nameOverLimit) {
      toast.error('Display name exceeds 50 characters');
      return;
    }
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

  // Auto-save when autoSave is on and name changes
  useEffect(() => {
    if (autoSave && user && name !== user.name && name.length > 0 && name.length <= MAX_NAME_LENGTH) {
      const timer = setTimeout(() => {
        save();
      }, 1500);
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
        const a = document.createElement('a');
        a.href = url;
        a.download = 'bh-data-export.json';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        toast.success('Data exported successfully!');
      } else {
        toast.error('Failed to export data');
      }
    } catch {
      toast.error('Failed to export data');
    } finally {
      setExporting(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    try {
      const res = await fetch('/api/user/delete', { method: 'DELETE', headers: authHeaders() });
      if (res.ok) {
        localStorage.removeItem('bh_token');
        setUser(null);
        setWorkspace(null);
        setView('auth');
        toast.success('Account deleted');
      } else {
        toast.error('Failed to delete account');
      }
    } catch {
      toast.error('Failed to delete account');
    } finally {
      setDeleting(false);
    }
  };

  const handleAvatarUpload = () => {
    toast.info('Avatar upload coming soon!');
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-6">
      <div className="max-w-2xl mx-auto space-y-6">
        <h2 className="text-xl font-bold">Settings</h2>

        {/* Team Card */}
        <Card className="border-border/50">
          <CardHeader className="pb-4">
            <CardTitle className="text-sm flex items-center gap-2">
              <Users className="w-4 h-4" />Team
            </CardTitle>
            <CardDescription className="text-xs">Manage workspace members and invitations</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Invite Member Form */}
            {canManageTeam && (
              <div className="space-y-3">
                <p className="text-sm font-medium">Invite a Member</p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <Input
                    type="email"
                    placeholder="email@example.com"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleInvite()}
                    className="flex-1"
                  />
                  <Select value={inviteRole} onValueChange={setInviteRole}>
                    <SelectTrigger className="w-full sm:w-36">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="member">Member</SelectItem>
                      <SelectItem value="guest">Guest</SelectItem>
                      {(memberRole === 'owner' || memberRole === 'admin') && (
                        <SelectItem value="manager">Manager</SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                  <Button
                    onClick={handleInvite}
                    disabled={inviting || !inviteEmail.trim()}
                    className="bg-bh hover:bg-bh/90 text-bh-foreground whitespace-nowrap"
                    size="sm"
                  >
                    {inviting ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4 mr-1.5" />}
                    {inviting ? 'Sending...' : 'Send Invite'}
                  </Button>
                </div>
              </div>
            )}

            <Separator />

            {/* Current Members */}
            <div className="space-y-3">
              <p className="text-sm font-medium">Current Members ({members.length})</p>
              {membersLoading ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground py-4 justify-center">
                  <Loader2 className="w-4 h-4 animate-spin" /> Loading members...
                </div>
              ) : members.length === 0 ? (
                <p className="text-sm text-muted-foreground py-2">No members found</p>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {members.map((m) => {
                    const isSelf = m.user.id === user?.id;
                    const canRemove = (canRevoke || canManageTeam) && !isSelf && m.role !== 'owner';
                    const initials = (m.user.name || m.user.email).slice(0, 2).toUpperCase();
                    return (
                      <div key={m.id} className="flex items-center gap-3 py-2 px-3 rounded-lg hover:bg-muted/50 transition-colors">
                        <Avatar className="w-8 h-8">
                          <AvatarFallback className="text-xs bg-bh/10 text-bh font-medium">{initials}</AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{m.user.name || 'Unnamed User'}{isSelf && <span className="text-muted-foreground font-normal"> (you)</span>}</p>
                          <p className="text-xs text-muted-foreground truncate">{m.user.email}</p>
                        </div>
                        <Badge variant="outline" className="text-[10px] capitalize shrink-0">{m.role}</Badge>
                        {canRemove && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-muted-foreground hover:text-destructive h-7 w-7 p-0 shrink-0"
                            onClick={() => handleRemoveMember(m.id, m.user.name || m.user.email)}
                            disabled={removingMember === m.id}
                          >
                            {removingMember === m.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <X className="w-3.5 h-3.5" />}
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Pending Invites */}
            {(canManageTeam) && (
              <>
                <Separator />
                <div className="space-y-3">
                  <p className="text-sm font-medium">Pending Invitations ({invites.length})</p>
                  {invites.length === 0 ? (
                    <p className="text-sm text-muted-foreground py-2">No pending invitations</p>
                  ) : (
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {invites.map((inv) => (
                        <div key={inv.id} className="flex items-center gap-3 py-2 px-3 rounded-lg hover:bg-muted/50 transition-colors">
                          <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center shrink-0">
                            <Mail className="w-4 h-4 text-muted-foreground" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate">{inv.email}</p>
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                              <Clock className="w-3 h-3" />
                              <span>Expires {new Date(inv.expiresAt).toLocaleDateString()}</span>
                            </div>
                          </div>
                          <Badge variant="outline" className="text-[10px] capitalize shrink-0">{inv.role}</Badge>
                          {canRevoke && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-muted-foreground hover:text-destructive h-7 w-7 p-0 shrink-0"
                              onClick={() => handleRevokeInvite(inv.id, inv.email)}
                              disabled={revokingInvite === inv.id}
                            >
                              {revokingInvite === inv.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Profile Completion Card */}
        <div className="border border-border/50 rounded-xl p-4 mb-6">
          <div className="flex items-center gap-4">
            <div className="relative w-16 h-16 shrink-0">
              <svg className="w-16 h-16" viewBox="0 0 36 36">
                <circle cx="18" cy="18" r="15.9" fill="none" stroke="currentColor" strokeWidth="3" className="text-muted" />
                <circle
                  cx="18" cy="18" r="15.9" fill="none" stroke="currentColor" strokeWidth="3"
                  strokeDasharray="100 100"
                  strokeDashoffset={`${100 - profileCompletion}`}
                  className="text-bh"
                  transform="rotate(-90 18 18)"
                />
              </svg>
              <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-bh">{profileCompletion}%</span>
            </div>
            <div>
              <p className="text-sm font-semibold">Profile Completion</p>
              <p className="text-sm font-semibold text-bh">{profileCompletion}%</p>
              <p className="text-xs text-muted-foreground">Complete your profile to unlock all features</p>
            </div>
          </div>
        </div>

        {/* Profile Card */}
        <Card className="border-border/50">
          <CardHeader className="pb-4">
            <CardTitle className="text-sm flex items-center gap-2">
              <User className="w-4 h-4" />Profile
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Profile Completion Indicator */}
            <div className="flex items-center gap-4">
              <div className="relative w-16 h-16 shrink-0">
                <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64">
                  <circle cx="32" cy="32" r="28" fill="none" stroke="currentColor" strokeWidth="4" className="text-muted/30" />
                  <circle
                    cx="32" cy="32" r="28" fill="none" strokeWidth="4" strokeLinecap="round"
                    stroke="var(--bh)"
                    strokeDasharray={`${2 * Math.PI * 28}`}
                    strokeDashoffset={`${2 * Math.PI * 28 * (1 - profileCompletion / 100)}`}
                    className="transition-all duration-500"
                  />
                </svg>
                <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-bh">{profileCompletion}%</span>
              </div>
              <div>
                <p className="text-sm font-medium">Profile Completion</p>
                <p className="text-xs text-muted-foreground">Complete your profile to unlock all features</p>
              </div>
            </div>
            <Separator />
            {/* Avatar with camera overlay */}
            <div className="flex items-center gap-4">
              <button
                onClick={handleAvatarUpload}
                className="relative group cursor-pointer"
                aria-label="Change avatar"
              >
                <Avatar className="w-16 h-16">
                  <AvatarFallback className="text-lg bg-bh/10 text-bh font-medium">
                    {user?.name?.slice(0, 2)?.toUpperCase() || 'U'}
                  </AvatarFallback>
                </Avatar>
                <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity">
                  <Camera className="w-5 h-5 text-white" />
                </div>
              </button>
              <div className="flex-1">
                <p className="font-medium">{user?.name}</p>
                <p className="text-sm text-muted-foreground">{user?.email}</p>
                <Badge variant="outline" className="text-[10px] mt-1 capitalize">{user?.role || 'member'}</Badge>
              </div>
            </div>
            <Separator />

            {/* Display Name with character count */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="displayName">Display Name</Label>
                <span className={`text-[11px] ${nameOverLimit ? 'text-destructive font-medium' : 'text-muted-foreground'}`}>
                  {nameCharCount}/{MAX_NAME_LENGTH}
                </span>
              </div>
              <Input
                id="displayName"
                value={name}
                onChange={(e) => {
                  if (e.target.value.length <= MAX_NAME_LENGTH) {
                    setName(e.target.value);
                  }
                }}
                maxLength={MAX_NAME_LENGTH}
                className={nameOverLimit ? 'border-destructive focus-visible:ring-destructive' : ''}
              />
            </div>

            {/* Email (disabled) */}
            <div className="space-y-2">
              <Label>Email</Label>
              <Input value={user?.email || ''} disabled />
            </div>

            {/* Language Selector */}
            <div className="space-y-2">
              <Label className="flex items-center gap-1.5">
                <Languages className="w-3.5 h-3.5" />
                Language
              </Label>
              <Select value={language} onValueChange={setLanguage}>
                <SelectTrigger className="w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LANGUAGES.map((lang) => (
                    <SelectItem key={lang.value} value={lang.value}>
                      {lang.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Auto-save toggle */}
            <div className="flex items-center justify-between py-2">
              <div>
                <p className="text-sm font-medium">Auto-save</p>
                <p className="text-xs text-muted-foreground">Automatically save changes as you type</p>
              </div>
              <Switch checked={autoSave} onCheckedChange={setAutoSave} />
            </div>

            {/* Save button (hidden when auto-save is on) */}
            {!autoSave && (
              <Button onClick={save} disabled={saving || nameOverLimit} className="bg-bh hover:bg-bh/90 text-bh-foreground">
                {saving ? 'Saving...' : 'Save Changes'}
              </Button>
            )}
            {autoSave && (
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                <Save className="w-3 h-3" />
                Changes are saved automatically
              </p>
            )}
          </CardContent>
        </Card>

        {/* Appearance Card */}
        <Card className="border-border/50">
          <CardHeader className="pb-4">
            <CardTitle className="text-sm flex items-center gap-2">
              <Palette className="w-4 h-4" />Appearance
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <Label>Theme</Label>
              <Select value={theme} onValueChange={setTheme}>
                <SelectTrigger className="w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="light">Light</SelectItem>
                  <SelectItem value="dark">Dark</SelectItem>
                  <SelectItem value="system">System</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Notification Preferences Card */}
        <Card className="border-border/50">
          <CardHeader className="pb-4">
            <CardTitle className="text-sm flex items-center gap-2">
              <Bell className="w-4 h-4" />Notification Preferences
            </CardTitle>
            <CardDescription className="text-xs">Choose how you want to be notified</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Email Notifications</p>
                <p className="text-xs text-muted-foreground">Receive important updates via email</p>
              </div>
              <Switch checked={emailNotifs} onCheckedChange={setEmailNotifs} />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Push Notifications</p>
                <p className="text-xs text-muted-foreground">Get real-time browser notifications</p>
              </div>
              <Switch checked={pushNotifs} onCheckedChange={setPushNotifs} />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Weekly Digest</p>
                <p className="text-xs text-muted-foreground">Receive a weekly summary of your activity</p>
              </div>
              <Switch checked={weeklyDigest} onCheckedChange={setWeeklyDigest} />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Marketing Emails</p>
                <p className="text-xs text-muted-foreground">Stay updated on new features and offers</p>
              </div>
              <Switch checked={marketingEmails} onCheckedChange={setMarketingEmails} />
            </div>
          </CardContent>
        </Card>

        {/* Keyboard Shortcuts Card */}
        <Card className="border-border/50">
          <CardHeader className="pb-4">
            <CardTitle className="text-sm flex items-center gap-2">
              <Keyboard className="w-4 h-4" />Keyboard Shortcuts
            </CardTitle>
            <CardDescription className="text-xs">Quick actions to navigate faster</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {KEYBOARD_SHORTCUTS.map((shortcut) => (
                <div key={shortcut.keys} className="flex items-center justify-between py-1.5">
                  <span className="text-sm text-muted-foreground">{shortcut.description}</span>
                  <kbd className="inline-flex items-center gap-0.5 px-2 py-1 rounded-md border border-border bg-muted/50 text-[11px] font-mono font-medium text-foreground">
                    {shortcut.keys}
                  </kbd>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Workspace Card */}
        <Card className="border-border/50">
          <CardHeader className="pb-4">
            <CardTitle className="text-sm flex items-center gap-2">
              <Shield className="w-4 h-4" />Workspace
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between"><span className="text-sm">Workspace</span><span className="text-sm text-muted-foreground">{workspace?.name}</span></div>
            <div className="flex justify-between"><span className="text-sm">Plan</span><Badge variant="outline" className="capitalize">{workspace?.plan || 'free'}</Badge></div>
            <div className="flex justify-between"><span className="text-sm">Member since</span><span className="text-sm text-muted-foreground">{user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'N/A'}</span></div>
            <Separator />
            <div className="flex items-center justify-between pt-1">
              <span className="text-sm text-muted-foreground">Export all your data</span>
              <Button variant="outline" size="sm" className="text-xs" onClick={() => toast.success('Data export started. Check your email.')}>
                <Download className="w-3.5 h-3.5 mr-1.5" />
                Export All Data
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Connected Accounts Card */}
        <Card className="border-border/50">
          <CardHeader className="pb-4">
            <CardTitle className="text-sm flex items-center gap-2">
              <Link2 className="w-4 h-4" />Connected Accounts
            </CardTitle>
            <CardDescription className="text-xs">Manage your third-party integrations</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {/* Google */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <svg className="w-5 h-5" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
                <span className="text-sm font-medium">Google</span>
              </div>
              <Button
                variant="outline" size="sm"
                onClick={() => toast.info('Coming soon!')}
                className="text-xs"
              >
                Connect
              </Button>
            </div>
            <Separator />
            {/* GitHub */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z"/></svg>
                <span className="text-sm font-medium">GitHub</span>
              </div>
              <Button
                variant="outline" size="sm"
                onClick={() => toast.info('Coming soon!')}
                className="text-xs"
              >
                Connect
              </Button>
            </div>
            <Separator />
            {/* Slack */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <svg className="w-5 h-5" viewBox="0 0 24 24"><path fill="#E01E5A" d="M5.042 15.165a2.528 2.528 0 01-2.52 2.523A2.528 2.528 0 010 15.165a2.527 2.527 0 012.522-2.52h2.52v2.52zm1.271 0a2.527 2.527 0 012.521-2.52 2.527 2.527 0 012.521 2.52v6.313A2.528 2.528 0 018.834 24a2.528 2.528 0 01-2.521-2.522v-6.313z"/><path fill="#36C5F0" d="M8.834 5.042a2.528 2.528 0 01-2.521-2.52A2.528 2.528 0 018.834 0a2.528 2.528 0 012.521 2.522v2.52H8.834zm0 1.271a2.528 2.528 0 012.521 2.521 2.528 2.528 0 01-2.521 2.521H2.522A2.528 2.528 0 010 8.834a2.528 2.528 0 012.522-2.521h6.312z"/><path fill="#2EB67D" d="M18.956 8.834a2.528 2.528 0 012.522-2.521A2.528 2.528 0 0124 8.834a2.528 2.528 0 01-2.522 2.521h-2.522V8.834zm-1.27 0a2.528 2.528 0 01-2.522 2.521 2.528 2.528 0 01-2.522-2.521V2.522A2.528 2.528 0 0115.164 0a2.528 2.528 0 012.522 2.522v6.312z"/><path fill="#ECB22E" d="M15.164 18.956a2.528 2.528 0 012.522 2.522A2.528 2.528 0 0115.164 24a2.528 2.528 0 01-2.522-2.522v-2.522h2.522zm0-1.27a2.528 2.528 0 01-2.522-2.522 2.528 2.528 0 012.522-2.522h6.313A2.528 2.528 0 0124 15.164a2.528 2.528 0 01-2.523 2.522h-6.313z"/></svg>
                <span className="text-sm font-medium">Slack</span>
              </div>
              <Button
                variant="outline" size="sm"
                onClick={() => toast.info('Coming soon!')}
                className="text-xs"
              >
                Connect
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* AI Configuration (read-only info for all, admin link to Platform Admin) */}
        <motion.div variants={cardVariant} initial="hidden" animate="visible">
          <Card className="border-border/50">
            <CardHeader className="pb-4">
              <CardTitle className="text-sm flex items-center gap-2">
                <Cpu className="w-4 h-4" />AI Configuration
              </CardTitle>
              <CardDescription className="text-xs">Current AI provider and configuration</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {aiConfigLoading ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Loading AI configuration...
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <p className="text-sm font-medium">Current Provider</p>
                      <p className="text-xs text-muted-foreground">
                        {aiProvider === 'openrouter' ? 'OpenRouter' : 'Built-in AI (Default)'}
                      </p>
                    </div>
                    <Badge variant={aiProvider === 'openrouter' ? 'default' : 'outline'} className="text-xs">
                      {aiProvider === 'openrouter' ? 'OpenRouter' : 'Built-in AI'}
                    </Badge>
                  </div>

                  <Separator />

                  <a
                    href="https://openrouter.ai"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <ExternalLink className="w-3 h-3" />
                    Learn more about OpenRouter and API keys
                  </a>

                  {isPlatformAdmin && (
                    <>
                      <Separator />
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full text-xs"
                        onClick={() => useAppStore.getState().setCurrentSection('platform-admin')}
                      >
                        <Shield className="w-3.5 h-3.5 mr-1.5" />
                        Open Platform Administration
                        <ArrowRight className="w-3.5 h-3.5 ml-auto" />
                      </Button>
                    </>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </motion.div>

        {/* Danger Zone Card */}
        <Card className="border-destructive/30 bg-destructive/[0.02]">
          <CardHeader className="pb-4">
            <CardTitle className="text-sm flex items-center gap-2 text-destructive">
              <AlertTriangle className="w-4 h-4" />Danger Zone
            </CardTitle>
            <CardDescription className="text-xs">
              Irreversible and destructive actions
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Export Data */}
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Export Data</p>
                <p className="text-xs text-muted-foreground">Download all your data as a JSON file</p>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="text-xs"
                onClick={handleExportData}
                disabled={exporting}
              >
                {exporting ? (
                  <>
                    <span className="w-3 h-3 border-2 border-current border-t-transparent rounded-full animate-spin mr-1.5" />
                    Exporting...
                  </>
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5 mr-1.5" />
                    Export
                  </>
                )}
              </Button>
            </div>

            <Separator className="bg-destructive/20" />

            {/* Reset All Data */}
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-destructive">Reset All Data</p>
                <p className="text-xs text-muted-foreground">This will reset your account to its initial state.</p>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="text-xs border-destructive/30 text-destructive hover:bg-destructive/10"
                onClick={() => { toast.info('Coming soon!'); }}
                disabled={resetting}
              >
                Reset
              </Button>
            </div>

            <Separator className="bg-destructive/20" />

            {/* Delete Account */}
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-destructive">Delete Account</p>
                <p className="text-xs text-muted-foreground">Permanently delete your account and all data</p>
              </div>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    variant="destructive"
                    size="sm"
                    className="text-xs"
                    disabled={deleting}
                  >
                    <Trash2 className="w-3.5 h-3.5 mr-1.5" />
                    Delete
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This action cannot be undone. This will permanently delete your account
                      and remove all your data from our servers — including projects, chats,
                      documents, images, and any other content you&apos;ve created.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={handleDeleteAccount}
                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    >
                      {deleting ? 'Deleting...' : 'Yes, delete my account'}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

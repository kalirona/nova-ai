'use client';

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
  Keyboard, Languages, Save, Moon, Sun,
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

function authHeaders() { return { 'Content-Type': 'application/json', authorization: `Bearer ${localStorage.getItem('nova_token')}` }; }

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

export function SettingsView() {
  const { user, setUser, workspace, setView, setWorkspace } = useAppStore();
  const { theme, setTheme } = useTheme();
  const [name, setName] = useState(user?.name || '');
  const [saving, setSaving] = useState(false);
  const [notifications, setNotifications] = useState(true);
  const [autoSave, setAutoSave] = useState(true);
  const [language, setLanguage] = useState('en');
  const [deleting, setDeleting] = useState(false);
  const [exporting, setExporting] = useState(false);

  const MAX_NAME_LENGTH = 50;
  const nameCharCount = name.length;
  const nameOverLimit = nameCharCount > MAX_NAME_LENGTH;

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
        a.download = 'nova-data-export.json';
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
        localStorage.removeItem('nova_token');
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
    <div className="flex-1 overflow-y-auto p-6">
      <div className="max-w-2xl mx-auto space-y-6">
        <h2 className="text-xl font-bold">Settings</h2>

        {/* Profile Card */}
        <Card className="border-border/50">
          <CardHeader className="pb-4">
            <CardTitle className="text-sm flex items-center gap-2">
              <User className="w-4 h-4" />Profile
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Avatar with camera overlay */}
            <div className="flex items-center gap-4">
              <button
                onClick={handleAvatarUpload}
                className="relative group cursor-pointer"
                aria-label="Change avatar"
              >
                <Avatar className="w-16 h-16">
                  <AvatarFallback className="text-lg bg-nova/10 text-nova font-medium">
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
              <Button onClick={save} disabled={saving || nameOverLimit} className="bg-nova hover:bg-nova/90 text-nova-foreground">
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

        {/* Notifications Card */}
        <Card className="border-border/50">
          <CardHeader className="pb-4">
            <CardTitle className="text-sm flex items-center gap-2">
              <Bell className="w-4 h-4" />Notifications
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Email Notifications</p>
                <p className="text-xs text-muted-foreground">Receive updates about your workspace</p>
              </div>
              <Switch checked={notifications} onCheckedChange={setNotifications} />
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
          </CardContent>
        </Card>

        {/* Danger Zone Card */}
        <Card className="border-destructive/30 bg-destructive/[0.02]">
          <CardHeader className="pb-4">
            <CardTitle className="text-sm flex items-center gap-2 text-destructive">
              <Shield className="w-4 h-4" />Danger Zone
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

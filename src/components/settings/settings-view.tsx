'use client';

import { useEffect, useState } from 'react';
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
import { User, Palette, Shield, Bell } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';

function authHeaders() { return { 'Content-Type': 'application/json', authorization: `Bearer ${localStorage.getItem('nova_token')}` }; }

export function SettingsView() {
  const { user, setUser, workspace } = useAppStore();
  const { theme, setTheme } = useTheme();
  const [name, setName] = useState(user?.name || '');
  const [saving, setSaving] = useState(false);
  const [notifications, setNotifications] = useState(true);

  const save = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/settings', { method: 'PUT', headers: authHeaders(), body: JSON.stringify({ name }) });
      if (res.ok) {
        const updated = await res.json();
        setUser({ ...user!, name: updated.name });
        toast.success('Profile updated!');
      }
    } catch { toast.error('Failed'); } finally { setSaving(false); }
  };

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="max-w-2xl mx-auto space-y-6">
        <h2 className="text-xl font-bold">Settings</h2>

        <Card className="border-border/50">
          <CardHeader className="pb-4"><CardTitle className="text-sm flex items-center gap-2"><User className="w-4 h-4" />Profile</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-4">
              <Avatar className="w-16 h-16"><AvatarFallback className="text-lg bg-nova/10 text-nova font-medium">{user?.name?.slice(0, 2)?.toUpperCase() || 'U'}</AvatarFallback></Avatar>
              <div className="flex-1">
                <p className="font-medium">{user?.name}</p>
                <p className="text-sm text-muted-foreground">{user?.email}</p>
                <Badge variant="outline" className="text-[10px] mt-1 capitalize">{user?.role || 'member'}</Badge>
              </div>
            </div>
            <Separator />
            <div className="space-y-2"><Label>Name</Label><Input value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div className="space-y-2"><Label>Email</Label><Input value={user?.email || ''} disabled /></div>
            <Button onClick={save} disabled={saving} className="bg-nova hover:bg-nova/90 text-nova-foreground">{saving ? 'Saving...' : 'Save Changes'}</Button>
          </CardContent>
        </Card>

        <Card className="border-border/50">
          <CardHeader className="pb-4"><CardTitle className="text-sm flex items-center gap-2"><Palette className="w-4 h-4" />Appearance</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-2">
              <Label>Theme</Label>
              <Select value={theme} onValueChange={setTheme}>
                <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="light">Light</SelectItem>
                  <SelectItem value="dark">Dark</SelectItem>
                  <SelectItem value="system">System</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/50">
          <CardHeader className="pb-4"><CardTitle className="text-sm flex items-center gap-2"><Bell className="w-4 h-4" />Notifications</CardTitle></CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div><p className="text-sm font-medium">Email Notifications</p><p className="text-xs text-muted-foreground">Receive updates about your workspace</p></div>
              <Switch checked={notifications} onCheckedChange={setNotifications} />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/50">
          <CardHeader className="pb-4"><CardTitle className="text-sm flex items-center gap-2"><Shield className="w-4 h-4" />Workspace</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between"><span className="text-sm">Workspace</span><span className="text-sm text-muted-foreground">{workspace?.name}</span></div>
            <div className="flex justify-between"><span className="text-sm">Plan</span><Badge variant="outline" className="capitalize">{workspace?.plan || 'free'}</Badge></div>
            <div className="flex justify-between"><span className="text-sm">Member since</span><span className="text-sm text-muted-foreground">{user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'N/A'}</span></div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
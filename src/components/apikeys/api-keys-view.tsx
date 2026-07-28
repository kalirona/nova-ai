'use client';

import { useState, useEffect } from 'react';
import { useAppStore } from '@/lib/store';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Key, Plus, Copy, Check, Trash2, Eye, EyeOff, Shield, Clock, Loader2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';

function authHeaders() { return { 'Content-Type': 'application/json', authorization: `Bearer ${localStorage.getItem('nova_token')}` }; }

interface ApiKey {
  id: string;
  name: string;
  key: string;
  lastUsedAt: string | null;
  createdAt: string;
}

export function ApiKeysView() {
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [revealId, setRevealId] = useState<string | null>(null);

  const load = () => {
    fetch('/api/api-keys', { headers: authHeaders() }).then((r) => r.json()).then((d) => setKeys(Array.isArray(d) ? d : [])).catch(() => {});
  };

  useEffect(() => { load(); }, []);

  const create = async () => {
    if (!name.trim()) return;
    setCreating(true);
    try {
      const res = await fetch('/api/api-keys', { method: 'POST', headers: authHeaders(), body: JSON.stringify({ name }) });
      if (!res.ok) { toast.error('Failed'); return; }
      toast.success('API key created!');
      setOpen(false); setName(''); load();
    } catch { toast.error('Failed'); } finally { setCreating(false); }
  };

  const deleteKey = async (id: string) => {
    await fetch(`/api/api-keys`, { method: 'DELETE', headers: authHeaders(), body: JSON.stringify({ id }) });
    load();
    toast.success('Key deleted');
  };

  const copyKey = (key: string, id: string) => {
    navigator.clipboard.writeText(key);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
    toast.success('Copied!');
  };

  const maskKey = (key: string) => key.slice(0, 8) + '...' + key.slice(-4);

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold">API Keys</h2>
            <p className="text-sm text-muted-foreground">Manage your API keys for external access.</p>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="bg-nova hover:bg-nova/90 text-nova-foreground"><Plus className="w-4 h-4 mr-2" />New Key</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Create API Key</DialogTitle></DialogHeader>
              <div className="space-y-4 mt-2">
                <div className="space-y-2"><Label>Name</Label><Input placeholder="e.g. Production API" value={name} onChange={(e) => setName(e.target.value)} /></div>
                <div className="rounded-lg bg-amber-500/10 border border-amber-500/20 p-3 text-xs text-amber-700 dark:text-amber-400">
                  <div className="flex items-center gap-2 font-medium mb-1"><Shield className="w-3.5 h-3.5" />Keep your key secure</div>
                  <p className="text-muted-foreground">Your API key will only be shown once. Store it safely.</p>
                </div>
                <Button onClick={create} disabled={creating || !name.trim()} className="w-full bg-nova hover:bg-nova/90 text-nova-foreground">
                  {creating ? 'Creating...' : 'Create Key'}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        <Card className="border-border/50">
          <CardHeader className="pb-3"><CardTitle className="text-sm flex items-center gap-2"><Key className="w-4 h-4" />Your Keys</CardTitle></CardHeader>
          <CardContent>
            {keys.length === 0 ? (
              <div className="text-center py-8">
                <Key className="w-10 h-10 text-muted-foreground/30 mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">No API keys yet</p>
                <p className="text-xs text-muted-foreground mt-1">Create one to access the Nova API.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {keys.map((k, i) => (
                  <motion.div key={k.id} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="flex items-center gap-3 p-3 rounded-lg border border-border/50 group">
                    <div className="w-9 h-9 rounded-lg bg-nova/10 flex items-center justify-center shrink-0"><Key className="w-4 h-4 text-nova" /></div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{k.name}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <code className="text-[11px] text-muted-foreground font-mono">{revealId === k.id ? k.key : maskKey(k.key)}</code>
                      </div>
                      <p className="text-[10px] text-muted-foreground mt-0.5 flex items-center gap-1"><Clock className="w-2.5 h-2.5" />Created {new Date(k.createdAt).toLocaleDateString()}</p>
                    </div>
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Button variant="ghost" size="icon" className="w-7 h-7" onClick={() => setRevealId(revealId === k.id ? null : k.id)}>
                        {revealId === k.id ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </Button>
                      <Button variant="ghost" size="icon" className="w-7 h-7" onClick={() => copyKey(k.key, k.id)}>
                        {copiedId === k.id ? <Check className="w-3.5 h-3.5 text-nova" /> : <Copy className="w-3.5 h-3.5" />}
                      </Button>
                      <Button variant="ghost" size="icon" className="w-7 h-7 text-destructive hover:text-destructive" onClick={() => deleteKey(k.id)}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Key, Plus, Copy, Check, Trash2, Eye, EyeOff } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { motion } from 'framer-motion';

const MOCK_KEYS = [
  { id: '1', name: 'Development', key: 'nova_dev_abc123xyz789', lastUsed: '2 hours ago' },
  { id: '2', name: 'Production', key: 'nova_prod_def456uvw012', lastUsed: '5 minutes ago' },
];

export function ApiKeysView() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [showKeys, setShowKeys] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState<string | null>(null);

  const copyKey = (key: string, id: string) => {
    navigator.clipboard.writeText(key);
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
    toast.success('Copied!');
  };

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div><h2 className="text-xl font-bold">API Keys</h2><p className="text-sm text-muted-foreground">Manage programmatic access.</p></div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild><Button className="bg-nova hover:bg-nova/90 text-nova-foreground"><Plus className="w-4 h-4 mr-2" />Create Key</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Create API Key</DialogTitle></DialogHeader>
              <div className="space-y-4 mt-2">
                <div className="space-y-2"><Label>Name</Label><Input placeholder="e.g. Production" value={name} onChange={(e) => setName(e.target.value)} /></div>
                <Button onClick={() => { toast.success('API key created!'); setOpen(false); setName(''); }} className="w-full bg-nova hover:bg-nova/90 text-nova-foreground" disabled={!name.trim()}>Create Key</Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
        <div className="space-y-3">
          {MOCK_KEYS.map((k, i) => (
            <motion.div key={k.id} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
              <Card className="border-border/50">
                <CardContent className="p-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-nova/10 flex items-center justify-center shrink-0"><Key className="w-4 h-4 text-nova" /></div>
                    <div className="min-w-0">
                      <p className="font-medium text-sm">{k.name}</p>
                      <p className="text-xs text-muted-foreground font-mono">{showKeys[k.id] ? k.key : k.key.slice(0, 12) + '...'}</p>
                      <p className="text-[10px] text-muted-foreground mt-0.5">Last used {k.lastUsed}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button onClick={() => setShowKeys((p) => ({ ...p, [k.id]: !p[k.id] }))} className="p-1.5 rounded hover:bg-accent">{showKeys[k.id] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button>
                    <button onClick={() => copyKey(k.key, k.id)} className="p-1.5 rounded hover:bg-accent">{copied === k.id ? <Check className="w-4 h-4 text-nova" /> : <Copy className="w-4 h-4" />}</button>
                    <button className="p-1.5 rounded hover:bg-accent text-destructive"><Trash2 className="w-4 h-4" /></button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
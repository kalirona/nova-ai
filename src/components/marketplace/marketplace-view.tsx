'use client';

import { useAppStore } from '@/lib/store';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Store, Download, Star, Bot, FileText, Workflow, Sparkles, Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { useState } from 'react';
import { motion } from 'framer-motion';

const ITEMS = [
  { name: 'SEO Content Writer', type: 'Agent', desc: 'Professional SEO-optimized content', installs: 2340, rating: 4.8, icon: Bot },
  { name: 'Business Proposal', type: 'Template', desc: 'Win more deals with AI proposals', installs: 1890, rating: 4.7, icon: FileText },
  { name: 'Social Media Autopilot', type: 'Workflow', desc: 'Auto-generate and schedule posts', installs: 3200, rating: 4.9, icon: Workflow },
  { name: 'Code Review Bot', type: 'Agent', desc: 'Automated code review assistant', installs: 1560, rating: 4.6, icon: Bot },
  { name: 'Email Sequence Pro', type: 'Template', desc: 'High-converting email sequences', installs: 2100, rating: 4.7, icon: FileText },
  { name: 'Data Analysis Pipeline', type: 'Workflow', desc: 'Extract insights from data', installs: 980, rating: 4.5, icon: Workflow },
];

export function MarketplaceView() {
  const [search, setSearch] = useState('');
  const filtered = ITEMS.filter((i) => !search || i.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div>
          <h2 className="text-xl font-bold">Marketplace</h2>
          <p className="text-sm text-muted-foreground">Discover prompts, agents, templates & workflows.</p>
        </div>
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search marketplace..." className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((item, i) => (
            <motion.div key={item.name} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
              <Card className="border-border/50 hover:border-border transition-colors h-full">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between mb-3">
                    <div className="w-10 h-10 rounded-xl bg-nova/10 flex items-center justify-center"><item.icon className="w-5 h-5 text-nova" /></div>
                    <Badge variant="outline" className="text-[10px]">{item.type}</Badge>
                  </div>
                  <h3 className="font-semibold text-sm mb-1">{item.name}</h3>
                  <p className="text-xs text-muted-foreground mb-3">{item.desc}</p>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                      <span className="flex items-center gap-0.5"><Star className="w-3 h-3 fill-amber-400 text-amber-400" />{item.rating}</span>
                      <span>{item.installs.toLocaleString()} installs</span>
                    </div>
                    <Button size="sm" variant="outline" className="h-7 text-xs"><Download className="w-3 h-3 mr-1" />Install</Button>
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
'use client';

import { useAppStore } from '@/lib/store';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Workflow, Plus, ArrowRight, Zap, FileText, Image, MessageSquare, Mail } from 'lucide-react';
import { motion } from 'framer-motion';

const TEMPLATES = [
  { name: 'Content Pipeline', desc: 'Research → Outline → Article → Social Posts', steps: ['Research', 'Outline', 'Write Article', 'Generate Social Posts'], icon: FileText },
  { name: 'Email Campaign', desc: 'Topic → Draft → Refine → Send', steps: ['Topic Research', 'Draft Email', 'Refine Copy', 'Schedule'], icon: Mail },
  { name: 'Product Launch', desc: 'Research → Copy → Images → Posts', steps: ['Market Research', 'Write Copy', 'Gen Images', 'Social Posts'], icon: Zap },
];

export function WorkflowsView() {
  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold">Workflows</h2>
            <p className="text-sm text-muted-foreground">Automate multi-step AI tasks.</p>
          </div>
          <Button className="bg-nova hover:bg-nova/90 text-nova-foreground"><Plus className="w-4 h-4 mr-2" />New Workflow</Button>
        </div>
        <div className="grid md:grid-cols-3 gap-4">
          {TEMPLATES.map((t, i) => (
            <motion.div key={t.name} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
              <Card className="border-border/50 hover:border-border transition-colors cursor-pointer group h-full">
                <CardContent className="p-4">
                  <div className="w-10 h-10 rounded-xl bg-nova/10 flex items-center justify-center mb-3"><t.icon className="w-5 h-5 text-nova" /></div>
                  <h3 className="font-semibold text-sm mb-1">{t.name}</h3>
                  <p className="text-xs text-muted-foreground mb-4">{t.desc}</p>
                  <div className="flex items-center gap-1">
                    {t.steps.map((step, j) => (
                      <div key={j} className="flex items-center gap-1">
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground whitespace-nowrap">{step}</span>
                        {j < t.steps.length - 1 && <ArrowRight className="w-3 h-3 text-muted-foreground/50 shrink-0" />}
                      </div>
                    ))}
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
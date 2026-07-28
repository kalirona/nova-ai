'use client';

import { useAppStore } from '@/lib/store';
import { PLAN_DETAILS } from '@/lib/constants';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Check, Sparkles, Zap } from 'lucide-react';
import { motion } from 'framer-motion';

export function BillingView() {
  const { workspace, user } = useAppStore();
  const currentPlan = workspace?.plan || 'free';

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <h2 className="text-xl font-bold">Billing</h2>
          <p className="text-sm text-muted-foreground">Manage your plan and usage.</p>
        </div>

        <Card className="border-nova/30 nova-glow">
          <CardContent className="p-5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl nova-gradient flex items-center justify-center">
                <Zap className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="font-medium text-sm">Current Plan</p>
                <p className="text-xs text-muted-foreground">{user?.credits ?? 100} credits remaining</p>
              </div>
            </div>
            <Badge className="bg-nova/10 text-nova border-nova/20 capitalize text-sm">{currentPlan}</Badge>
          </CardContent>
        </Card>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
          {(Object.entries(PLAN_DETAILS) as [keyof typeof PLAN_DETAILS, typeof PLAN_DETAILS.free][]).map(([key, plan], i) => {
            const isCurrent = currentPlan === key;
            const isPopular = key === 'pro';
            return (
              <motion.div key={key} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                <Card className={`border-border/50 h-full flex flex-col ${isPopular ? 'border-nova/40 nova-glow relative' : ''} ${isCurrent ? 'ring-2 ring-nova/30' : ''}`}>
                  {isPopular && <div className="absolute -top-3 left-1/2 -translate-x-1/2"><Badge className="bg-nova text-nova-foreground text-[10px]">Popular</Badge></div>}
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">{plan.name}</CardTitle>
                    <div className="flex items-baseline gap-1">
                      <span className="text-2xl font-bold">{plan.price}</span>
                      <span className="text-sm text-muted-foreground">{plan.period}</span>
                    </div>
                  </CardHeader>
                  <CardContent className="flex-1 flex flex-col">
                    <ul className="space-y-2 flex-1">
                      {plan.features.map((f) => (
                        <li key={f} className="flex items-start gap-2 text-xs text-muted-foreground">
                          <Check className="w-3.5 h-3.5 text-nova shrink-0 mt-0.5" />{f}
                        </li>
                      ))}
                    </ul>
                    <Button
                      variant={isCurrent ? 'outline' : isPopular ? 'default' : 'outline'}
                      className={`w-full mt-4 ${isPopular && !isCurrent ? 'bg-nova hover:bg-nova/90 text-nova-foreground' : ''}`}
                      disabled={isCurrent}
                    >
                      {isCurrent ? 'Current Plan' : 'Upgrade'}
                    </Button>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

'use client';

import { motion } from 'framer-motion';
import { Construction, Sparkles } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

interface ComingSoonViewProps {
  title: string;
  description: string;
  icon: React.ElementType;
  features?: string[];
  roadmapPhase?: string;
  betaNote?: string;
}

export function ComingSoonView({ title, description, icon: Icon, features, roadmapPhase = 'Planned', betaNote }: ComingSoonViewProps) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] px-4 py-12">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="flex flex-col items-center max-w-lg w-full text-center"
      >
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.4, delay: 0.1 }}
          className="w-16 h-16 rounded-2xl bg-muted/50 border border-border/50 flex items-center justify-center mb-6"
        >
          <Icon className="w-7 h-7 text-muted-foreground" />
        </motion.div>

        <Badge variant="outline" className="mb-4 text-[10px] font-medium uppercase tracking-wider px-3 py-1 border-bh/30 text-bh bg-bh/5">
          <Construction className="w-3 h-3 mr-1.5" />
          {roadmapPhase}
        </Badge>

        <h2 className="text-2xl font-bold tracking-tight mb-2">{title}</h2>
        <p className="text-muted-foreground text-sm leading-relaxed mb-6 max-w-md">{description}</p>

        {betaNote && <p className="text-xs text-muted-foreground/70 mb-6 italic">{betaNote}</p>}

        {features && features.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.2 }}
            className="w-full mb-8"
          >
            <Card className="border-border/40 bg-muted/20">
              <CardContent className="p-5">
                <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground mb-3">Planned Features</p>
                <ul className="space-y-2.5">
                  {features.map((feature, i) => (
                    <motion.li
                      key={feature}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.3, delay: 0.3 + i * 0.05 }}
                      className="flex items-center gap-2.5 text-sm text-left"
                    >
                      <div className="w-1.5 h-1.5 rounded-full bg-bh/60 shrink-0" />
                      <span className="text-muted-foreground">{feature}</span>
                    </motion.li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </motion.div>
        )}

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.4, delay: 0.4 }}
          className="flex items-center gap-2"
        >
          <div className="h-px w-8 bg-border" />
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Sparkles className="w-3 h-3 text-bh" />
            <span>Coming in a future update</span>
          </div>
          <div className="h-px w-8 bg-border" />
        </motion.div>
      </motion.div>
    </div>
  );
}
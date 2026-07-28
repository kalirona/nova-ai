'use client';

import { useAppStore } from '@/lib/store';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Video, Play, Plus, Film, Clapperboard, Subtitles, Mic } from 'lucide-react';
import { motion } from 'framer-motion';

const FEATURES = [
  { name: 'Script to Video', desc: 'Turn scripts into engaging videos', icon: Film },
  { name: 'Shorts & Reels', desc: 'Create vertical short-form content', icon: Clapperboard },
  { name: 'Auto Captions', desc: 'Add captions and subtitles', icon: Subtitles },
  { name: 'AI Voiceover', desc: 'Generate natural voice narration', icon: Mic },
];

export function VideoView() {
  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold">Video Studio</h2>
            <p className="text-sm text-muted-foreground">Create videos with AI.</p>
          </div>
          <Button className="bg-nova hover:bg-nova/90 text-nova-foreground"><Plus className="w-4 h-4 mr-2" />New Video</Button>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {FEATURES.map((f, i) => (
            <motion.div key={f.name} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
              <Card className="border-border/50 hover:border-border transition-colors cursor-pointer h-full">
                <CardContent className="p-4 flex flex-col items-center text-center">
                  <div className="w-12 h-12 rounded-2xl bg-nova/10 flex items-center justify-center mb-3"><f.icon className="w-6 h-6 text-nova" /></div>
                  <h3 className="font-semibold text-sm mb-1">{f.name}</h3>
                  <p className="text-xs text-muted-foreground">{f.desc}</p>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
        <div className="text-center py-12">
          <Video className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
          <h3 className="font-medium">Coming Soon</h3>
          <p className="text-sm text-muted-foreground mt-1">Video generation capabilities are being built.</p>
        </div>
      </div>
    </div>
  );
}
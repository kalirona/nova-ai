'use client';

import { useAppStore } from '@/lib/store';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Sparkles, Command, Bell, Plus } from 'lucide-react';
import { SECTION_LABELS } from '@/lib/constants';

const SECTION_LABELS: Record<string, string> = {
  dashboard: 'Dashboard',
  chat: 'AI Chat',
  projects: 'Projects',
  documents: 'Documents',
  research: 'Research',
  knowledge: 'Knowledge Base',
  images: 'Image Studio',
  videos: 'Video Studio',
  agents: 'AI Agents',
  workflows: 'Workflows',
  marketplace: 'Marketplace',
  billing: 'Billing',
  'api-keys': 'API Keys',
  settings: 'Settings',
  support: 'Support',
};

export function AppHeader() {
  const { currentSection, user, credits } = useAppStore();
  const title = SECTION_LABELS[currentSection] || 'Nova';

  return (
    <header className="h-14 border-b border-border flex items-center justify-between px-6 shrink-0 bg-background/80 backdrop-blur-sm">
      <div className="flex items-center gap-3">
        <h1 className="text-sm font-semibold">{title}</h1>
        <Badge variant="outline" className="text-[10px] h-5 font-normal">
          <Sparkles className="w-2.5 h-2.5 mr-1 text-nova" />
          {user?.credits ?? 100} credits
        </Badge>
      </div>

      <div className="flex items-center gap-2">
        <div className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-muted/50 text-xs text-muted-foreground">
          <Command className="w-3 h-3" />
          <span>K</span>
        </div>
        <Button variant="ghost" size="icon" className="w-8 h-8 relative">
          <Bell className="w-4 h-4" />
        </Button>
        <Avatar className="w-8 h-8">
          <AvatarFallback className="text-xs bg-nova/10 text-nova font-medium">
            {user?.name?.slice(0, 2)?.toUpperCase() || 'U'}
          </AvatarFallback>
        </Avatar>
      </div>
    </header>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { useAppStore } from '@/lib/store';
import { Badge } from '@/components/ui/badge';
import {
  Building2,
  LayoutDashboard,
  Bot,
  Globe,
  BookOpen,
  Image as ImageIcon,
  MessageSquareCode,
  CreditCard,
  Settings,
  HelpCircle,
  Clock,
  Inbox,
  FlaskConical,
  Video,
  Workflow,
  Store,
  KeyRound,
  ShieldCheck,
  Activity,
  type LucideIcon,
} from 'lucide-react';
import type { Section } from '@/lib/types';

// ---------------------------------------------------------------------------
// Section metadata: label + icon
// ---------------------------------------------------------------------------
const SECTION_META: Record<string, { label: string; icon: LucideIcon }> = {
  dashboard:       { label: 'Dashboard',       icon: LayoutDashboard },
  conversations:   { label: 'Conversations',   icon: Inbox },
  assistant:       { label: 'AI Employee',     icon: Bot },
  businesses:      { label: 'Businesses',      icon: Building2 },
  pages:           { label: 'Websites',        icon: Globe },
  knowledge:       { label: 'Knowledge Base',  icon: BookOpen },
  media:           { label: 'Media Library',   icon: ImageIcon },
  chatbots:        { label: 'AI Chatbots',     icon: MessageSquareCode },
  billing:         { label: 'Billing',         icon: CreditCard },
  settings:        { label: 'Settings',        icon: Settings },
  support:         { label: 'Support',         icon: HelpCircle },
  research:        { label: 'Research',        icon: FlaskConical },
  videos:          { label: 'Videos',          icon: Video },
  workflows:       { label: 'Workflows',       icon: Workflow },
  marketplace:     { label: 'Marketplace',     icon: Store },
  'api-keys':      { label: 'API Keys',        icon: KeyRound },
  'platform-admin': { label: 'Platform Admin',   icon: ShieldCheck },
  activity:        { label: 'Activity Log',     icon: Activity },
};

// ---------------------------------------------------------------------------
// Separator
// ---------------------------------------------------------------------------
function Separator() {
  return (
    <span
      aria-hidden
      className="inline-block w-px h-3 bg-border/50 mx-1.5 align-middle"
    />
  );
}

// ---------------------------------------------------------------------------
// Live clock hook
// ---------------------------------------------------------------------------
function useLiveTime() {
  const [time, setTime] = useState('');
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setTime(
        now.toLocaleTimeString(undefined, {
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        }),
      );
    };
    tick();
    const id = setInterval(tick, 60_000);
    return () => clearInterval(id);
  }, []);
  return time;
}

// ---------------------------------------------------------------------------
// AppFooter
// ---------------------------------------------------------------------------
export function AppFooter() {
  const { workspace, currentSection, businesses, setCommandPaletteOpen } =
    useAppStore();

  const liveTime = useLiveTime();
  const [isOnline, setIsOnline] = useState(true);

  useEffect(() => {
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  const plan = workspace?.plan ?? 'Free';
  const workspaceName = workspace?.name ?? 'Personal Workspace';
  const businessCount = businesses.length;
  const meta = SECTION_META[currentSection] || { label: currentSection, icon: LayoutDashboard };
  const SectionIcon = meta.icon;

  return (
    <footer className="h-8 flex items-center shrink-0 px-3 bg-muted/30 border-t border-border/50 text-[11px] text-muted-foreground select-none">
      {/* ---- Left: workspace info ---- */}
      <div className="flex items-center gap-1.5 min-w-0">
        <Building2 className="w-3 h-3 shrink-0 text-muted-foreground" />
        <span className="truncate hover:text-foreground transition-colors cursor-default">
          {workspaceName}
        </span>
        <Badge
          variant="outline"
          className="ml-0.5 text-[9px] px-1.5 py-0 leading-4 h-auto"
        >
          {plan.charAt(0).toUpperCase() + plan.slice(1)}
        </Badge>
      </div>

      {/* ---- Center: current section (hidden on mobile) ---- */}
      <div className="hidden md:flex items-center gap-1.5 flex-1 justify-center">
        <SectionIcon className="w-3 h-3" />
        <span>{meta.label}</span>
        <Separator />
        <span>{businessCount} business{businessCount !== 1 ? 'es' : ''}</span>
      </div>

      {/* ---- Right: status + clock + shortcut ---- */}
      <div className="ml-auto flex items-center gap-0">
        {/* Connection status */}
        <span className="flex items-center gap-1.5">
          <span className={`w-1.5 h-1.5 rounded-full ${isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-muted-foreground/40'}`} />
          <span className="hidden sm:inline">{isOnline ? 'Online' : 'Offline'}</span>
        </span>

        <Separator />

        {/* Clock */}
        <span className="flex items-center gap-1">
          <Clock className="w-3 h-3" />
          <span>{liveTime}</span>
        </span>

        <Separator />

        {/* ⌘K shortcut hint */}
        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          className="flex items-center gap-1 hover:text-foreground transition-colors cursor-pointer"
          aria-label="Open command palette"
        >
          <kbd className="inline-flex items-center rounded border border-border/60 px-1 py-px font-mono text-[10px]">
            ⌘K
          </kbd>
        </button>
      </div>
    </footer>
  );
}

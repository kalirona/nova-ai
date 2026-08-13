'use client';

import { useState, useEffect } from 'react';
import { useAppStore } from '@/lib/store';
import { SIDEBAR_SECTIONS, BOTTOM_SECTIONS, ADMIN_SECTIONS, PLAN_DETAILS } from '@/lib/constants';
import { usePermission } from '@/hooks/use-permission';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  LayoutDashboard, Inbox, Bot, Building2, Globe, BookOpen, Image, MessageSquareCode,
  CreditCard, Settings, HelpCircle, Sparkles, LogOut, Moon, Sun, ChevronLeft, Zap,
  ShieldCheck, FlaskConical, Video, Workflow, Store, KeyRound, Activity as ActivityIcon,
  Cpu,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useTheme } from 'next-themes';
import { toast } from 'sonner';

type Section = typeof SIDEBAR_SECTIONS[number]['id'] | typeof BOTTOM_SECTIONS[number]['id'] | 'ai-infra';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard, Inbox, Bot, Building2, Globe, BookOpen, Image, MessageSquareCode,
  CreditCard, Settings, HelpCircle, ShieldCheck,
  FlaskConical, Video, Workflow, Store, KeyRound, Activity: ActivityIcon, Cpu,
};

const MORE_TOOLS: Array<{ id: string; label: string; icon: string }> = [
  { id: 'research', label: 'Research', icon: 'FlaskConical' },
  { id: 'videos', label: 'Video Studio', icon: 'Video' },
  { id: 'workflows', label: 'Workflows', icon: 'Workflow' },
  { id: 'marketplace', label: 'Marketplace', icon: 'Store' },
  { id: 'ai-infra', label: 'AI Infrastructure', icon: 'Cpu' },
  { id: 'activity', label: 'Activity Log', icon: 'Activity' },
];

const SECTION_GROUPS: Array<{ label?: string; items: readonly string[] }> = [
  { items: ['dashboard', 'conversations', 'assistant'] },
  { label: 'WORKSPACE', items: ['businesses', 'pages', 'knowledge'] },
  { label: 'CONTENT', items: ['media', 'chatbots'] },
];

const RING_MASK_STYLE = {
  WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
  WebkitMaskComposite: 'xor',
  maskComposite: 'exclude',
  padding: '1.5px',
} as React.CSSProperties;

const RING_GRADIENT = 'conic-gradient(from 0deg, transparent 0%, oklch(0.696 0.17 162.48 / 0.5) 50%, transparent 100%)';

function LogoIcon() {
  return (
    <div className="relative group/logo">
      <motion.div
        className="absolute -inset-[1px] rounded-lg"
        style={{ background: RING_GRADIENT, ...RING_MASK_STYLE }}
        animate={{ rotate: 360 }}
        transition={{ duration: 3, repeat: Infinity, ease: 'linear' }}
      />
      <div className="relative w-7 h-7 rounded-lg bh-gradient flex items-center justify-center bh-glow-sm transition-transform duration-200 group-hover/logo:scale-105">
        <Sparkles className="w-3.5 h-3.5 text-white" />
      </div>
    </div>
  );
}

interface AppSidebarProps {
  collapsed?: boolean;
}

export function AppSidebar({ collapsed = false }: AppSidebarProps) {
  const { currentSection, setCurrentSection, user, workspace, sidebarOpen, toggleSidebar, setView, setUser, setWorkspace, currentThreads, businesses, memberRole } = useAppStore();
  const { theme, setTheme } = useTheme();
  const can = usePermission();
  const canBilling = can('billing:read');
  const isPlatformAdmin = user?.role === 'owner' || user?.role === 'admin';

  // Conversation count for badge
  const [convCount, setConvCount] = useState<number | null>(null);
  useEffect(() => {
    let cancelled = false;
    const token = typeof window !== 'undefined' ? localStorage.getItem('bh_token') : null;
    if (!token) return;
    const fetchCount = async () => {
      try {
        const r = await fetch('/api/conversations/count', { headers: { authorization: `Bearer ${token}` } });
        if (cancelled) return;
        const d = await r.json();
        if (cancelled) return;
        setConvCount(d.activeCount ?? 0);
      } catch { /* ignore */ }
    };
    fetchCount();
    const interval = setInterval(fetchCount, 30000);
    return () => { cancelled = true; clearInterval(interval); };
  }, []);

  const handleLogout = async () => {
    const token = localStorage.getItem('bh_token');
    if (token) {
      try { await fetch('/api/auth/logout', { method: 'POST', headers: { authorization: `Bearer ${token}` } }); } catch {}
    }
    localStorage.removeItem('bh_token');
    setUser(null);
    setWorkspace(null);
    setView('auth');
    toast.success('Signed out');
  };

  const planKey = (workspace?.plan || 'free') as keyof typeof PLAN_DETAILS;
  const planCredits = PLAN_DETAILS[planKey]?.credits ?? 100;
  const isUnlimited = planCredits < 0;
  const credits = user?.credits ?? 0;
  const totalCredits = planCredits;
  const creditsPercent = isUnlimited ? 100 : Math.min(Math.max((credits / totalCredits) * 100, 0), 100);

  const NavItem = ({ section, isBottom = false }: { section: { id: string; label: string; icon: string }; isBottom?: boolean }) => {
    const Icon = ICON_MAP[section.icon] || LayoutDashboard;
    const isActive = currentSection === section.id;

    const btn = (
      <button
        onClick={() => setCurrentSection(section.id as Section)}
        className={`w-full flex items-center gap-3.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors duration-150 group relative overflow-hidden
          ${isActive
            ? 'text-bh font-semibold'
            : 'text-muted-foreground hover:text-foreground'
          }
          ${collapsed ? 'justify-center px-2' : ''}
        `}
        aria-current={isActive ? 'page' : undefined}
      >
        {isActive && (
          <motion.div
            layoutId="sidebar-active-bg"
            className="absolute inset-0 rounded-lg bg-bh/[0.08] z-0"
            transition={{ type: 'spring' as const, bounce: 0.2, duration: 0.4 }}
          />
        )}
        {isActive && (
          <motion.div
            layoutId="sidebar-active"
            className="absolute left-0 top-1/2 -translate-y-1/2 w-[2px] h-5 rounded-r-full bg-bh z-20"
            style={{ boxShadow: '0 0 8px oklch(0.696 0.17 162.48 / 0.4)' }}
            transition={{ type: 'spring' as const, bounce: 0.2, duration: 0.4 }}
          />
        )}

        {!isActive && (
          <span className="absolute inset-y-0 left-0 w-full -translate-x-full group-hover:translate-x-0 transition-transform duration-200 ease-out bg-accent/50" />
        )}

        <motion.span
          className="shrink-0 relative z-10 inline-flex"
          animate={isActive ? { scale: 1.15 } : { scale: 1 }}
          transition={{ type: 'spring' as const, bounce: 0.3, duration: 0.35 }}
        >
          <Icon className={`w-4 h-4 ${isActive ? 'text-bh' : ''}`} />
        </motion.span>
        {!collapsed && (
          <>
            <span className={`relative z-10 truncate ${isActive ? 'font-semibold' : ''}`}>{section.label}</span>
            {section.id === 'assistant' && currentThreads.length > 0 && (
              <Badge variant="secondary" className="ml-auto text-[10px] px-1.5 py-0 h-4 font-mono relative z-10">
                {currentThreads.length}
              </Badge>
            )}
            {section.id === 'businesses' && businesses.length > 0 && (
              <Badge variant="secondary" className="ml-auto text-[10px] px-1.5 py-0 h-4 font-mono relative z-10">
                {businesses.length}
              </Badge>
            )}
            {section.id === 'conversations' && (convCount ?? 0) > 0 && (
              <Badge className="ml-auto text-[10px] px-1.5 py-0 h-4 font-mono relative z-10 bg-emerald-500/10 text-emerald-600 border-0 hover:bg-emerald-500/20 badge-pulse">
                {convCount}
              </Badge>
            )}
          </>
        )}
        {collapsed && section.id === 'assistant' && currentThreads.length > 0 && (
          <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-bh" />
        )}
        {collapsed && section.id === 'conversations' && (convCount ?? 0) > 0 && (
          <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-emerald-500 badge-pulse" />
        )}
      </button>
    );

    if (collapsed) {
      return (
        <Tooltip>
          <TooltipTrigger asChild>{btn}</TooltipTrigger>
          <TooltipContent side="right" className="font-medium" aria-label={section.label}>{section.label}</TooltipContent>
        </Tooltip>
      );
    }
    return btn;
  };

  const renderSectionDivider = (label?: string) => {
    if (collapsed) {
      return <div className="w-1 h-1 bg-border rounded-full mx-auto my-3" />;
    }
    return (
      <div className="flex items-center gap-2 my-3 px-2">
        <div className="flex-1 h-px bg-border/50" />
        <span className="text-[9px] text-muted-foreground/50 uppercase tracking-widest select-none">{label}</span>
        <div className="flex-1 h-px bg-border/50" />
      </div>
    );
  };

  return (
    <div className={`h-screen flex flex-col bg-sidebar border-r border-sidebar-border transition-all duration-300 ${collapsed ? 'w-16' : 'w-64'}`}>
      {/* Header */}
      <div className={`flex items-center ${collapsed ? 'justify-center' : 'justify-between'} h-14 px-3 shrink-0`}>
        {!collapsed ? (
          <div className="flex items-center gap-2.5">
            <LogoIcon />
            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-sm tracking-tight">BusinessHub AI</span>
              <span className="text-[9px] font-medium px-1.5 py-0.5 rounded-full bg-bh/10 text-bh leading-none animate-pulse">v0.3</span>
            </div>
          </div>
        ) : (
          <LogoIcon />
        )}
        <Button
          variant="ghost"
          size="icon"
          className="w-7 h-7 shrink-0"
          onClick={toggleSidebar}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          <ChevronLeft className={`w-4 h-4 transition-transform ${collapsed ? 'rotate-180' : ''}`} />
        </Button>
      </div>

      {/* Credits pill + progress bar */}
      <div className={`shrink-0 ${collapsed ? 'px-2 pb-3' : 'px-3 pb-3'}`}>
        <motion.div
          className={`flex items-center gap-1.5 px-2 py-1 rounded-md transition-colors duration-300 ${
            credits < 20
              ? 'bg-rose-500/10 border border-rose-500/30'
              : 'bg-muted/30'
          }`}
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <Zap className={`w-3 h-3 shrink-0 ${credits < 20 ? 'text-rose-500' : 'text-amber-500'}`} />
          {!collapsed && (
            <span className={`text-[10px] truncate transition-colors duration-300 ${credits < 20 ? 'text-rose-500 font-medium' : 'text-muted-foreground'}`}>
              {isUnlimited ? `${credits} credits` : `${credits} of ${totalCredits}`}
            </span>
          )}
        </motion.div>
        {!isUnlimited && (
        <div className="h-[2px] w-full rounded-full bg-border/30 overflow-hidden mt-1">
          <motion.div
            className={`h-full rounded-full ${creditsPercent > 20 ? 'bg-bh' : 'bg-rose-500'}`}
            initial={{ width: 0 }}
            animate={{ width: `${creditsPercent}%` }}
            transition={{ duration: 0.6, ease: 'easeOut' as const }}
          />
        </div>
        )}
      </div>

      <Separator className="mx-3" />

      {/* Nav sections with group dividers */}
      <nav aria-label="Main navigation" className="flex-1 min-h-0">
      <ScrollArea className="h-full px-2.5 py-3">
        <div className="space-y-1">
          {SECTION_GROUPS.map((group, groupIdx) => (
            <div key={group.label || `group-${groupIdx}`}>
              {group.items.map((id) => {
                const section = SIDEBAR_SECTIONS.find((s) => s.id === id);
                if (!section) return null;
                return <NavItem key={section.id} section={section} />;
              })}
              {group.label && groupIdx < SECTION_GROUPS.length - 1 && renderSectionDivider(group.label)}
            </div>
          ))}
        </div>

        {/* More Tools */}
        {renderSectionDivider('TOOLS')}
        <div className="space-y-1">
          {MORE_TOOLS.map((section) => (
            <NavItem key={section.id} section={section} />
          ))}
        </div>

        <div className="border-t border-border/50 my-4" />

        <div className="space-y-1">
          {BOTTOM_SECTIONS.filter((section) => {
            if (section.id === 'billing') return canBilling;
            return true;
          }).map((section) => (
            <NavItem key={section.id} section={section} isBottom />
          ))}
        </div>

        {/* Admin-only section */}
        {isPlatformAdmin && (
          <>
            <div className="border-t border-amber-500/20 my-4" />
            <div className="space-y-1">
              {ADMIN_SECTIONS.map((section) => (
                <NavItem key={section.id} section={section} isBottom />
              ))}
            </div>
          </>
        )}
      </ScrollArea>
      </nav>

      {/* Bottom area */}
      <div className="border-t border-border/50 px-2 pb-4 shrink-0">
        <div className={`flex items-center gap-2 pt-2 ${collapsed ? 'justify-center' : 'px-1'}`}>
          {!collapsed && (
            <div className="flex-1 min-w-0 flex items-center gap-2">
              <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-medium truncate">{user?.name || 'User'}</p>
                <p className="text-[10px] text-muted-foreground truncate">{workspace?.name || 'Workspace'}</p>
              </div>
            </div>
          )}
          <div className="flex items-center gap-1">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" className="w-7 h-7 shrink-0 rounded-lg" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label="Toggle theme">
                  {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="right">Toggle theme</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" className="w-7 h-7 shrink-0 rounded-lg text-muted-foreground hover:text-destructive" onClick={handleLogout} aria-label="Sign out">
                  <LogOut className="w-3.5 h-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="right">Sign out</TooltipContent>
            </Tooltip>
          </div>
        </div>
      </div>
    </div>
  );
}

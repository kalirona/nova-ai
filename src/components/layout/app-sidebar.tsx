'use client';

import { useAppStore } from '@/lib/store';
import { SIDEBAR_SECTIONS, BOTTOM_SECTIONS } from '@/lib/constants';
import { usePermission } from '@/hooks/use-permission';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  LayoutDashboard, MessageSquare, FolderKanban, FileText, Search,
  Brain, Image, Video, Bot, Workflow, Store, CreditCard, Key,
  Settings, HelpCircle, Sparkles, LogOut, Moon, Sun, ChevronLeft, Zap,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useTheme } from 'next-themes';
import { toast } from 'sonner';

type Section = typeof SIDEBAR_SECTIONS[number]['id'] | typeof BOTTOM_SECTIONS[number]['id'];

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard, MessageSquare, FolderKanban, FileText, Search,
  Brain, Image, Video, Bot, Workflow, Store, CreditCard, Key,
  Settings, HelpCircle,
};

const SECTION_GROUPS: Array<{ label?: string; items: readonly string[] }> = [
  { items: ['dashboard', 'chat'] },
  { label: 'WORKSPACE', items: ['projects', 'documents', 'research', 'knowledge'] },
  { label: 'CREATIVE', items: ['images', 'videos'] },
  { label: 'PLATFORM', items: ['agents', 'workflows', 'marketplace'] },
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
      <div className="relative w-7 h-7 rounded-lg nova-gradient flex items-center justify-center nova-glow-sm transition-transform duration-200 group-hover/logo:scale-105">
        <Sparkles className="w-3.5 h-3.5 text-white" />
      </div>
    </div>
  );
}

interface AppSidebarProps {
  collapsed?: boolean;
}

export function AppSidebar({ collapsed = false }: AppSidebarProps) {
  const { currentSection, setCurrentSection, user, workspace, sidebarOpen, toggleSidebar, setView, setUser, setWorkspace, currentChats, projects } = useAppStore();
  const { theme, setTheme } = useTheme();
  const can = usePermission();
  const canBilling = can('billing:read');
  const canApiKeys = can('apikey:read');

  const handleLogout = async () => {
    const token = localStorage.getItem('nova_token');
    if (token) {
      try { await fetch('/api/auth/logout', { method: 'POST', headers: { authorization: `Bearer ${token}` } }); } catch {}
    }
    localStorage.removeItem('nova_token');
    setUser(null);
    setWorkspace(null);
    setView('auth');
    toast.success('Signed out');
  };

  const credits = user?.credits ?? 100;
  const totalCredits = 100;
  const creditsPercent = Math.min(Math.max((credits / totalCredits) * 100, 0), 100);

  const NavItem = ({ section, isBottom = false }: { section: { id: string; label: string; icon: string }; isBottom?: boolean }) => {
    const Icon = ICON_MAP[section.icon] || LayoutDashboard;
    const isActive = currentSection === section.id;

    const btn = (
      <button
        onClick={() => setCurrentSection(section.id as Section)}
        className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors duration-150 group relative overflow-hidden
          ${isActive
            ? 'text-nova font-semibold'
            : 'text-muted-foreground hover:text-foreground'
          }
          ${collapsed ? 'justify-center px-2' : ''}
        `}
        aria-current={isActive ? 'page' : undefined}
      >
        {isActive && (
          <motion.div
            layoutId="sidebar-active"
            className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full bg-nova z-20"
            style={{ boxShadow: '0 0 8px oklch(0.696 0.17 162.48 / 0.4)' }}
            transition={{ type: 'spring', bounce: 0.2, duration: 0.4 }}
          />
        )}

        {!isActive && (
          <span className="absolute inset-y-0 left-0 w-full -translate-x-full group-hover:translate-x-0 transition-transform duration-200 ease-out bg-accent/50" />
        )}

        <Icon className={`w-4 h-4 shrink-0 relative z-10 transition-transform duration-200 group-hover:scale-110 ${isActive ? 'text-nova' : ''}`} />
        {!collapsed && (
          <>
            <span className={`relative z-10 truncate ${isActive ? 'font-semibold' : ''}`}>{section.label}</span>
            {section.id === 'chat' && currentChats.length > 0 && (
              <Badge variant="secondary" className="ml-auto text-[10px] px-1.5 py-0 h-4 font-mono relative z-10">
                {currentChats.length}
              </Badge>
            )}
            {section.id === 'projects' && projects.length > 0 && (
              <Badge variant="secondary" className="ml-auto text-[10px] px-1.5 py-0 h-4 font-mono relative z-10">
                {projects.length}
              </Badge>
            )}
            {section.id === 'workflows' && (
              <Badge className="ml-auto text-[9px] px-1.5 py-0 h-4 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 relative z-10 hover:bg-emerald-500/15">
                New
              </Badge>
            )}
          </>
        )}
        {collapsed && section.id === 'chat' && currentChats.length > 0 && (
          <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-nova" />
        )}
        {collapsed && section.id === 'workflows' && (
          <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-emerald-500" />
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

  const SectionDivider = ({ label }: { label?: string }) => {
    if (collapsed) {
      return <div className="w-1 h-1 bg-border rounded-full mx-auto my-2" />;
    }
    return (
      <div className="flex items-center gap-2 my-2 px-2">
        <div className="flex-1 h-px bg-border/50" />
        <span className="text-[9px] text-muted-foreground/50 uppercase tracking-widest select-none">{label}</span>
        <div className="flex-1 h-px bg-border/50" />
      </div>
    );
  };

  return (
    <div className={`h-screen flex flex-col bg-sidebar border-r border-sidebar-border transition-all duration-300 ${collapsed ? 'w-16' : 'w-60'}`}>
      {/* Header */}
      <div className={`flex items-center ${collapsed ? 'justify-center' : 'justify-between'} h-14 px-3 shrink-0`}>
        {!collapsed ? (
          <div className="flex items-center gap-2.5">
            <LogoIcon />
            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-sm tracking-tight">Nova</span>
              <span className="text-[9px] font-medium px-1.5 py-0.5 rounded-full bg-nova/10 text-nova leading-none animate-pulse">v2.0</span>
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
      <div className={`shrink-0 ${collapsed ? 'px-2 pb-2' : 'px-3 pb-2'}`}>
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
              {credits} of {totalCredits} credits
            </span>
          )}
        </motion.div>
        <div className="h-[2px] w-full rounded-full bg-border/30 overflow-hidden mt-1">
          <motion.div
            className={`h-full rounded-full ${creditsPercent > 20 ? 'bg-nova' : 'bg-rose-500'}`}
            initial={{ width: 0 }}
            animate={{ width: `${creditsPercent}%` }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
          />
        </div>
      </div>

      <Separator className="mx-3" />

      {/* Nav sections with group dividers */}
      <nav aria-label="Main navigation" className="flex-1 min-h-0">
      <ScrollArea className="h-full px-2 py-2">
        <div className="space-y-0.5">
          {SECTION_GROUPS.map((group, groupIdx) => (
            <div key={group.label || `group-${groupIdx}`}>
              {group.items.map((id) => {
                const section = SIDEBAR_SECTIONS.find((s) => s.id === id);
                if (!section) return null;
                return <NavItem key={section.id} section={section} />;
              })}
              {group.label && groupIdx < SECTION_GROUPS.length - 1 && (
                <SectionDivider label={group.label} />
              )}
            </div>
          ))}
        </div>

        <div className="border-t border-border/50 my-3" />

        <div className="space-y-0.5">
          {BOTTOM_SECTIONS.filter((section) => {
            if (section.id === 'billing') return canBilling;
            if (section.id === 'api-keys') return canApiKeys;
            return true;
          }).map((section) => (
            <NavItem key={section.id} section={section} isBottom />
          ))}
        </div>
      </ScrollArea>
      </nav>

      {/* Bottom area */}
      <div className="border-t border-border/50 px-2 pb-3 shrink-0">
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

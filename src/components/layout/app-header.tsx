'use client';

import { useAppStore } from '@/lib/store';
import { ROLE_CONFIG } from '@/lib/permissions-client';
import { PLAN_DETAILS } from '@/lib/constants';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { NotificationCenter } from '@/components/layout/notification-center';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuLabel,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import {
  Sparkles, User, Moon, Sun, LogOut, ChevronRight, Zap, Settings,
  LayoutDashboard, Bot, Building2, Globe, Image as ImageIcon,
  Database, MessageSquareCode, CreditCard, HelpCircle, Activity,
  Check,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { useTheme } from 'next-themes';
import { useState, useEffect } from 'react';
import { authHeaders } from '@/hooks/use-auth-headers';
import type { Section } from '@/lib/types';

const SECTION_LABELS: Record<string, string> = {
  dashboard: 'Dashboard',
  conversations: 'Nova Chat',
  assistant: 'AI Employee',
  businesses: 'Businesses',
  documents: 'Documents',
  research: 'Research',
  knowledge: 'Knowledge Base',
  media: 'Media Library',
  videos: 'Video Studio',
  chatbots: 'AI Chatbots',
  workflows: 'Workflows',
  marketplace: 'Marketplace',
  pages: 'Websites',
  billing: 'Billing',
  'api-keys': 'API Keys',
  activity: 'Activity Log',
  settings: 'Settings',
  support: 'Support',
};

const SECTION_ICONS: Partial<Record<Section, React.ElementType>> = {
  dashboard: LayoutDashboard,
  assistant: Bot,
  businesses: Building2,
  pages: Globe,
  knowledge: Database,
  media: ImageIcon,
  chatbots: MessageSquareCode,
  billing: CreditCard,
  settings: Settings,
  support: HelpCircle,
  activity: Activity,
};

export function AppHeader() {
  const { currentSection, user, memberRole, workspace, setCurrentSection, setView, setUser, setWorkspace, setCommandPaletteOpen } = useAppStore();
  const roleConfig = ROLE_CONFIG[memberRole];
  const { theme, setTheme } = useTheme();
  const title = SECTION_LABELS[currentSection] || 'BusinessHub AI';

  const planKey = (workspace?.plan || 'free') as keyof typeof PLAN_DETAILS;
  const planCredits = PLAN_DETAILS[planKey]?.credits ?? 100;
  const isUnlimited = planCredits < 0;
  const credits = user?.credits ?? 0;
  const lowCredits = !isUnlimited && credits < 20;

  const SectionIcon = SECTION_ICONS[currentSection] || LayoutDashboard;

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

  // Workspace switcher
  const [otherWorkspaces, setOtherWorkspaces] = useState<Array<{ workspaceId: string; id: string; name: string; slug: string; role: string }>>([]);
  useEffect(() => {
    fetch('/api/workspaces/list', { headers: authHeaders() })
      .then((r) => r.json())
      .then((data) => { if (Array.isArray(data)) setOtherWorkspaces(data); })
      .catch(() => {});
  }, []);
  const switchWorkspace = (ws: typeof otherWorkspaces[0]) => {
    const token = localStorage.getItem('bh_token');
    if (!token) return;
    fetch('/api/workspaces/switch', {
      method: 'POST',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId: ws.workspaceId || ws.id }),
    })
      .then((r) => {
        if (r.ok) return r.json();
        throw new Error('Switch failed');
      })
      .then((session) => {
        setWorkspace(session.workspace);
        toast.success(`Switched to ${ws.name}`);
        // Reload to re-fetch all data with new workspace
        window.location.reload();
      })
      .catch(() => {
        toast.error('Failed to switch workspace');
      });
  };

  return (
    <header className="relative h-14 border-b border-border flex items-center justify-between px-4 md:px-6 shrink-0 bg-background/80 backdrop-blur-sm">
      {/* Gradient Accent Line */}
      <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-bh via-teal-400 to-emerald-400" />

      {/* Left side: Breadcrumbs */}
      <div className="flex items-center gap-3 min-w-0">
        <Breadcrumb className="hidden sm:block">
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink
                onClick={(e) => { e.preventDefault(); setCurrentSection('dashboard'); }}
                className="text-xs font-medium cursor-pointer"
              >
                <Sparkles className="w-3 h-3 mr-1 text-bh inline" />
                BusinessHub AI
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage className="text-xs font-medium flex items-center gap-1.5">
                <SectionIcon className="w-3 h-3 text-bh" />
                <span className="gradient-text">{title}</span>
              </BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        {/* Mobile: just show section title */}
        <h1 className="text-sm font-semibold sm:hidden truncate">{title}</h1>

        {/* Workspace Switcher */}
        {otherWorkspaces.length > 1 && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-border bg-muted/40 text-xs text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer shrink-0">
                <Building2 className="w-3 h-3" />
                <span className="max-w-[120px] truncate">{workspace?.name || 'Workspace'}</span>
                <ChevronRight className="w-2.5 h-2.5 rotate-90" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="center" className="w-56">
              <DropdownMenuLabel className="text-[10px] text-muted-foreground">Switch workspace</DropdownMenuLabel>
              {otherWorkspaces.map((ws) => (
                <DropdownMenuItem
                  key={ws.workspaceId}
                  className="text-xs cursor-pointer flex items-center justify-between"
                  onClick={() => switchWorkspace(ws)}
                >
                  <span className="truncate">{ws.name}</span>
                  {ws.workspaceId === workspace?.id && <Check className="w-3 h-3 text-bh shrink-0" />}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}

        {/* Cmd+K badge */}
        <button
          onClick={() => setCommandPaletteOpen(true)}
          className="hidden md:flex items-center gap-1.5 px-2 py-1 rounded-md border border-border bg-muted/40 text-[11px] text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer shrink-0"
        >
          <span className="text-xs">⌘K</span>
        </button>
      </div>

      {/* Right side: Credits + User Dropdown */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Notification Bell */}
        <NotificationCenter />

        {/* Credits Pill */}
        <Tooltip>
          <TooltipTrigger>
            <motion.div
              className={`hidden sm:flex items-center gap-1.5 rounded-full border px-2.5 py-1 ${
                lowCredits
                  ? 'bg-amber-500/10 border-amber-500/40'
                  : 'bg-muted/50 border-border/50'
              }`}
              animate={lowCredits ? { scale: [1, 1.04, 1] } : { scale: 1 }}
              transition={lowCredits ? { duration: 2, repeat: Infinity, ease: 'easeInOut' } : { duration: 0 }}
            >
              <Zap className="w-3 h-3 text-amber-500" />
              <span className={`text-[11px] font-medium tabular-nums ${lowCredits ? 'text-amber-600 dark:text-amber-400' : ''}`}>{credits}</span>
              {!isUnlimited && <span className="text-[10px] text-muted-foreground">/{planCredits}</span>}
              {isUnlimited && <span className="text-[10px] text-muted-foreground">∞</span>}
            </motion.div>
          </TooltipTrigger>
          <TooltipContent side="bottom">
            <p className="text-xs">{isUnlimited ? `${credits} credits (unlimited plan)` : `${credits} credits remaining`}</p>
          </TooltipContent>
        </Tooltip>

        {/* User Dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex items-center gap-2 rounded-lg hover:bg-accent transition-colors p-1 -m-1 cursor-pointer">
              <div className="relative">
                <Avatar className="w-7 h-7">
                  <AvatarFallback className="text-[10px] bg-bh/10 text-bh font-medium">
                    {user?.name?.slice(0, 2)?.toUpperCase() || 'U'}
                  </AvatarFallback>
                </Avatar>
                {/* Online Status Dot */}
                <div className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-emerald-500 border-2 border-background rounded-full" />
              </div>
              {roleConfig && (
                <Badge variant="outline" className={`text-[9px] px-1 py-0 h-4 rounded-full border-current/20 font-medium ${roleConfig.color} ${roleConfig.bgColor}`}>
                  {roleConfig.label}
                </Badge>
              )}
              <ChevronRight className="w-3 h-3 text-muted-foreground rotate-90" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuLabel className="text-xs">
              <div className="flex items-center gap-2 font-medium">
                {user?.name || 'User'}
                {user?.role && (
                  <span className="text-[9px] px-1.5 py-0.5 rounded-full border border-border font-medium text-muted-foreground">
                    {user.role}
                  </span>
                )}
              </div>
              <div className="text-muted-foreground font-normal truncate mt-0.5">{user?.email}</div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-xs cursor-pointer"
              onClick={() => setCurrentSection('settings')}
            >
              <User className="w-3.5 h-3.5 mr-2" />
              Profile & Settings
            </DropdownMenuItem>
            <DropdownMenuItem
              className="text-xs cursor-pointer"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5 mr-2" />
                  Light Mode
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 mr-2" />
                  Dark Mode
                </>
              )}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              className="text-xs cursor-pointer"
              onClick={handleLogout}
            >
              <LogOut className="w-3.5 h-3.5 mr-2" />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}

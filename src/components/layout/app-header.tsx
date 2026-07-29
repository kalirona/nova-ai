'use client';

import { useAppStore } from '@/lib/store';
import { ROLE_CONFIG } from '@/lib/permissions-client';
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
  LayoutDashboard, MessageSquare, FolderKanban, FileText, Search,
  Database, Image as ImageIcon, Video, Bot, Workflow, Store, CreditCard, Key, HelpCircle,
} from 'lucide-react';
import { useTheme } from 'next-themes';
import type { Section } from '@/lib/types';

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

const SECTION_ICONS: Record<Section, React.ElementType> = {
  dashboard: LayoutDashboard,
  chat: MessageSquare,
  projects: FolderKanban,
  documents: FileText,
  research: Search,
  knowledge: Database,
  images: ImageIcon,
  videos: Video,
  agents: Bot,
  workflows: Workflow,
  marketplace: Store,
  billing: CreditCard,
  'api-keys': Key,
  settings: Settings,
  support: HelpCircle,
};

export function AppHeader() {
  const { currentSection, user, memberRole, setCurrentSection, setView, setUser, setWorkspace, setCommandPaletteOpen } = useAppStore();
  const roleConfig = ROLE_CONFIG[memberRole];
  const { theme, setTheme } = useTheme();
  const title = SECTION_LABELS[currentSection] || 'Nova';

  const credits = user?.credits ?? 100;
  const totalCredits = 100;
  const lowCredits = credits < 20;

  const SectionIcon = SECTION_ICONS[currentSection] || LayoutDashboard;

  const handleLogout = async () => {
    const token = localStorage.getItem('nova_token');
    if (token) {
      try { await fetch('/api/auth/logout', { method: 'POST', headers: { authorization: `Bearer ${token}` } }); } catch {}
    }
    localStorage.removeItem('nova_token');
    setUser(null);
    setWorkspace(null);
    setView('auth');
  };

  return (
    <header className="relative h-14 border-b border-border flex items-center justify-between px-4 md:px-6 shrink-0 bg-background/80 backdrop-blur-sm">
      {/* Gradient Accent Line */}
      <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-nova via-teal-400 to-emerald-400" />

      {/* Left side: Breadcrumbs */}
      <div className="flex items-center gap-3 min-w-0">
        <Breadcrumb className="hidden sm:block">
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink
                onClick={(e) => { e.preventDefault(); setCurrentSection('dashboard'); }}
                className="text-xs font-medium cursor-pointer"
              >
                <Sparkles className="w-3 h-3 mr-1 text-nova inline" />
                Nova
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage className="text-xs font-medium flex items-center gap-1.5">
                <SectionIcon className="w-3 h-3 text-nova" />
                <span className="gradient-text">{title}</span>
              </BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        {/* Mobile: just show section title */}
        <h1 className="text-sm font-semibold sm:hidden truncate">{title}</h1>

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
          <TooltipTrigger asChild>
            <div className={`hidden sm:flex items-center gap-1.5 rounded-full bg-muted/50 border px-2.5 py-1 ${lowCredits ? 'border-rose-500/30' : 'border-border/50'}`}>
              <Zap className="w-3 h-3 text-amber-500" />
              <span className={`text-[11px] font-medium tabular-nums ${lowCredits ? 'text-rose-500' : ''}`}>{credits}</span>
              <span className="text-[10px] text-muted-foreground">/{totalCredits}</span>
            </div>
          </TooltipTrigger>
          <TooltipContent side="bottom">
            <p className="text-xs">AI Credits remaining</p>
          </TooltipContent>
        </Tooltip>

        {/* User Dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex items-center gap-2 rounded-lg hover:bg-accent transition-colors p-1 -m-1 cursor-pointer">
              <div className="relative">
                <Avatar className="w-7 h-7">
                  <AvatarFallback className="text-[10px] bg-nova/10 text-nova font-medium">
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
              onClick={() => setCurrentSection('settings')}
            >
              <Settings className="w-3.5 h-3.5 mr-2" />
              Manage Account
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

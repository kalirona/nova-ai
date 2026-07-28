'use client';

import { useAppStore } from '@/lib/store';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Progress } from '@/components/ui/progress';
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
import { Sparkles, User, Moon, Sun, LogOut, ChevronRight } from 'lucide-react';
import { useTheme } from 'next-themes';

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
  const { currentSection, user, setCurrentSection, setView, setUser, setWorkspace, setCommandPaletteOpen } = useAppStore();
  const { theme, setTheme } = useTheme();
  const title = SECTION_LABELS[currentSection] || 'Nova';

  const credits = user?.credits ?? 100;
  const totalCredits = 100;
  const creditsPercent = Math.min(Math.max((credits / totalCredits) * 100, 0), 100);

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
    <header className="h-14 border-b border-border flex items-center justify-between px-4 md:px-6 shrink-0 bg-background/80 backdrop-blur-sm">
      {/* Left side: Breadcrumbs */}
      <div className="flex items-center gap-3 min-w-0">
        <Breadcrumb className="hidden sm:block">
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink
                href="#"
                onClick={(e) => { e.preventDefault(); setCurrentSection('dashboard'); }}
                className="text-xs font-medium"
              >
                <Sparkles className="w-3 h-3 mr-1 text-nova inline" />
                Nova
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage className="text-xs font-medium">{title}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        {/* Mobile: just show section title */}
        <h1 className="text-sm font-semibold sm:hidden truncate">{title}</h1>

        {/* ⌘K badge */}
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

        {/* Credits progress bar */}
        <div className="hidden sm:flex items-center gap-2 min-w-0">
          <div className="w-20">
            <Progress
              value={creditsPercent}
              className={`h-1.5 ${creditsPercent > 20 ? '[&>div]:bg-nova' : '[&>div]:bg-rose-500'}`}
            />
          </div>
          <span className="text-[11px] text-muted-foreground whitespace-nowrap">
            {credits}/{totalCredits}
          </span>
        </div>

        {/* User Dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex items-center gap-2 rounded-lg hover:bg-accent transition-colors p-1 -m-1 cursor-pointer">
              <Avatar className="w-7 h-7">
                <AvatarFallback className="text-[10px] bg-nova/10 text-nova font-medium">
                  {user?.name?.slice(0, 2)?.toUpperCase() || 'U'}
                </AvatarFallback>
              </Avatar>
              <ChevronRight className="w-3 h-3 text-muted-foreground rotate-90" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuLabel className="text-xs">
              <div className="font-medium">{user?.name || 'User'}</div>
              <div className="text-muted-foreground font-normal truncate">{user?.email}</div>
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

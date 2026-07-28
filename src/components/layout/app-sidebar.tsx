'use client';

import { useAppStore } from '@/lib/store';
import { SIDEBAR_SECTIONS, BOTTOM_SECTIONS } from '@/lib/constants';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import {
  LayoutDashboard, MessageSquare, FolderKanban, FileText, Search,
  Brain, Image, Video, Bot, Workflow, Store, CreditCard, Key,
  Settings, HelpCircle, Sparkles, LogOut, Moon, Sun, ChevronLeft,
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

interface AppSidebarProps {
  collapsed?: boolean;
}

export function AppSidebar({ collapsed = false }: AppSidebarProps) {
  const { currentSection, setCurrentSection, user, workspace, sidebarOpen, toggleSidebar, setView, setUser, setWorkspace, currentChats, projects } = useAppStore();
  const { theme, setTheme } = useTheme();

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

  // Credits usage calculation
  const credits = user?.credits ?? 100;
  const totalCredits = 100;
  const creditsPercent = Math.min(Math.max((credits / totalCredits) * 100, 0), 100);

  const NavItem = ({ section, isBottom = false }: { section: { id: string; label: string; icon: string }; isBottom?: boolean }) => {
    const Icon = ICON_MAP[section.icon] || LayoutDashboard;
    const isActive = currentSection === section.id;

    const btn = (
      <button
        onClick={() => setCurrentSection(section.id as Section)}
        className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-150 group relative
          ${isActive
            ? 'bg-nova/10 text-nova'
            : 'text-muted-foreground hover:text-foreground hover:bg-accent'
          }
          ${collapsed ? 'justify-center px-2' : ''}
        `}
      >
        {isActive && (
          <motion.div
            layoutId="sidebar-active"
            className="absolute inset-0 bg-nova/10 rounded-lg pointer-events-none"
            transition={{ type: 'spring', bounce: 0.2, duration: 0.4 }}
          />
        )}
        <Icon className={`w-4 h-4 shrink-0 relative z-10 ${isActive ? 'text-nova' : ''}`} />
        {!collapsed && (
          <>
            <span className="relative z-10 truncate">{section.label}</span>
            {/* Badge for AI Chat - total chats count */}
            {section.id === 'chat' && currentChats.length > 0 && (
              <Badge variant="secondary" className="ml-auto text-[10px] px-1.5 py-0 h-4 font-mono relative z-10">
                {currentChats.length}
              </Badge>
            )}
            {/* Badge for Projects - projects count */}
            {section.id === 'projects' && projects.length > 0 && (
              <Badge variant="secondary" className="ml-auto text-[10px] px-1.5 py-0 h-4 font-mono relative z-10">
                {projects.length}
              </Badge>
            )}
            {/* New badge for Workflows */}
            {section.id === 'workflows' && (
              <Badge className="ml-auto text-[9px] px-1.5 py-0 h-4 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 relative z-10 hover:bg-emerald-500/15">
                New
              </Badge>
            )}
          </>
        )}
        {/* Collapsed mode: show small dot indicators */}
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
          <TooltipContent side="right" className="font-medium">{section.label}</TooltipContent>
        </Tooltip>
      );
    }
    return btn;
  };

  return (
    <div className={`h-screen flex flex-col bg-sidebar border-r border-sidebar-border transition-all duration-300 ${collapsed ? 'w-16' : 'w-60'}`}>
      {/* Header */}
      <div className={`flex items-center ${collapsed ? 'justify-center' : 'justify-between'} h-14 px-3 shrink-0`}>
        {!collapsed && (
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg nova-gradient flex items-center justify-center nova-glow-sm">
              <Sparkles className="w-3.5 h-3.5 text-white" />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-sm tracking-tight">Nova</span>
              <span className="text-[9px] font-medium px-1.5 py-0.5 rounded-full bg-nova/10 text-nova leading-none">v2.0</span>
            </div>
          </div>
        )}
        <Button
          variant="ghost"
          size="icon"
          className="w-7 h-7 shrink-0"
          onClick={toggleSidebar}
        >
          <ChevronLeft className={`w-4 h-4 transition-transform ${collapsed ? 'rotate-180' : ''}`} />
        </Button>
      </div>

      {/* Credits usage bar (2px thin progress bar) */}
      <div className="px-3 pb-1 shrink-0">
        <div className="h-[2px] w-full rounded-full bg-border/50 overflow-hidden">
          <motion.div
            className={`h-full rounded-full ${creditsPercent > 20 ? 'bg-nova' : 'bg-rose-500'}`}
            initial={{ width: 0 }}
            animate={{ width: `${creditsPercent}%` }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
          />
        </div>
        {!collapsed && (
          <p className="text-[10px] text-muted-foreground mt-0.5 mb-1">
            {credits} of {totalCredits} credits
          </p>
        )}
      </div>

      <Separator className="mx-3" />

      {/* Nav sections */}
      <ScrollArea className="flex-1 px-2 py-2">
        <div className="space-y-0.5">
          {SIDEBAR_SECTIONS.map((section) => (
            <NavItem key={section.id} section={section} />
          ))}
        </div>

        <Separator className="my-3" />

        <div className="space-y-0.5">
          {BOTTOM_SECTIONS.map((section) => (
            <NavItem key={section.id} section={section} isBottom />
          ))}
        </div>
      </ScrollArea>

      {/* Bottom area */}
      <div className="px-2 pb-3 space-y-1 shrink-0">
        <Separator className="mb-2" />
        <div className={`flex items-center gap-2 ${collapsed ? 'justify-center' : 'px-1'}`}>
          {!collapsed && (
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium truncate">{user?.name || 'User'}</p>
              <p className="text-[10px] text-muted-foreground truncate">{workspace?.name || 'Workspace'}</p>
            </div>
          )}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon" className="w-7 h-7 shrink-0" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
                {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">Toggle theme</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon" className="w-7 h-7 shrink-0 text-muted-foreground hover:text-destructive" onClick={handleLogout}>
                <LogOut className="w-3.5 h-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">Sign out</TooltipContent>
          </Tooltip>
        </div>
      </div>
    </div>
  );
}

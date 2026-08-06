'use client';

import { useEffect, useCallback, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard,
  Bot,
  Building2,
  Globe,
  BookOpen,
  Image,
  MessageSquareCode,
  CreditCard,
  Settings,
  HelpCircle,
  Plus,
  MessageSquarePlus,
  FilePlus,
  Sparkles,
  Activity,
  Cpu,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import {
  CommandDialog,
  CommandInput,
  CommandList,
  CommandGroup,
  CommandItem,
  CommandEmpty,
  CommandSeparator,
} from '@/components/ui/command';
import { useAppStore } from '@/lib/store';
import type { Section } from '@/lib/types';

interface NavSection {
  id: Section;
  label: string;
  icon: LucideIcon;
}

interface QuickAction {
  id: string;
  label: string;
  icon: LucideIcon;
  shortcut?: string;
  action: () => void;
}

const NAV_SECTIONS: NavSection[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'assistant', label: 'AI Assistant', icon: Bot },
  { id: 'businesses', label: 'Businesses', icon: Building2 },
  { id: 'pages', label: 'Websites', icon: Globe },
  { id: 'knowledge', label: 'Knowledge Base', icon: BookOpen },
  { id: 'media', label: 'Media Library', icon: Image },
  { id: 'chatbots', label: 'AI Chatbots', icon: MessageSquareCode },
  { id: 'billing', label: 'Billing', icon: CreditCard },
  { id: 'settings', label: 'Settings', icon: Settings },
  { id: 'support', label: 'Support', icon: HelpCircle },
  { id: 'activity', label: 'Activity Log', icon: Activity },
  { id: 'ai-infra', label: 'AI Infrastructure', icon: Cpu },
];

const groupVariants = {
  hidden: { opacity: 0, y: 8 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { staggerChildren: 0.03, duration: 0.15 },
  },
  exit: {
    opacity: 0,
    y: -4,
    transition: { duration: 0.1 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, x: -8 },
  visible: { opacity: 1, x: 0, transition: { duration: 0.15 } },
  exit: { opacity: 0, x: 8, transition: { duration: 0.08 } },
};

const GROUP_HEADING_CLASS =
  '[&_[cmdk-group-heading]]:pl-3 [&_[cmdk-group-heading]]:border-l-2 [&_[cmdk-group-heading]]:border-bh/30';

export function CommandPalette() {
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    setCurrentSection,
    setSelectedThreadId,
    setSelectedPageId,
    setSelectedBusinessId,
    currentSection,
    currentThreads,
    businesses,
  } = useAppStore();

  const [searchQuery, setSearchQuery] = useState('');
  const recentSectionsRef = useRef<string[]>([]);
  const [recentSections, setRecentSections] = useState<NavSection[]>([]);

  // Track recent sections when palette opens
  useEffect(() => {
    if (commandPaletteOpen && currentSection) {
      const sections = recentSectionsRef.current;
      const filtered = sections.filter((s) => s !== currentSection);
      filtered.unshift(currentSection);
      recentSectionsRef.current = filtered.slice(0, 5);
      setRecentSections(
        recentSectionsRef.current
          .slice(0, 3)
          .map((id) => NAV_SECTIONS.find((s) => s.id === id))
          .filter((s): s is NavSection => s !== undefined),
      );
    }
  }, [commandPaletteOpen, currentSection]);

  const handleOpenChange = useCallback(
    (open: boolean) => {
      setCommandPaletteOpen(open);
      if (!open) {
        setSearchQuery('');
      }
    },
    [setCommandPaletteOpen],
  );

  const quickActions: QuickAction[] = useMemo(
    () => [
      {
        id: 'new-chat',
        label: 'New Chat',
        icon: MessageSquarePlus,
        shortcut: '\u2318N',
        action: () => {
          setSelectedThreadId(null);
          setCurrentSection('assistant');
        },
      },
      {
        id: 'new-project',
        label: 'Go to Businesses',
        icon: Plus,
        action: () => {
          setCurrentSection('businesses');
        },
      },
      {
        id: 'new-document',
        label: 'Go to Pages',
        icon: FilePlus,
        action: () => {
          setSelectedPageId(null);
          setCurrentSection('pages');
        },
      },
      {
        id: 'generate-image',
        label: 'Go to Media Library',
        icon: Sparkles,
        action: () => {
          setCurrentSection('media');
        },
      },
    ],
    [setCurrentSection, setSelectedThreadId, setSelectedPageId],
  );

  const recentChats = useMemo(() => currentThreads.slice(0, 3), [currentThreads]);
  const recentProjects = useMemo(() => businesses.slice(0, 3), [businesses]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(!commandPaletteOpen);
      }
      if ((e.metaKey || e.ctrlKey) && e.key === 'n') {
        e.preventDefault();
        setSelectedThreadId(null);
        setCurrentSection('assistant');
        setCommandPaletteOpen(false);
      }
    },
    [commandPaletteOpen, setCommandPaletteOpen, setSelectedThreadId, setCurrentSection],
  );

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  const handleNavSelect = useCallback(
    (section: Section) => {
      setCurrentSection(section);
      setCommandPaletteOpen(false);
    },
    [setCurrentSection, setCommandPaletteOpen],
  );

  const handleQuickAction = useCallback(
    (action: () => void) => {
      action();
      setCommandPaletteOpen(false);
    },
    [setCommandPaletteOpen],
  );

  const handleChatSelect = useCallback(
    (threadId: string) => {
      setSelectedThreadId(threadId);
      setCurrentSection('assistant');
      setCommandPaletteOpen(false);
    },
    [setSelectedThreadId, setCurrentSection, setCommandPaletteOpen],
  );

  const handleProjectSelect = useCallback(
    (businessId: string) => {
      setSelectedBusinessId(businessId);
      setCurrentSection('businesses');
      setCommandPaletteOpen(false);
    },
    [setSelectedBusinessId, setCurrentSection, setCommandPaletteOpen],
  );

  return (
    <CommandDialog
      open={commandPaletteOpen}
      onOpenChange={handleOpenChange}
      title="Command Palette"
      description="Search navigation and actions..."
      showCloseButton={false}
      className="relative sm:max-w-[540px]"
    >
      {/* Gradient accent line at top of dialog */}
      <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-bh via-teal-400 to-emerald-400 z-10 pointer-events-none" />

      <CommandInput
        placeholder="Type a command or search..."
        className="text-sm"
        onValueChange={setSearchQuery}
      />
      <CommandList className="max-h-[380px]">
        <CommandEmpty>
          {searchQuery
            ? `No results found for "${searchQuery}"`
            : 'No results found.'}
        </CommandEmpty>

        {/* Recent Sections */}
        {recentSections.length > 0 && (
          <AnimatePresence mode="wait">
            <motion.div
              key="recent-group"
              variants={groupVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
            >
              <CommandGroup heading="Recent" className={GROUP_HEADING_CLASS}>
                {recentSections.map((section) => {
                  const Icon = section.icon;
                  return (
                    <motion.div
                      key={`recent-${section.id}`}
                      variants={itemVariants}
                    >
                      <CommandItem
                        value={section.label}
                        onSelect={() => handleNavSelect(section.id)}
                        className="cursor-pointer"
                      >
                        <Icon className="size-4 text-bh" />
                        <span>{section.label}</span>
                      </CommandItem>
                    </motion.div>
                  );
                })}
              </CommandGroup>
            </motion.div>
          </AnimatePresence>
        )}

        {/* Recent Chats */}
        {recentChats.length > 0 && (
          <AnimatePresence mode="wait">
            <motion.div
              key="recent-chats-group"
              variants={groupVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
            >
              <CommandGroup
                heading="Recent Threads"
                className={GROUP_HEADING_CLASS}
              >
                {recentChats.map((chat) => (
                  <motion.div
                    key={`thread-${chat.id}`}
                    variants={itemVariants}
                  >
                    <CommandItem
                      value={chat.title}
                      onSelect={() => handleChatSelect(chat.id)}
                      className="cursor-pointer"
                    >
                      <Bot className="size-4 text-bh" />
                      <span className="truncate">{chat.title}</span>
                    </CommandItem>
                  </motion.div>
                ))}
              </CommandGroup>
            </motion.div>
          </AnimatePresence>
        )}

        {/* Businesses */}
        {recentProjects.length > 0 && (
          <AnimatePresence mode="wait">
            <motion.div
              key="businesses-group"
              variants={groupVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
            >
              <CommandGroup heading="Businesses" className={GROUP_HEADING_CLASS}>
                {recentProjects.map((project) => (
                  <motion.div
                    key={`project-${project.id}`}
                    variants={itemVariants}
                  >
                    <CommandItem
                      value={project.name}
                      onSelect={() => handleProjectSelect(project.id)}
                      className="cursor-pointer"
                    >
                      <Building2 className="size-4 text-bh" />
                      <span className="truncate">{project.name}</span>
                    </CommandItem>
                  </motion.div>
                ))}
              </CommandGroup>
            </motion.div>
          </AnimatePresence>
        )}

        <CommandSeparator />

        <AnimatePresence mode="wait">
          <motion.div
            key="nav-group"
            variants={groupVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
          >
            <CommandGroup
              heading="Navigation"
              className={GROUP_HEADING_CLASS}
            >
              {NAV_SECTIONS.map((section) => {
                const Icon = section.icon;
                return (
                  <motion.div key={section.id} variants={itemVariants}>
                    <CommandItem
                      value={section.label}
                      onSelect={() => handleNavSelect(section.id)}
                      className="cursor-pointer"
                    >
                      <Icon className="size-4 text-bh" />
                      <span>{section.label}</span>
                    </CommandItem>
                  </motion.div>
                );
              })}
            </CommandGroup>
          </motion.div>
        </AnimatePresence>

        <CommandSeparator />

        <AnimatePresence mode="wait">
          <motion.div
            key="actions-group"
            variants={groupVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
          >
            <CommandGroup
              heading="Quick Actions"
              className={GROUP_HEADING_CLASS}
            >
              {quickActions.map((action) => {
                const Icon = action.icon;
                return (
                  <motion.div key={action.id} variants={itemVariants}>
                    <CommandItem
                      value={action.label}
                      onSelect={() => handleQuickAction(action.action)}
                      className="cursor-pointer"
                    >
                      <Icon className="size-4 text-bh" />
                      <span>{action.label}</span>
                      {action.shortcut && (
                        <span className="ml-auto text-xs text-muted-foreground">
                          {action.shortcut}
                        </span>
                      )}
                    </CommandItem>
                  </motion.div>
                );
              })}
            </CommandGroup>
          </motion.div>
        </AnimatePresence>
      </CommandList>

      <div className="border-t px-4 py-2 text-xs text-muted-foreground flex items-center justify-between">
        <span className="flex items-center gap-1">
          <kbd className="rounded border border-border/50 bg-muted/80 px-1 py-0.5 font-mono text-[10px]">
            &uarr;&darr;
          </kbd>
          <span>navigate</span>
        </span>
        <span className="flex items-center gap-1">
          <kbd className="rounded border border-border/50 bg-muted/80 px-1 py-0.5 font-mono text-[10px]">
            &crarr;
          </kbd>
          <span>select</span>
        </span>
        <span className="flex items-center gap-1">
          <kbd className="rounded border border-border/50 bg-muted/80 px-1 py-0.5 font-mono text-[10px]">
            esc
          </kbd>
          <span>close</span>
        </span>
        <span className="flex items-center gap-1">
          <kbd className="rounded border border-border/50 bg-muted/80 px-1 py-0.5 font-mono text-[10px]">
            {'\u2318'}N
          </kbd>
          <span>new</span>
        </span>
      </div>
    </CommandDialog>
  );
}

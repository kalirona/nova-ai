'use client';

import { useEffect, useCallback, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard,
  MessageSquare,
  FolderKanban,
  FileText,
  Search,
  Brain,
  Image,
  Video,
  Bot,
  Workflow,
  Store,
  CreditCard,
  Key,
  Settings,
  HelpCircle,
  Plus,
  MessageSquarePlus,
  FilePlus,
  Sparkles,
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
  { id: 'chat', label: 'AI Chat', icon: MessageSquare },
  { id: 'projects', label: 'Projects', icon: FolderKanban },
  { id: 'documents', label: 'Documents', icon: FileText },
  { id: 'research', label: 'Research', icon: Search },
  { id: 'knowledge', label: 'Knowledge Base', icon: Brain },
  { id: 'images', label: 'Image Studio', icon: Image },
  { id: 'videos', label: 'Video Studio', icon: Video },
  { id: 'agents', label: 'AI Agents', icon: Bot },
  { id: 'workflows', label: 'Workflows', icon: Workflow },
  { id: 'marketplace', label: 'Marketplace', icon: Store },
  { id: 'billing', label: 'Billing', icon: CreditCard },
  { id: 'api-keys', label: 'API Keys', icon: Key },
  { id: 'settings', label: 'Settings', icon: Settings },
  { id: 'support', label: 'Support', icon: HelpCircle },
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
  '[&_[cmdk-group-heading]]:pl-3 [&_[cmdk-group-heading]]:border-l-2 [&_[cmdk-group-heading]]:border-nova/30';

export function CommandPalette() {
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    setCurrentSection,
    setSelectedChatId,
    setSelectedDocumentId,
    setSelectedProjectId,
    currentSection,
    currentChats,
    projects,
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
          setSelectedChatId(null);
          setCurrentSection('chat');
        },
      },
      {
        id: 'new-project',
        label: 'New Project',
        icon: Plus,
        action: () => {
          setCurrentSection('projects');
        },
      },
      {
        id: 'new-document',
        label: 'New Document',
        icon: FilePlus,
        action: () => {
          setSelectedDocumentId(null);
          setCurrentSection('documents');
        },
      },
      {
        id: 'generate-image',
        label: 'Generate Image',
        icon: Sparkles,
        action: () => {
          setCurrentSection('images');
        },
      },
    ],
    [setCurrentSection, setSelectedChatId, setSelectedDocumentId],
  );

  const recentChats = useMemo(() => currentChats.slice(0, 3), [currentChats]);
  const recentProjects = useMemo(() => projects.slice(0, 3), [projects]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(!commandPaletteOpen);
      }
      if ((e.metaKey || e.ctrlKey) && e.key === 'n') {
        e.preventDefault();
        setSelectedChatId(null);
        setCurrentSection('chat');
        setCommandPaletteOpen(false);
      }
    },
    [commandPaletteOpen, setCommandPaletteOpen, setSelectedChatId, setCurrentSection],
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
    (chatId: string) => {
      setSelectedChatId(chatId);
      setCurrentSection('chat');
      setCommandPaletteOpen(false);
    },
    [setSelectedChatId, setCurrentSection, setCommandPaletteOpen],
  );

  const handleProjectSelect = useCallback(
    (projectId: string) => {
      setSelectedProjectId(projectId);
      setCurrentSection('projects');
      setCommandPaletteOpen(false);
    },
    [setSelectedProjectId, setCurrentSection, setCommandPaletteOpen],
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
      <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-nova via-teal-400 to-emerald-400 z-10 pointer-events-none" />

      <CommandInput
        placeholder="Type a command or search..."
        className="text-sm"
        onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
          setSearchQuery(e.currentTarget.value)
        }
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
                        <Icon className="size-4 text-nova" />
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
                heading="Recent Chats"
                className={GROUP_HEADING_CLASS}
              >
                {recentChats.map((chat) => (
                  <motion.div
                    key={`chat-${chat.id}`}
                    variants={itemVariants}
                  >
                    <CommandItem
                      value={chat.title}
                      onSelect={() => handleChatSelect(chat.id)}
                      className="cursor-pointer"
                    >
                      <MessageSquare className="size-4 text-nova" />
                      <span className="truncate">{chat.title}</span>
                    </CommandItem>
                  </motion.div>
                ))}
              </CommandGroup>
            </motion.div>
          </AnimatePresence>
        )}

        {/* Projects */}
        {recentProjects.length > 0 && (
          <AnimatePresence mode="wait">
            <motion.div
              key="projects-group"
              variants={groupVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
            >
              <CommandGroup heading="Projects" className={GROUP_HEADING_CLASS}>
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
                      <FolderKanban className="size-4 text-nova" />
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
                      <Icon className="size-4 text-nova" />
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
                      <Icon className="size-4 text-nova" />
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

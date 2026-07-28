'use client';

import { useEffect, useCallback, useMemo } from 'react';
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

export function CommandPalette() {
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    setCurrentSection,
    setSelectedChatId,
    setSelectedDocumentId,
  } = useAppStore();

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

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(!commandPaletteOpen);
      }
    },
    [commandPaletteOpen, setCommandPaletteOpen],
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

  return (
    <CommandDialog
      open={commandPaletteOpen}
      onOpenChange={setCommandPaletteOpen}
      title="Command Palette"
      description="Search navigation and actions..."
      showCloseButton={false}
      className="sm:max-w-[540px]"
    >
      <CommandInput
        placeholder="Type a command or search..."
        className="text-sm"
      />
      <CommandList className="max-h-[380px]">
        <CommandEmpty>No results found.</CommandEmpty>

        <AnimatePresence mode="wait">
          <motion.div
            key="nav-group"
            variants={groupVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
          >
            <CommandGroup heading="Navigation">
              {NAV_SECTIONS.map((section) => {
                const Icon = section.icon;
                return (
                  <motion.div
                    key={section.id}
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

        <CommandSeparator />

        <AnimatePresence mode="wait">
          <motion.div
            key="actions-group"
            variants={groupVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
          >
            <CommandGroup heading="Quick Actions">
              {quickActions.map((action) => {
                const Icon = action.icon;
                return (
                  <motion.div
                    key={action.id}
                    variants={itemVariants}
                  >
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
          <kbd className="rounded border bg-muted px-1 py-0.5 font-mono text-[10px]">
            &uarr;&darr;
          </kbd>
          <span>navigate</span>
        </span>
        <span className="flex items-center gap-1">
          <kbd className="rounded border bg-muted px-1 py-0.5 font-mono text-[10px]">
            &crarr;
          </kbd>
          <span>select</span>
        </span>
        <span className="flex items-center gap-1">
          <kbd className="rounded border bg-muted px-1 py-0.5 font-mono text-[10px]">
            esc
          </kbd>
          <span>close</span>
        </span>
      </div>
    </CommandDialog>
  );
}

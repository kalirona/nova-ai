'use client';

import { useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTheme } from 'next-themes';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogOverlay,
  DialogPortal,
} from '@/components/ui/dialog';
import { useAppStore } from '@/lib/store';
import type { Section } from '@/lib/types';
import { Keyboard } from 'lucide-react';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
interface ShortcutItem {
  keys: string[];
  description: string;
}

interface ShortcutGroup {
  label: string;
  items: ShortcutItem[];
}

// ---------------------------------------------------------------------------
// Shortcut definitions
// ---------------------------------------------------------------------------
const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    label: 'Navigation',
    items: [
      { keys: ['⌘', 'K'], description: 'Command Palette' },
      { keys: ['⌘', '1'], description: 'Dashboard' },
      { keys: ['⌘', '2'], description: 'Nova Chat' },
      { keys: ['⌘', '3'], description: 'AI Employee' },
      { keys: ['⌘', '4'], description: 'Businesses' },
      { keys: ['⌘', '.'], description: 'Settings' },
      { keys: ['?'], description: 'Show Shortcuts' },
    ],
  },
  {
    label: 'Actions',
    items: [
      { keys: ['⌘', 'N'], description: 'New Chat' },
      { keys: ['⌘', 'B'], description: 'Toggle Sidebar' },
      { keys: ['⌘', '\\'], description: 'Toggle Theme' },
    ],
  },
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function isEditableTarget(target: EventTarget | null): boolean {
  if (!target || !(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  return false;
}

/** Detect Mac vs other platforms for key display */
function isMac(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Mac|iPod|iPhone|iPad/.test(navigator.userAgent);
}

// ---------------------------------------------------------------------------
// Kbd component
// ---------------------------------------------------------------------------
function KbdCombo({ keys }: { keys: string[] }) {
  const mac = isMac();
  return (
    <span className="flex items-center gap-0.5">
      {keys.map((key, i) => (
        <span key={`${key}-${i}`} className="flex items-center">
          <kbd className="rounded border border-border/60 px-1.5 py-0.5 font-mono text-xs bg-muted/50 min-w-[1.5rem] text-center leading-tight">
            {mac ? key : key.replace('⌘', 'Ctrl')}
          </kbd>
          {i < keys.length - 1 && (
            <span className="text-muted-foreground/50 text-xs mx-0.5">+</span>
          )}
        </span>
      ))}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Section mapping for numeric shortcuts
// ---------------------------------------------------------------------------
const SECTION_MAP: Record<string, Section> = {
  '1': 'dashboard',
  '2': 'conversations',
  '3': 'assistant',
  '4': 'businesses',
};

// ---------------------------------------------------------------------------
// ShortcutsDialog component
// ---------------------------------------------------------------------------
export function ShortcutsDialog() {
  const shortcutsOpen = useAppStore((s) => s.shortcutsOpen);
  const setShortcutsOpen = useAppStore((s) => s.setShortcutsOpen);
  const setCurrentSection = useAppStore((s) => s.setCurrentSection);
  const toggleSidebar = useAppStore((s) => s.toggleSidebar);
  const { theme, setTheme } = useTheme();

  // ---- Global keyboard handler ----
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      // Skip when user is typing in an editable element
      if (isEditableTarget(e.target)) return;

      const meta = e.metaKey || e.ctrlKey;

      // ? key → toggle shortcuts dialog
      if (!meta && e.key === '?') {
        e.preventDefault();
        setShortcutsOpen(!shortcutsOpen);
        return;
      }

      // Ctrl+/ or Cmd+/ → toggle shortcuts dialog
      if (meta && e.key === '/') {
        e.preventDefault();
        setShortcutsOpen(!shortcutsOpen);
        return;
      }

      // ⌘1–⌘4 → section navigation
      if (meta && e.key in SECTION_MAP) {
        e.preventDefault();
        setCurrentSection(SECTION_MAP[e.key]);
        return;
      }

      // ⌘. → settings
      if (meta && e.key === '.') {
        e.preventDefault();
        setCurrentSection('settings');
        return;
      }

      // ⌘N → new chat (conversations section)
      if (meta && (e.key === 'n' || e.key === 'N')) {
        e.preventDefault();
        setCurrentSection('conversations');
        return;
      }

      // ⌘B → toggle sidebar
      if (meta && (e.key === 'b' || e.key === 'B')) {
        e.preventDefault();
        toggleSidebar();
        return;
      }

      // ⌘\ → toggle theme
      if (meta && e.key === '\\') {
        e.preventDefault();
        setTheme(theme === 'dark' ? 'light' : 'dark');
        return;
      }
    },
    [
      shortcutsOpen,
      setShortcutsOpen,
      setCurrentSection,
      toggleSidebar,
      theme,
      setTheme,
    ],
  );

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  return (
    <Dialog open={shortcutsOpen} onOpenChange={setShortcutsOpen}>
      <DialogPortal>
        <DialogOverlay className="bg-black/50 backdrop-blur-sm" />
        <AnimatePresence>
          {shortcutsOpen && (
            <DialogContent className="max-w-lg w-full p-0 gap-0 overflow-hidden" asChild>
              <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.15, ease: 'easeOut' }}
              >
                <DialogHeader className="px-6 pt-6 pb-4">
                  <DialogTitle className="flex items-center gap-2 text-base">
                    <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-bh/10">
                      <Keyboard className="w-4 h-4 text-bh" />
                    </span>
                    Keyboard Shortcuts
                  </DialogTitle>
                  <DialogDescription className="sr-only">
                    A list of all available keyboard shortcuts in BusinessHub AI.
                  </DialogDescription>
                </DialogHeader>

                <div className="px-6 pb-6 space-y-4">
                  {SHORTCUT_GROUPS.map((group, gi) => (
                    <div key={group.label}>
                      {gi > 0 && (
                        <div className="h-px bg-border/60 mb-4" />
                      )}
                      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2.5">
                        {group.label}
                      </p>
                      <div className="space-y-1">
                        {group.items.map((item) => (
                          <div
                            key={`${group.label}-${item.description}`}
                            className="flex items-center justify-between py-1.5 px-2 rounded-md hover:bg-muted/60 transition-colors"
                          >
                            <span className="text-sm text-foreground/90">
                              {item.description}
                            </span>
                            <KbdCombo keys={item.keys} />
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            </DialogContent>
          )}
        </AnimatePresence>
      </DialogPortal>
    </Dialog>
  );
}

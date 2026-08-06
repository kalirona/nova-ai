'use client';

import { useState, useEffect, useCallback, useRef, type ReactNode } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus, Search, Sparkles, Pin, PinOff, Trash2, Pencil,
  MoreHorizontal, Send, Square, Copy, Check, ChevronDown,
  MessageSquare, Menu, Loader2, X, PanelLeftClose, PanelLeft,
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuTrigger, DropdownMenuSeparator, DropdownMenuLabel,
} from '@/components/ui/dropdown-menu';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger,
} from '@/components/ui/sheet';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { authHeaders } from '@/hooks/use-auth-headers';
import { useAppStore } from '@/lib/store';
import { ASSISTANT_TEMPLATES } from '@/lib/constants';
import { AI_MODELS, type AIModel } from '@/lib/types';
import { cn, formatRelativeTime } from '@/lib/utils';
import { toast } from 'sonner';

// ── Types ──
interface ThreadItem {
  id: string;
  title: string;
  model: string;
  isPinned: boolean;
  createdAt: string;
  updatedAt: string;
  _count: { messages: number };
  lastMessage?: string;
}

interface ThreadMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  createdAt: string;
}

interface ThreadDetail extends Omit<ThreadItem, 'lastMessage'> {
  messages: ThreadMessage[];
}

// ── Markdown Renderer ──
function renderMarkdown(text: string): ReactNode {
  const parts: ReactNode[] = [];
  // Split by code blocks first
  const codeBlockRegex = /```(\w*)\n?([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = codeBlockRegex.exec(text)) !== null) {
    // Text before code block
    if (match.index > lastIndex) {
      parts.push(renderInline(text.slice(lastIndex, match.index), keyIdx++));
    }
    const lang = match[1];
    const code = match[2].trim();
    parts.push(
      <div key={`cb-${keyIdx++}`} className="my-2 rounded-lg bg-zinc-900 dark:bg-zinc-800 overflow-hidden">
        {lang && (
          <div className="px-3 py-1.5 text-[11px] text-zinc-400 bg-zinc-800 dark:bg-zinc-700 border-b border-zinc-700">
            {lang}
          </div>
        )}
        <pre className="p-3 overflow-x-auto">
          <code className="text-[13px] leading-relaxed text-zinc-100 font-mono whitespace-pre">{code}</code>
        </pre>
      </div>
    );
    lastIndex = match.index + match[0].length;
  }

  // Remaining text after last code block
  if (lastIndex < text.length) {
    parts.push(renderInline(text.slice(lastIndex), keyIdx++));
  }

  return parts.length === 1 ? parts[0] : <>{parts}</>;
}

function renderInline(text: string, keyBase: number): ReactNode {
  // Process line by line for list support
  const lines = text.split('\n');
  const result: ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Unordered list
    if (line.match(/^[-*]\s+/)) {
      const listItems: ReactNode[] = [];
      while (i < lines.length && lines[i].match(/^[-*]\s+/)) {
        listItems.push(
          <li key={`li-${keyBase}-${i}`} className="ml-4 list-disc">
            {renderFormatted(lines[i].replace(/^[-*]\s+/, ''))}
          </li>
        );
        i++;
      }
      result.push(<ul key={`ul-${keyBase}-${i}`} className="my-1 space-y-0.5">{listItems}</ul>);
      continue;
    }

    // Ordered list
    if (line.match(/^\d+\.\s+/)) {
      const listItems: ReactNode[] = [];
      while (i < lines.length && lines[i].match(/^\d+\.\s+/)) {
        listItems.push(
          <li key={`oli-${keyBase}-${i}`} className="ml-4 list-decimal">
            {renderFormatted(lines[i].replace(/^\d+\.\s+/, ''))}
          </li>
        );
        i++;
      }
      result.push(<ol key={`ol-${keyBase}-${i}`} className="my-1 space-y-0.5">{listItems}</ol>);
      continue;
    }

    // Empty line = paragraph break
    if (line.trim() === '') {
      result.push(<br key={`br-${keyBase}-${i}`} />);
      i++;
      continue;
    }

    result.push(
      <p key={`p-${keyBase}-${i}`} className="my-0.5">{renderFormatted(line)}</p>
    );
    i++;
  }

  return <>{result}</>;
}

function renderFormatted(text: string): ReactNode {
  // Inline code
  const parts: ReactNode[] = [];
  const inlineCodeRegex = /`([^`]+)`/g;
  let lastIdx = 0;
  let m: RegExpExecArray | null;
  let k = 0;

  while ((m = inlineCodeRegex.exec(text)) !== null) {
    if (m.index > lastIdx) {
      parts.push(renderBoldItalic(text.slice(lastIdx, m.index), k++));
    }
    parts.push(
      <code
        key={`ic-${k++}`}
        className="px-1.5 py-0.5 rounded bg-zinc-200 dark:bg-zinc-700 text-[13px] font-mono"
      >
        {m[1]}
      </code>
    );
    lastIdx = m.index + m[0].length;
  }
  if (lastIdx < text.length) {
    parts.push(renderBoldItalic(text.slice(lastIdx), k++));
  }

  return parts.length === 1 ? parts[0] : <>{parts}</>;
}

function renderBoldItalic(text: string, baseKey: number): ReactNode {
  // Process bold + italic
  const tokens: ReactNode[] = [];
  // Match bold, italic, and links in one pass
  const combinedRegex = /\*\*(.+?)\*\*|\*(.+?)\*|\[([^\]]+)\]\(([^)]+)\)/g;
  let lastI = 0;
  let cm: RegExpExecArray | null;
  let ck = 0;

  while ((cm = combinedRegex.exec(text)) !== null) {
    if (cm.index > lastI) {
      tokens.push(<span key={`t-${baseKey}-${ck++}`}>{text.slice(lastI, cm.index)}</span>);
    }
    if (cm[1] !== undefined) {
      // Bold
      tokens.push(<strong key={`b-${baseKey}-${ck++}`}>{cm[1]}</strong>);
    } else if (cm[2] !== undefined) {
      // Italic
      tokens.push(<em key={`i-${baseKey}-${ck++}`}>{cm[2]}</em>);
    } else if (cm[3] !== undefined && cm[4] !== undefined) {
      // Link
      tokens.push(
        <a
          key={`a-${baseKey}-${ck++}`}
          href={cm[4]}
          target="_blank"
          rel="noopener noreferrer"
          className="text-bh underline underline-offset-2 hover:opacity-80"
        >
          {cm[3]}
        </a>
      );
    }
    lastI = cm.index + cm[0].length;
  }
  if (lastI < text.length) {
    tokens.push(<span key={`t-${baseKey}-${ck++}`}>{text.slice(lastI)}</span>);
  }

  return tokens.length === 1 ? tokens[0] : <>{tokens}</>;
}

// ── Model Selector ──
function ModelSelector({
  model,
  onChange,
}: {
  model: string;
  onChange: (id: string) => void;
}) {
  const currentModel = AI_MODELS.find((m) => m.id === model);
  const providers = [...new Set(AI_MODELS.map((m) => m.provider))];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="h-8 gap-1.5 text-xs shrink-0 max-w-[180px]">
          <span className="truncate">{currentModel?.name || 'Select Model'}</span>
          <ChevronDown className="w-3 h-3 shrink-0" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-72 max-h-80 overflow-y-auto">
        {providers.map((provider) => (
          <div key={provider}>
            <DropdownMenuLabel className="text-[10px] text-muted-foreground uppercase tracking-wider px-2">
              {provider}
            </DropdownMenuLabel>
            {AI_MODELS.filter((m) => m.provider === provider).map((m) => (
              <DropdownMenuItem
                key={m.id}
                onClick={() => onChange(m.id)}
                className={cn(
                  'flex items-center gap-2 py-1.5 cursor-pointer',
                  m.id === model && 'bg-bh/5'
                )}
              >
                <span className="flex-1 text-sm">{m.name}</span>
                {m.id === model && <Check className="w-3.5 h-3.5 text-bh" />}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
          </div>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// ── Nova Sparkle Icon ──
function NovaIcon({ className, size = 24 }: { className?: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
    >
      <path
        d="M12 2L14.09 8.26L20.18 8.63L15.54 12.54L17.12 19.02L12 15.77L6.88 19.02L8.46 12.54L3.82 8.63L9.91 8.26L12 2Z"
        fill="currentColor"
        opacity="0.9"
      />
      <path
        d="M12 5L13.39 9.18L17.79 9.42L14.33 12.19L15.42 16.53L12 14.31L8.58 16.53L9.67 12.19L6.21 9.42L10.61 9.18L12 5Z"
        fill="currentColor"
      />
    </svg>
  );
}

// ── Animation Variants ──
const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.04 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 8 },
  visible: { opacity: 1, y: 0 },
};

// ── Main Component ──
export function NovaChat() {
  const { user, currentModel, setCurrentModel } = useAppStore();

  // Thread list state
  const [threads, setThreads] = useState<ThreadItem[]>([]);
  const [threadsLoading, setThreadsLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Active thread state
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [activeThread, setActiveThread] = useState<ThreadDetail | null>(null);
  const [messages, setMessages] = useState<ThreadMessage[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);

  // Chat input state
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [showTyping, setShowTyping] = useState(false);

  // UI state
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [renameId, setRenameId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [deleteId, setDeleteId] = useState<string | null>(null);

  // Refs
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);

  // ── Load threads ──
  const loadThreads = useCallback(async () => {
    setThreadsLoading(true);
    try {
      const res = await fetch('/api/assistant', { headers: authHeaders() });
      if (res.ok) {
        const data = await res.json();
        const items: ThreadItem[] = (Array.isArray(data) ? data : []).map(
          (t: Record<string, unknown>) => ({
            id: t.id as string,
            title: t.title as string,
            model: t.model as string,
            isPinned: t.isPinned as boolean,
            createdAt: t.createdAt as string,
            updatedAt: t.updatedAt as string,
            _count: (t._count as { messages: number }) || { messages: 0 },
            lastMessage: undefined,
          })
        );
        setThreads(items);
      }
    } catch {
      // silent
    }
    setThreadsLoading(false);
  }, []);

  // ── Load thread messages ──
  const loadThread = useCallback(async (threadId: string) => {
    setMessagesLoading(true);
    setActiveThreadId(threadId);
    setMobileSheetOpen(false);
    try {
      const res = await fetch(`/api/assistant/${threadId}`, { headers: authHeaders() });
      if (res.ok) {
        const data = await res.json();
        setActiveThread(data as ThreadDetail);
        setMessages(data.messages || []);
      }
    } catch {
      // silent
    }
    setMessagesLoading(false);
  }, []);

  // ── Create new thread ──
  const createThread = useCallback(
    async (title: string, prefill?: string) => {
      try {
        const res = await fetch('/api/assistant', {
          method: 'POST',
          headers: { ...authHeaders(), 'Content-Type': 'application/json' },
          body: JSON.stringify({ model: currentModel, title }),
        });
        if (res.ok) {
          const data = await res.json();
          await loadThreads();
          await loadThread(data.id);
          if (prefill) {
            setInput(prefill);
            setTimeout(() => textareaRef.current?.focus(), 100);
          }
        }
      } catch {
        toast.error('Failed to create thread');
      }
    },
    [currentModel, loadThreads, loadThread]
  );

  // ── Send message ──
  const sendMessage = useCallback(async () => {
    const trimmed = input.trim();
    if (!trimmed || isStreaming || !activeThreadId) return;

    const userMsg: ThreadMessage = {
      id: `temp-user-${Date.now()}`,
      role: 'user',
      content: trimmed,
      createdAt: new Date().toISOString(),
    };

    const updatedMessages = [...messages, userMsg];
    setMessages(updatedMessages);
    setInput('');
    setIsStreaming(true);
    setShowTyping(true);

    // Auto-resize textarea back
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }

    try {
      const chatMessages = updatedMessages.map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const res = await fetch('/api/ai/chat?stream=true', {
        method: 'POST',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: chatMessages, model: currentModel }),
      });

      if (!res.ok) {
        toast.error('Failed to get AI response');
        setIsStreaming(false);
        setShowTyping(false);
        return;
      }

      const aiMsg: ThreadMessage = {
        id: `temp-ai-${Date.now()}`,
        role: 'assistant',
        content: '',
        createdAt: new Date().toISOString(),
      };

      const newMessages = [...updatedMessages, aiMsg];
      setMessages(newMessages);
      setShowTyping(false);

      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let fullContent = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6);
            if (data === '[DONE]') break;
            try {
              const parsed = JSON.parse(data);
              if (parsed.error) {
                toast.error(parsed.error);
              } else if (parsed.content) {
                fullContent += parsed.content;
                setMessages((prev) => {
                  const updated = [...prev];
                  const last = updated[updated.length - 1];
                  if (last && last.role === 'assistant') {
                    updated[updated.length - 1] = {
                      ...last,
                      content: fullContent,
                    };
                  }
                  return updated;
                });
              }
            } catch {
              // skip malformed JSON
            }
          }
        }
      }

      // Refresh thread list to get updated timestamps
      loadThreads();
    } catch {
      toast.error('Connection error');
    } finally {
      setIsStreaming(false);
      setShowTyping(false);
    }
  }, [input, isStreaming, activeThreadId, messages, currentModel, loadThreads]);

  // ── Pin/Unpin ──
  const togglePin = useCallback(
    async (threadId: string, pinned: boolean) => {
      try {
        await fetch(`/api/assistant/${threadId}`, {
          method: 'PUT',
          headers: { ...authHeaders(), 'Content-Type': 'application/json' },
          body: JSON.stringify({ isPinned: !pinned }),
        });
        loadThreads();
        if (activeThreadId === threadId && activeThread) {
          setActiveThread({ ...activeThread, isPinned: !pinned });
        }
      } catch {
        toast.error('Failed to update thread');
      }
    },
    [loadThreads, activeThreadId, activeThread]
  );

  // ── Rename ──
  const handleRename = useCallback(async () => {
    if (!renameId || !renameValue.trim()) return;
    try {
      await fetch(`/api/assistant/${renameId}`, {
        method: 'PUT',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: renameValue.trim() }),
      });
      loadThreads();
      if (activeThreadId === renameId && activeThread) {
        setActiveThread({ ...activeThread, title: renameValue.trim() });
      }
    } catch {
      toast.error('Failed to rename thread');
    }
    setRenameId(null);
    setRenameValue('');
  }, [renameId, renameValue, loadThreads, activeThreadId, activeThread]);

  // ── Delete ──
  const handleDelete = useCallback(async () => {
    if (!deleteId) return;
    try {
      await fetch(`/api/assistant/${deleteId}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      if (activeThreadId === deleteId) {
        setActiveThreadId(null);
        setActiveThread(null);
        setMessages([]);
      }
      loadThreads();
      toast.success('Thread deleted');
    } catch {
      toast.error('Failed to delete thread');
    }
    setDeleteId(null);
  }, [deleteId, activeThreadId, loadThreads]);

  // ── Effects ──
  useEffect(() => {
    loadThreads();
  }, [loadThreads]);

  // Auto-scroll on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, showTyping]);

  // Keyboard shortcut
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  // Auto-resize textarea
  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
    const ta = e.target;
    ta.style.height = 'auto';
    ta.style.height = `${Math.min(ta.scrollHeight, 144)}px`;
  };

  // ── Filtered threads ──
  const filteredThreads = threads
    .filter((t) => !search || t.title.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });

  // ── Copy message ──
  const copyMessage = (content: string) => {
    navigator.clipboard.writeText(content);
    toast.success('Copied to clipboard');
  };

  // ── Get user initials ──
  const userInitials = user?.name
    ? user.name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()
    : 'U';

  // ── Thread sidebar content (shared between desktop + mobile) ──
  const threadSidebar = (
    <div className="flex flex-col h-full">
      {/* New chat button */}
      <div className="p-3">
        <Button
          onClick={() => createThread('New Chat')}
          className="w-full bg-bh hover:bg-bh/90 text-white gap-2"
          size="sm"
        >
          <Plus className="w-4 h-4" />
          New Chat
        </Button>
      </div>

      {/* Search */}
      <div className="px-3 pb-2">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <Input
            placeholder="Search threads..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8 h-8 text-sm"
          />
        </div>
      </div>

      {/* Thread list */}
      <div className="flex-1 overflow-y-auto px-2">
        {threadsLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
          </div>
        ) : filteredThreads.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
            <Sparkles className="w-8 h-8 text-muted-foreground/30 mb-3" />
            <p className="text-sm font-medium text-muted-foreground">
              Start a conversation with Nova
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Your AI chats will appear here
            </p>
          </div>
        ) : (
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className="space-y-0.5 pb-2"
          >
            {filteredThreads.map((thread) => (
              <motion.div key={thread.id} variants={itemVariants}>
                {renameId === thread.id ? (
                  <div className="p-2">
                    <Input
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleRename();
                        if (e.key === 'Escape') { setRenameId(null); setRenameValue(''); }
                      }}
                      autoFocus
                      className="h-8 text-sm"
                      onBlur={() => { setRenameId(null); setRenameValue(''); }}
                    />
                  </div>
                ) : (
                  <div
                    className={cn(
                      'group relative flex items-start gap-2 rounded-lg px-2.5 py-2.5 cursor-pointer transition-colors',
                      activeThreadId === thread.id
                        ? 'bg-bh/10 text-foreground'
                        : 'hover:bg-muted/60 text-foreground'
                    )}
                    onClick={() => loadThread(thread.id)}
                  >
                    {thread.isPinned && (
                      <Pin className="w-3 h-3 text-bh mt-0.5 shrink-0" />
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-medium truncate">{thread.title}</p>
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <Badge
                          variant="secondary"
                          className="text-[9px] px-1 py-0 h-3.5 border-0 bg-muted text-muted-foreground shrink-0"
                        >
                          {AI_MODELS.find((m) => m.id === thread.model)?.name || thread.model.split('/').pop()}
                        </Badge>
                        <span className="text-[10px] text-muted-foreground">
                          {thread._count.messages > 0 && `${thread._count.messages} msg${thread._count.messages > 1 ? 's' : ''}`}
                        </span>
                        <span className="text-[10px] text-muted-foreground">·</span>
                        <span className="text-[10px] text-muted-foreground">
                          {formatRelativeTime(thread.updatedAt)}
                        </span>
                      </div>
                    </div>
                    {/* 3-dot menu */}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-6 w-6 p-0 opacity-0 group-hover:opacity-100 shrink-0"
                        >
                          <MoreHorizontal className="w-3.5 h-3.5" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={(e) => { e.stopPropagation(); setRenameId(thread.id); setRenameValue(thread.title); }}>
                          <Pencil className="w-3.5 h-3.5 mr-2" />
                          Rename
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={(e) => { e.stopPropagation(); togglePin(thread.id, thread.isPinned); }}>
                          {thread.isPinned ? (
                            <><PinOff className="w-3.5 h-3.5 mr-2" /> Unpin</>
                          ) : (
                            <><Pin className="w-3.5 h-3.5 mr-2" /> Pin</>
                          )}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onClick={(e) => { e.stopPropagation(); setDeleteId(thread.id); }}
                          className="text-destructive focus:text-destructive"
                        >
                          <Trash2 className="w-3.5 h-3.5 mr-2" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                )}
              </motion.div>
            ))}
          </motion.div>
        )}
      </div>
    </div>
  );

  // ── Welcome Screen ──
  const welcomeScreen = (
    <div className="flex-1 flex items-center justify-center p-4 relative overflow-hidden">
      {/* Subtle background pattern */}
      <div className="absolute inset-0 opacity-[0.03]">
        <div className="absolute top-20 left-20 w-72 h-72 rounded-full bg-bh blur-3xl" />
        <div className="absolute bottom-20 right-20 w-96 h-96 rounded-full bg-bh blur-3xl" />
      </div>

      <div className="relative z-10 text-center max-w-xl">
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring' as const, stiffness: 200, damping: 20 }}
        >
          <div className="w-16 h-16 rounded-2xl bg-bh/10 flex items-center justify-center mx-auto mb-4">
            <NovaIcon className="text-bh" size={32} />
          </div>
        </motion.div>
        <motion.h2
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="text-2xl font-bold tracking-tight mb-2"
        >
          How can I help you today?
        </motion.h2>
        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="text-muted-foreground text-sm mb-8"
        >
          Start a conversation with Nova AI or choose a suggestion below
        </motion.p>

        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="grid grid-cols-1 sm:grid-cols-2 gap-3"
        >
          {ASSISTANT_TEMPLATES.map((template) => (
            <motion.button
              key={template.label}
              variants={itemVariants}
              onClick={() => createThread(template.label, template.prompt)}
              className="group text-left p-4 rounded-xl border border-border/60 bg-card hover:bg-muted/40 hover:border-bh/30 transition-all duration-200"
            >
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-bh/10 flex items-center justify-center shrink-0 group-hover:bg-bh/20 transition-colors">
                  <Sparkles className="w-4 h-4 text-bh" />
                </div>
                <div>
                  <p className="text-sm font-medium">{template.label}</p>
                  <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                    {template.prompt}
                  </p>
                </div>
              </div>
            </motion.button>
          ))}
        </motion.div>
      </div>
    </div>
  );

  // ── Message Bubble ──
  const renderMessage = (msg: ThreadMessage) => {
    const isUser = msg.role === 'user';
    return (
      <motion.div
        key={msg.id}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        className={cn('flex gap-2.5 group', isUser ? 'flex-row-reverse' : 'flex-row')}
      >
        {/* Avatar */}
        <div
          className={cn(
            'w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5',
            isUser ? 'bg-secondary' : 'bg-bh/10'
          )}
        >
          {isUser ? (
            <span className="text-[11px] font-semibold text-foreground">{userInitials}</span>
          ) : (
            <NovaIcon className="text-bh" size={14} />
          )}
        </div>

        {/* Content */}
        <div
          className={cn(
            'relative max-w-[80%] sm:max-w-[70%] px-3.5 py-2.5 text-sm leading-relaxed break-words',
            isUser
              ? 'bg-bh text-white rounded-2xl rounded-br-md'
              : 'bg-muted rounded-2xl rounded-bl-md'
          )}
        >
          {isUser ? msg.content : renderMarkdown(msg.content)}

          {/* Timestamp on hover */}
          <div
            className={cn(
              'text-[10px] mt-1 opacity-0 group-hover:opacity-100 transition-opacity',
              isUser ? 'text-white/60' : 'text-muted-foreground'
            )}
          >
            {formatRelativeTime(msg.createdAt)}
          </div>

          {/* Copy button for AI messages */}
          {!isUser && msg.content && (
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={() => copyMessage(msg.content)}
                  className="absolute -bottom-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded-md bg-background border shadow-xs hover:bg-muted"
                >
                  <Copy className="w-3 h-3 text-muted-foreground" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="top" className="text-xs">Copy</TooltipContent>
            </Tooltip>
          )}
        </div>
      </motion.div>
    );
  };

  // ── Chat area (thread selected) ──
  const chatArea = activeThreadId ? (
    <div className="flex flex-col h-full">
      {/* Chat header */}
      <div className="flex items-center gap-2 px-4 py-2.5 border-b shrink-0">
        {/* Mobile sidebar toggle */}
        <Button
          variant="ghost"
          size="sm"
          className="lg:hidden h-8 w-8 p-0"
          onClick={() => setMobileSheetOpen(true)}
        >
          <Menu className="w-4 h-4" />
        </Button>

        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold truncate">{activeThread?.title || 'Chat'}</p>
          <div className="flex items-center gap-1.5 mt-0.5">
            <Badge
              variant="secondary"
              className="text-[9px] px-1.5 py-0 h-3.5 border-0"
            >
              {AI_MODELS.find((m) => m.id === activeThread?.model)?.name || activeThread?.model}
            </Badge>
            <span className="text-[10px] text-muted-foreground">
              {messages.length} messages
            </span>
          </div>
        </div>

        {/* Desktop sidebar toggle */}
        <Button
          variant="ghost"
          size="sm"
          className="hidden lg:flex h-8 w-8 p-0"
          onClick={() => setSidebarOpen((p) => !p)}
        >
          {sidebarOpen ? (
            <PanelLeftClose className="w-4 h-4" />
          ) : (
            <PanelLeft className="w-4 h-4" />
          )}
        </Button>
      </div>

      {/* Messages */}
      <div ref={messagesContainerRef} className="flex-1 overflow-y-auto p-4 space-y-4">
        {messagesLoading ? (
          <div className="flex items-center justify-center h-full">
            <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <>
            {messages.map(renderMessage)}
            {/* Typing indicator */}
            {showTyping && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex gap-2.5"
              >
                <div className="w-7 h-7 rounded-full bg-bh/10 flex items-center justify-center shrink-0">
                  <NovaIcon className="text-bh" size={14} />
                </div>
                <div className="bg-muted rounded-2xl rounded-bl-md px-4 py-3">
                  <div className="flex gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: '0ms' }} />
                    <span className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: '150ms' }} />
                    <span className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                </div>
              </motion.div>
            )}
            {/* Blinking cursor during streaming */}
            {isStreaming && !showTyping && messages.length > 0 && messages[messages.length - 1].role === 'assistant' && messages[messages.length - 1].content && (
              <span className="inline-block w-2 h-4 bg-bh animate-pulse ml-1" />
            )}
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      {/* Input area */}
      <div className="border-t p-3 shrink-0">
        <div className="flex items-end gap-2 max-w-3xl mx-auto">
          <ModelSelector model={currentModel} onChange={setCurrentModel} />

          <div className="flex-1 relative">
            <Textarea
              ref={textareaRef}
              value={input}
              onChange={handleTextareaChange}
              onKeyDown={handleKeyDown}
              placeholder="Type a message..."
              className="min-h-[40px] max-h-[144px] resize-none pr-12 text-sm rounded-xl"
              rows={1}
              disabled={isStreaming}
            />
            <div className="absolute right-2 bottom-2 flex items-center gap-1">
              {isStreaming ? (
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 w-7 p-0 rounded-full"
                  onClick={() => toast.info('Coming soon')}
                >
                  <Square className="w-3.5 h-3.5" fill="currentColor" />
                </Button>
              ) : (
                <Button
                  size="sm"
                  className="h-7 w-7 p-0 rounded-full bg-bh hover:bg-bh/90 text-white"
                  onClick={sendMessage}
                  disabled={!input.trim()}
                >
                  <Send className="w-3.5 h-3.5" />
                </Button>
              )}
            </div>
          </div>
        </div>
        {/* Character count near limit */}
        {input.length > 3000 && (
          <p className={cn(
            'text-[10px] text-right mt-1 max-w-3xl mx-auto',
            input.length > 4000 ? 'text-destructive' : 'text-muted-foreground'
          )}>
            {input.length} / 4000
          </p>
        )}
      </div>
    </div>
  ) : (
    // No thread selected — show welcome
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-2 px-4 py-2.5 border-b shrink-0">
        {/* Mobile sidebar toggle */}
        <Button
          variant="ghost"
          size="sm"
          className="lg:hidden h-8 w-8 p-0"
          onClick={() => setMobileSheetOpen(true)}
        >
          <Menu className="w-4 h-4" />
        </Button>
        <div className="flex-1">
          <p className="text-sm font-semibold">Nova Chat</p>
        </div>
        {/* Desktop sidebar toggle */}
        <Button
          variant="ghost"
          size="sm"
          className="hidden lg:flex h-8 w-8 p-0"
          onClick={() => setSidebarOpen((p) => !p)}
        >
          {sidebarOpen ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeft className="w-4 h-4" />}
        </Button>
      </div>
      {welcomeScreen}
    </div>
  );

  return (
    <div className="flex h-[calc(100vh-8rem)] md:h-[calc(100vh-6rem)] overflow-hidden">
      {/* Desktop sidebar */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 280, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="hidden lg:flex flex-col border-r bg-card shrink-0 overflow-hidden"
          >
            <div className="w-[280px] h-full flex flex-col">
              {threadSidebar}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main chat area */}
      <div className="flex-1 flex flex-col min-w-0">
        {chatArea}
      </div>

      {/* Mobile sidebar sheet */}
      <Sheet open={mobileSheetOpen} onOpenChange={setMobileSheetOpen}>
        <SheetContent side="left" className="w-[280px] p-0">
          <SheetHeader className="p-3 pb-0">
            <SheetTitle className="text-sm">Chats</SheetTitle>
          </SheetHeader>
          {threadSidebar}
        </SheetContent>
      </Sheet>

      {/* Delete confirmation dialog */}
      <AlertDialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Chat</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this chat? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setDeleteId(null)}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

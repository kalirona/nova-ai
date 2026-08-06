'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  Inbox, Search, UserCircle, MessageSquare, Bot, ArrowLeft,
  ChevronDown, X, Filter, Clock, MoreHorizontal, Circle,
  CheckCircle2, MessageCircle, Loader2, ExternalLink,
  Sparkles,
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuTrigger, DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { authHeaders } from '@/hooks/use-auth-headers';
import { useAppStore } from '@/lib/store';
import { cn } from '@/lib/utils';
import { NovaChat } from './nova-chat';

// ── Types ──
interface ConvItem {
  id: string;
  visitorId: string;
  visitorName: string | null;
  visitorEmail: string | null;
  status: string;
  messageCount: number;
  lastMessage: { role: string; content: string; createdAt: string } | null;
  lastMessageAt: string;
  createdAt: string;
  agent: { id: string; name: string; avatar: string | null };
}

interface MsgItem {
  id: string;
  role: string;
  content: string;
  createdAt: string;
}

// ── Helpers ──
function formatRelativeTime(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString();
}

function formatTime(dateStr: string): string {
  return new Date(dateStr).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

// ── Widget Conversations (extracted from original component) ──
function WidgetConversations() {
  const { setCurrentSection } = useAppStore();

  // List state
  const [conversations, setConversations] = useState<ConvItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');

  // Detail state
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<MsgItem[]>([]);
  const [msgLoading, setMsgLoading] = useState(false);
  const [selectedConv, setSelectedConv] = useState<ConvItem | null>(null);

  const msgEndRef = useRef<HTMLDivElement>(null);

  // ── Fetch conversations ──
  const loadConversations = useCallback(async (p: number, s: string, status: string) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(p), limit: '20' });
      if (s) params.set('search', s);
      if (status) params.set('status', status);
      const res = await fetch(`/api/conversations?${params}`, { headers: authHeaders() });
      if (res.ok) {
        const data = await res.json();
        setConversations(data.conversations || []);
        setTotal(data.pagination?.total || 0);
        setPage(p);
      }
    } catch { /* ignore */ }
    setLoading(false);
  }, []);

  // ── Fetch messages for a conversation ──
  const loadMessages = useCallback(async (convId: string) => {
    setMsgLoading(true);
    setSelectedId(convId);
    try {
      const res = await fetch(`/api/conversations/${convId}`, { headers: authHeaders() });
      if (res.ok) {
        const data = await res.json();
        setMessages(data.messages || []);
        setSelectedConv(data.conversation || null);
      }
    } catch { /* ignore */ }
    setMsgLoading(false);
  }, []);

  // ── Initial load + polling ──
  useEffect(() => {
    let cancelled = false;
    const doFetch = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ page: String(page), limit: '20' });
        if (search) params.set('search', search);
        if (statusFilter) params.set('status', statusFilter);
        const res = await fetch(`/api/conversations?${params}`, { headers: authHeaders() });
        if (cancelled || !res.ok) { setLoading(false); return; }
        const data = await res.json();
        if (cancelled) { setLoading(false); return; }
        setConversations(data.conversations || []);
        setTotal(data.pagination?.total || 0);
      } catch { /* ignore */ }
      if (!cancelled) setLoading(false);
    };
    doFetch();
    const pollInterval = setInterval(doFetch, 15000);
    return () => { cancelled = true; clearInterval(pollInterval); };
  }, [page, search, statusFilter]);

  // Auto-scroll messages
  useEffect(() => {
    msgEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // ── End conversation ──
  const handleEndConversation = async (convId: string) => {
    try {
      const res = await fetch(`/api/conversations/${convId}`, {
        method: 'PATCH',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'ended' }),
      });
      if (res.ok) {
        loadConversations(page, search, statusFilter);
        if (selectedId === convId && selectedConv) {
          setSelectedConv({ ...selectedConv, status: 'ended' });
        }
      }
    } catch { /* ignore */ }
  };

  const totalPages = Math.ceil(total / 20);

  // ── Stat cards ──
  const activeCount = conversations.filter((c) => c.status === 'active').length;

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 pb-8">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-6"
      >
        <div className="flex items-center gap-3 mb-1">
          <div className="w-9 h-9 rounded-lg bg-emerald-500/10 flex items-center justify-center">
            <Inbox className="w-5 h-5 text-emerald-600" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">Widget Conversations</h1>
            <p className="text-sm text-muted-foreground">
              Widget chats from all your AI Employees
            </p>
          </div>
        </div>
      </motion.div>

      {/* Stat cards */}
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05 }}
        className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6"
      >
        {[
          { label: 'Total', value: total, icon: MessageSquare, color: 'text-bh' },
          { label: 'Active', value: activeCount, icon: Circle, color: 'text-emerald-500' },
          { label: 'Ended', value: total - activeCount, icon: CheckCircle2, color: 'text-muted-foreground' },
          { label: 'Messages', value: conversations.reduce((s, c) => s + c.messageCount, 0), icon: MessageCircle, color: 'text-blue-500' },
        ].map((stat) => (
          <Card key={stat.label} className="border-border/50">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-1">
                <stat.icon className={cn('w-4 h-4', stat.color)} />
                <span className="text-xs text-muted-foreground">{stat.label}</span>
              </div>
              <p className="text-xl font-bold">{stat.value}</p>
            </CardContent>
          </Card>
        ))}
      </motion.div>

      {/* Main content */}
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="flex flex-col lg:flex-row gap-4 h-[600px]"
      >
        {/* Left: Conversation list */}
        <div className="w-full lg:w-[400px] flex flex-col border rounded-xl overflow-hidden shrink-0 bg-card">
          {/* Search + filter bar */}
          <div className="p-3 border-b space-y-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
              <Input
                placeholder="Search visitors or agents..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { setPage(1); loadConversations(1, e.currentTarget.value, statusFilter); } }}
                className="pl-8 h-9 text-sm"
              />
            </div>
            <div className="flex items-center gap-2">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="h-7 text-xs gap-1.5">
                    <Filter className="w-3 h-3" />
                    {statusFilter ? statusFilter.charAt(0).toUpperCase() + statusFilter.slice(1) : 'All Status'}
                    <ChevronDown className="w-3 h-3" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  <DropdownMenuItem onClick={() => { setStatusFilter(''); setPage(1); }}>All Status</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => { setStatusFilter('active'); setPage(1); }}>Active</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => { setStatusFilter('ended'); setPage(1); }}>Ended</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <div className="flex-1" />
              <span className="text-[10px] text-muted-foreground">{total} conversations</span>
            </div>
          </div>

          {/* List */}
          <div className="flex-1 overflow-y-auto">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
              </div>
            ) : conversations.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
                <div className="w-14 h-14 rounded-full bg-muted flex items-center justify-center mb-3">
                  <Inbox className="w-7 h-7 text-muted-foreground/30" />
                </div>
                <p className="text-sm font-medium text-muted-foreground">No conversations yet</p>
                <p className="text-xs text-muted-foreground mt-1 max-w-[240px]">
                  When visitors chat via your AI Employee widgets, their conversations will appear here.
                </p>
                <Button
                  variant="outline" size="sm" className="mt-4 text-xs"
                  onClick={() => setCurrentSection('assistant')}
                >
                  Go to AI Employees
                  <ArrowLeft className="w-3 h-3 ml-1 rotate-180" />
                </Button>
              </div>
            ) : (
              conversations.map((conv) => (
                <button
                  key={conv.id}
                  onClick={() => loadMessages(conv.id)}
                  className={cn(
                    'w-full text-left px-4 py-3.5 border-b hover:bg-muted/50 transition-colors flex gap-3',
                    selectedId === conv.id && 'bg-emerald-500/5 border-l-2 border-l-emerald-500'
                  )}
                >
                  <div className="w-9 h-9 rounded-full bg-muted flex items-center justify-center shrink-0">
                    <UserCircle className="w-5 h-5 text-muted-foreground" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold truncate">
                        {conv.visitorName || `Visitor ${conv.visitorId.slice(-6)}`}
                      </p>
                      <Badge
                        className={cn(
                          'text-[9px] px-1.5 py-0 h-4 shrink-0',
                          conv.status === 'active'
                            ? 'bg-emerald-500/10 text-emerald-600 border-0'
                            : 'bg-muted text-muted-foreground border-0'
                        )}
                      >
                        {conv.status}
                      </Badge>
                    </div>
                    {conv.lastMessage && (
                      <p className="text-xs text-muted-foreground truncate mt-0.5">
                        {conv.lastMessage.role === 'user' ? '👤 ' : '🤖 '}
                        {conv.lastMessage.content}
                      </p>
                    )}
                    <div className="flex items-center gap-2 mt-1.5">
                      <Badge variant="secondary" className="text-[9px] px-1.5 py-0 h-3.5 border-0 bg-blue-500/10 text-blue-600">
                        <Bot className="w-2.5 h-2.5 mr-0.5" />
                        {conv.agent.name}
                      </Badge>
                      <span className="text-[10px] text-muted-foreground">
                        {formatRelativeTime(conv.lastMessageAt)}
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        · {conv.messageCount} msgs
                      </span>
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 p-2 border-t">
              <Button
                variant="ghost" size="sm" className="h-7 text-xs"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                <ChevronDown className="w-3 h-3 rotate-90" />
              </Button>
              <span className="text-[10px] text-muted-foreground">
                {page} / {totalPages}
              </span>
              <Button
                variant="ghost" size="sm" className="h-7 text-xs"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                <ChevronDown className="w-3 h-3 -rotate-90" />
              </Button>
            </div>
          )}
        </div>

        {/* Right: Message detail */}
        <div className="flex-1 border rounded-xl overflow-hidden flex flex-col bg-card">
          {!selectedId ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center px-4">
              <div className="w-14 h-14 rounded-full bg-muted flex items-center justify-center mb-3">
                <MessageCircle className="w-7 h-7 text-muted-foreground/30" />
              </div>
              <p className="text-sm font-medium text-muted-foreground">Select a conversation</p>
              <p className="text-xs text-muted-foreground mt-1">
                Click on a conversation from the list to view the full message history.
              </p>
            </div>
          ) : msgLoading ? (
            <div className="flex-1 flex items-center justify-center">
              <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <>
              {/* Conversation header */}
              <div className="px-4 py-3 border-b flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center shrink-0">
                  <UserCircle className="w-4 h-4 text-muted-foreground" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold truncate">
                    {selectedConv?.visitorName || `Visitor ${(selectedConv?.visitorId || '').slice(-6)}`}
                  </p>
                  <div className="flex items-center gap-2">
                    {selectedConv?.visitorEmail && (
                      <span className="text-[11px] text-muted-foreground">{selectedConv.visitorEmail}</span>
                    )}
                    <Badge variant="secondary" className="text-[9px] px-1.5 py-0 h-3.5 border-0">
                      <Bot className="w-2.5 h-2.5 mr-0.5" />
                      {selectedConv?.agent.name}
                    </Badge>
                    <Badge
                      className={cn(
                        'text-[9px] px-1.5 py-0 h-3.5',
                        selectedConv?.status === 'active'
                          ? 'bg-emerald-500/10 text-emerald-600 border-0'
                          : 'bg-muted text-muted-foreground border-0'
                      )}
                    >
                      {selectedConv?.status}
                    </Badge>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {selectedConv?.status === 'active' && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="sm" className="h-7 text-xs">
                          <MoreHorizontal className="w-4 h-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => selectedId && handleEndConversation(selectedId)}>
                          <CheckCircle2 className="w-3.5 h-3.5 mr-2" />
                          End Conversation
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={() => setCurrentSection('assistant')}>
                          <ExternalLink className="w-3.5 h-3.5 mr-2" />
                          View in AI Employee
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                  <Button
                    variant="ghost" size="sm" className="h-7 text-xs"
                    onClick={() => { setSelectedId(null); setMessages([]); setSelectedConv(null); }}
                  >
                    <X className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {messages.length === 0 && (
                  <div className="text-center py-8">
                    <p className="text-xs text-muted-foreground">No messages</p>
                  </div>
                )}
                {messages.map((msg) => (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={cn('flex gap-2', msg.role === 'user' ? 'flex-row-reverse' : '')}
                  >
                    <div className={cn(
                      'w-6 h-6 rounded-full flex items-center justify-center shrink-0',
                      msg.role === 'user' ? 'bg-secondary' : 'bg-bh/10',
                    )}>
                      {msg.role === 'user'
                        ? <span className="text-[10px] font-medium">V</span>
                        : <Bot className="w-3 h-3 text-bh" />}
                    </div>
                    <div className={cn(
                      'max-w-[75%] px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap break-words',
                      msg.role === 'user'
                        ? 'bg-bh text-white rounded-br-md'
                        : 'mr-auto bg-muted rounded-bl-md',
                    )}>
                      {msg.content}
                      <div className={cn(
                        'text-[10px] mt-1',
                        msg.role === 'user' ? 'text-white/60' : 'text-muted-foreground'
                      )}>
                        {formatTime(msg.createdAt)}
                      </div>
                    </div>
                  </motion.div>
                ))}
                <div ref={msgEndRef} />
              </div>

              {/* Footer */}
              {messages.length > 0 && (
                <div className="px-4 py-2 border-t flex items-center justify-center gap-4 text-center">
                  <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    Started {formatRelativeTime(messages[0]?.createdAt || '')}
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    {messages.length} messages
                  </span>
                </div>
              )}
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
}

// ── Main Component ──
export function ConversationsView() {
  return (
    <div className="flex-1 min-h-0 overflow-y-auto">
      <Tabs defaultValue="nova" className="h-full flex flex-col">
        <motion.div
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-3 px-4 sm:px-6 pt-4 sm:pt-6 mb-2"
        >
          <TabsList>
            <TabsTrigger value="nova" className="gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              Nova Chat
            </TabsTrigger>
            <TabsTrigger value="widgets" className="gap-1.5">
              <MessageSquare className="w-3.5 h-3.5" />
              Widget Conversations
            </TabsTrigger>
          </TabsList>
        </motion.div>

        <TabsContent value="nova" className="flex-1 min-h-0 overflow-hidden">
          <NovaChat />
        </TabsContent>

        <TabsContent value="widgets" className="flex-1 min-h-0 overflow-y-auto">
          <WidgetConversations />
        </TabsContent>
      </Tabs>
    </div>
  );
}

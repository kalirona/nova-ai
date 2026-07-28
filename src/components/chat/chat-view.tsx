'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { useAppStore } from '@/lib/store';
import { AI_MODELS } from '@/lib/types';
import { CHAT_TEMPLATES } from '@/lib/constants';
import type { Chat, Message } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Popover, PopoverContent, PopoverTrigger,
} from '@/components/ui/popover';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import {
  Plus, MessageSquare, Pin, Trash2, Search, Send, Paperclip,
  Copy, Check, RotateCcw, Sparkles, MoreHorizontal, X, ChevronLeft,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import ReactMarkdown from 'react-markdown';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism';

function authHeaders() {
  const token = localStorage.getItem('nova_token');
  return { 'Content-Type': 'application/json', authorization: `Bearer ${token}` };
}

function timeAgo(date: string) {
  const diff = Date.now() - new Date(date).getTime();
  if (diff < 60000) return 'just now';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
  return `${Math.floor(diff / 86400000)}d ago`;
}

export function ChatView() {
  const {
    user, currentModel, setCurrentModel,
    selectedChatId, setSelectedChatId,
    chatSidebarOpen, toggleChatSidebar,
    selectedProjectId,
  } = useAppStore();

  const [chats, setChats] = useState<Chat[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [streamContent, setStreamContent] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Load chats list
  const loadChats = useCallback(() => {
    fetch(`/api/chats${selectedProjectId ? `?projectId=${selectedProjectId}` : ''}`, { headers: authHeaders() })
      .then((r) => r.json())
      .then(setChats)
      .catch(() => {});
  }, [selectedProjectId]);

  // Load chat messages
  const loadMessages = useCallback((chatId: string) => {
    fetch(`/api/chats/${chatId}`, { headers: authHeaders() })
      .then((r) => r.json())
      .then((data) => setMessages(data.messages || []))
      .catch(() => {});
  }, []);

  useEffect(() => { loadChats(); }, [loadChats]);
  useEffect(() => {
    if (selectedChatId) loadMessages(selectedChatId);
    else setMessages([]);
  }, [selectedChatId, loadMessages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamContent]);

  const createChat = async () => {
    const res = await fetch('/api/chats', {
      method: 'POST', headers: authHeaders(),
      body: JSON.stringify({ model: currentModel, projectId: selectedProjectId }),
    });
    const chat = await res.json();
    setChats((prev) => [chat, ...prev]);
    setSelectedChatId(chat.id);
    return chat;
  };

  const sendMessage = async () => {
    if (!input.trim() || streaming) return;
    const content = input.trim();
    setInput('');

    let chatId = selectedChatId;
    if (!chatId) {
      const chat = await createChat();
      chatId = chat.id;
    }

    const userMsg: Message = { id: 'temp-' + Date.now(), role: 'user', content, tokens: null, model: null, createdAt: new Date().toISOString(), chatId };
    setMessages((prev) => [...prev, userMsg]);
    setStreaming(true);
    setStreamContent('');

    try {
      const allMessages = [...messages, userMsg].map((m) => ({ role: m.role, content: m.content }));
      const res = await fetch(`/api/chats/${chatId}/messages`, {
        method: 'POST', headers: authHeaders(),
        body: JSON.stringify({ messages: allMessages, model: currentModel }),
      });

      if (!res.ok) {
        const err = await res.json();
        toast.error(err.error || 'Failed to send');
        setStreaming(false);
        return;
      }

      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      let full = '';

      while (reader) {
        const { done, value } = await reader.read();
        if (done) break;
        const text = decoder.decode(value, { stream: true });
        const lines = text.split('\n').filter((l) => l.startsWith('data: '));
        for (const line of lines) {
          const data = line.slice(6);
          if (data === '[DONE]') break;
          try {
            const parsed = JSON.parse(data);
            if (parsed.content) { full += parsed.content; setStreamContent(full); }
          } catch {}
        }
      }

      setMessages((prev) => [...prev, {
        id: 'msg-' + Date.now(), role: 'assistant', content: full,
        tokens: null, model: currentModel, createdAt: new Date().toISOString(), chatId: chatId || '',
      }]);
      setStreamContent('');
      loadChats(); // Refresh titles
    } catch {
      toast.error('Connection error');
    } finally {
      setStreaming(false);
    }
  };

  const deleteChat = async (id: string) => {
    await fetch(`/api/chats/${id}`, { method: 'DELETE', headers: authHeaders() });
    setChats((prev) => prev.filter((c) => c.id !== id));
    if (selectedChatId === id) { setSelectedChatId(null); setMessages([]); }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  };

  const filteredChats = chats.filter((c) => !searchQuery || c.title.toLowerCase().includes(searchQuery.toLowerCase()));

  return (
    <div className="flex-1 flex h-screen overflow-hidden">
      {/* Chat sidebar */}
      <AnimatePresence>
        {chatSidebarOpen && (
          <motion.div
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 260, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="border-r border-border bg-card/50 shrink-0 overflow-hidden"
          >
            <div className="w-[260px] h-full flex flex-col">
              <div className="p-3 space-y-2">
                <Button onClick={createChat} variant="outline" className="w-full justify-start gap-2 text-sm h-9">
                  <Plus className="w-3.5 h-3.5" /> New Chat
                </Button>
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                  <Input
                    placeholder="Search chats..."
                    className="pl-8 h-8 text-xs"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
              </div>
              <ScrollArea className="flex-1 px-2">
                <div className="space-y-0.5">
                  {filteredChats.map((chat) => (
                    <button
                      key={chat.id}
                      onClick={() => setSelectedChatId(chat.id)}
                      className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-left text-sm transition-colors group
                        ${selectedChatId === chat.id ? 'bg-accent' : 'hover:bg-accent/50'}
                      `}
                    >
                      <MessageSquare className={`w-3.5 h-3.5 shrink-0 ${selectedChatId === chat.id ? 'text-nova' : 'text-muted-foreground'}`} />
                      <span className="flex-1 truncate">{chat.title}</span>
                      <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                        {chat.isPinned && <Pin className="w-3 h-3 text-muted-foreground" />}
                        <button
                          onClick={(e) => { e.stopPropagation(); deleteChat(chat.id); }}
                          className="p-0.5 hover:bg-destructive/10 rounded text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </button>
                  ))}
                  {chats.length === 0 && (
                    <p className="text-xs text-muted-foreground text-center py-8">No chats yet</p>
                  )}
                </div>
              </ScrollArea>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main chat area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Chat header */}
        <div className="h-12 border-b border-border flex items-center justify-between px-4 shrink-0">
          <div className="flex items-center gap-2">
            {!chatSidebarOpen && (
              <Button variant="ghost" size="icon" className="w-8 h-8 mr-1" onClick={toggleChatSidebar}>
                <ChevronLeft className="w-4 h-4" />
              </Button>
            )}
            <Select value={currentModel} onValueChange={setCurrentModel}>
              <SelectTrigger className="w-[200px] h-8 text-xs border-0 shadow-none">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {AI_MODELS.map((m) => (
                  <SelectItem key={m.id} value={m.id} className="text-xs">
                    <div className="flex flex-col">
                      <span>{m.name}</span>
                      <span className="text-muted-foreground text-[10px]">{m.description} · {m.pricing.prompt}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-1">
            <Badge variant="outline" className="text-[10px] h-5">
              <Sparkles className="w-2.5 h-2.5 mr-1 text-nova" />
              {currentModel.split('/').pop()}
            </Badge>
          </div>
        </div>

        {/* Messages area */}
        <ScrollArea className="flex-1">
          {selectedChatId && messages.length === 0 && !streamContent ? (
            <div className="flex items-center justify-center h-full">
              <p className="text-sm text-muted-foreground">Loading...</p>
            </div>
          ) : !selectedChatId ? (
            <div className="flex flex-col items-center justify-center h-full px-4">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="max-w-lg text-center"
              >
                <div className="w-12 h-12 rounded-2xl nova-gradient flex items-center justify-center mx-auto mb-4">
                  <Sparkles className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-lg font-semibold mb-2">How can I help you today?</h3>
                <p className="text-sm text-muted-foreground mb-6">Start a conversation or try a template below.</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-left">
                  {CHAT_TEMPLATES.map((t) => (
                    <button
                      key={t.label}
                      onClick={() => { setInput(t.prompt); inputRef.current?.focus(); }}
                      className="flex items-center gap-2 p-3 rounded-xl border border-border/50 hover:border-border hover:bg-accent/50 transition-colors text-sm"
                    >
                      <MessageSquare className="w-4 h-4 text-nova shrink-0" />
                      <span className="text-muted-foreground">{t.label}</span>
                    </button>
                  ))}
                </div>
              </motion.div>
            </div>
          ) : (
            <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">
              {messages.map((msg) => (
                <MessageBubble key={msg.id} message={msg} />
              ))}
              {streamContent && (
                <div className="flex gap-3">
                  <Avatar className="w-8 h-8 shrink-0">
                    <AvatarFallback className="text-xs bg-nova/10 text-nova"><Sparkles className="w-4 h-4" /></AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="prose-nova text-sm"><ReactMarkdown>{streamContent}</ReactMarkdown></div>
                    <span className="inline-block w-1.5 h-4 bg-nova/60 animate-pulse rounded-sm mt-1" />
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          )}
        </ScrollArea>

        {/* Input area */}
        <div className="border-t border-border p-4 shrink-0">
          <div className="max-w-3xl mx-auto">
            <div className="relative flex items-end gap-2 rounded-xl border border-border bg-card p-2 focus-within:ring-2 focus-within:ring-nova/20 focus-within:border-nova/40 transition-all">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Send a message..."
                rows={1}
                className="flex-1 resize-none bg-transparent text-sm outline-none px-2 py-1.5 min-h-[36px] max-h-[120px]"
                style={{ height: 'auto', minHeight: '36px' }}
                onInput={(e) => { const t = e.target as HTMLTextAreaElement; t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 120) + 'px'; }}
              />
              <Button
                size="icon"
                className="w-8 h-8 rounded-lg bg-nova hover:bg-nova/90 text-nova-foreground shrink-0"
                onClick={sendMessage}
                disabled={!input.trim() || streaming}
              >
                <Send className="w-4 h-4" />
              </Button>
            </div>
            <p className="text-[10px] text-muted-foreground text-center mt-2">
              Nova can make mistakes. Verify important information.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function MessageBubble({ message }: { message: Message }) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === 'user';

  const copyContent = () => {
    navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className={`flex gap-3 ${isUser ? 'flex-row-reverse' : ''}`}
    >
      <Avatar className="w-8 h-8 shrink-0">
        <AvatarFallback className={`text-xs ${isUser ? 'bg-secondary' : 'bg-nova/10 text-nova'}`}>
          {isUser ? 'U' : <Sparkles className="w-4 h-4" />}
        </AvatarFallback>
      </Avatar>
      <div className={`flex-1 min-w-0 ${isUser ? 'flex flex-col items-end' : ''}`}>
        <div className={`text-xs font-medium mb-1 ${isUser ? 'text-right' : ''}`}>{isUser ? 'You' : 'Nova AI'}</div>
        {isUser ? (
          <div className="bg-secondary rounded-2xl rounded-tr-sm px-4 py-2.5 text-sm max-w-[80%]">
            <p className="whitespace-pre-wrap">{message.content}</p>
          </div>
        ) : (
          <div className="group relative">
            <div className="prose-nova text-sm">
              <ReactMarkdown
                components={{
                  code({ className, children, ...props }) {
                    const match = /language-(\w+)/.exec(className || '');
                    const codeStr = String(children).replace(/\n$/, '');
                    if (match) {
                      return (
                        <div className="relative my-3 rounded-lg overflow-hidden">
                          <div className="flex items-center justify-between px-4 py-2 bg-[#282c34] text-xs text-gray-400">
                            <span>{match[1]}</span>
                            <button onClick={() => { navigator.clipboard.writeText(codeStr); toast.success('Copied!'); }} className="hover:text-white transition-colors">
                              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                          <SyntaxHighlighter style={oneDark} language={match[1]} customStyle={{ margin: 0, borderRadius: 0, fontSize: '0.8rem' }}>
                            {codeStr}
                          </SyntaxHighlighter>
                        </div>
                      );
                    }
                    return <code className={className} {...props}>{children}</code>;
                  },
                }}
              >
                {message.content}
              </ReactMarkdown>
            </div>
            <div className="flex items-center gap-1 mt-2 opacity-0 group-hover:opacity-100 transition-opacity">
              <Button variant="ghost" size="icon" className="w-7 h-7" onClick={copyContent}>
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              </Button>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}
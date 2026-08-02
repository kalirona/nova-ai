'use client';

import { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import { authHeaders } from '@/hooks/use-auth-headers';
import { formatRelativeTime, cn } from '@/lib/utils';
import { CHATBOT_TEMPLATES } from '@/lib/constants';
import type { Chatbot } from '@/lib/types';
import type { KnowledgeBase } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import { Skeleton } from '@/components/ui/skeleton';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import {
  Bot, Plus, Trash2, Settings, Loader2, Send, MoreHorizontal,
  ArrowLeft, Star, MessageSquare, Copy, Check, Users, ExternalLink,
  FileText, Sparkles, Unlink, Link2, X, Search, Save, Clock,
  Eye, Palette, Building2, BookOpen, Layout, Shield, BarChart3,
  Play, MessageCircle, Hash, Globe, Megaphone, ChevronDown,
  Zap, Target, UserCircle, Mail, Phone, Calendar, AlertCircle,
  Download, Upload, Palette as PaintBucket, MousePointer,
  RotateCcw, Sun, Moon, Monitor, Code,
} from 'lucide-react';

// ---------------------------------------------------------------------------
// Types & Constants
// ---------------------------------------------------------------------------

type EmployeeStatus = 'active' | 'draft' | 'paused';
type ViewMode = 'list' | 'detail';

interface ConversationRules {
  maxMessagesPerConversation?: number;
  allowedTopics?: string[];
  blockedWords?: string[];
  language?: string;
  tonePreset?: string;
}

interface HumanHandoff {
  enabled?: boolean;
  trigger?: string;
  contactEmail?: string;
  contactPhone?: string;
  offlineMessage?: string;
  scheduleEnabled?: boolean;
  scheduleStart?: string;
  scheduleEnd?: string;
  scheduleDays?: number[];
}

interface WidgetSettings {
  theme?: string;
  primaryColor?: string;
  position?: string;
  title?: string;
  subtitle?: string;
  placeholder?: string;
  avatar?: string;
}

interface BusinessContextData {
  companyName?: string;
  industry?: string;
  companyDescription?: string;
  products?: string;
  targetAudience?: string;
}

interface WidgetConvItem {
  id: string;
  visitorId: string;
  visitorName: string | null;
  visitorEmail: string | null;
  status: string;
  messageCount: number;
  lastMessage: { role: string; content: string } | null;
  lastMessageAt: string;
  createdAt: string;
}

interface WidgetMsgItem {
  id: string;
  role: string;
  content: string;
  createdAt: string;
}

const PERSONALITY_TRAITS = [
  'Friendly', 'Professional', 'Casual', 'Empathetic', 'Direct',
  'Humorous', 'Formal', 'Enthusiastic', 'Patient', 'Knowledgeable',
];

const INSTRUCTION_TEMPLATES: Record<string, string> = {
  'Customer Support': 'You are a helpful customer support representative. Answer questions clearly and politely. Escalate complex issues to a human agent when needed. Always provide step-by-step guidance and be empathetic to the customer\'s situation.',
  'Sales': 'You are a knowledgeable sales assistant. Help potential customers understand our products and services. Answer questions about pricing, features, and benefits. Guide them toward the right solution for their needs without being pushy.',
  'Technical Help': 'You are a technical support specialist. Help users troubleshoot issues with our products. Provide clear, step-by-step instructions. Explain technical concepts in accessible language. Escalate when issues cannot be resolved.',
  'General Assistant': 'You are a helpful general-purpose assistant. Help users with a wide variety of tasks. Be proactive, clear, and concise. Ask follow-up questions when needed to provide better answers.',
};

const SUGGESTED_GREETINGS = [
  "Hi there! 👋 I'm here to help. What can I do for you today?",
  "Hello! Welcome to our support. How can I assist you?",
  "Hey! I'm your AI assistant. Feel free to ask me anything!",
  "Good day! I'm ready to help you with any questions you might have.",
];

const INDUSTRIES = [
  'Technology', 'E-commerce', 'Healthcare', 'Education',
  'Finance', 'Real Estate', 'Other',
];

const WIDGET_COLORS: Record<string, string> = {
  teal: '#14b8a6',
  emerald: '#10b981',
  violet: '#8b5cf6',
  rose: '#f43f5e',
  amber: '#f59e0b',
  sky: '#0ea5e9',
  orange: '#f97316',
};

const WIDGET_AVATARS = ['🤖', '💬', '👋', '🧠', '⚡', '🎯'];

const MOCK_CONVERSATIONS = [
  { id: '1', user: 'Alice Johnson', topic: 'Account Setup', time: '2h ago', rating: 5 },
  { id: '2', user: 'Bob Smith', topic: 'Billing Issue', time: '4h ago', rating: 4 },
  { id: '3', user: 'Carol White', topic: 'Product Inquiry', time: '6h ago', rating: 5 },
  { id: '4', user: 'David Brown', topic: 'Technical Support', time: '1d ago', rating: 3 },
  { id: '5', user: 'Eve Davis', topic: 'Feature Request', time: '1d ago', rating: 4 },
];

const MOCK_TOPICS = [
  { name: 'Billing', count: 45 },
  { name: 'Account Setup', count: 38 },
  { name: 'Product Info', count: 32 },
  { name: 'Technical Support', count: 28 },
  { name: 'Feature Requests', count: 19 },
];

const MOCK_WEEKLY_DATA = [
  { day: 'Mon', count: 12 },
  { day: 'Tue', count: 19 },
  { day: 'Wed', count: 15 },
  { day: 'Thu', count: 22 },
  { day: 'Fri', count: 18 },
  { day: 'Sat', count: 8 },
  { day: 'Sun', count: 5 },
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function parseJSON<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function getStatusBadgeVariant(status: EmployeeStatus): 'default' | 'secondary' | 'outline' {
  if (status === 'active') return 'default';
  if (status === 'paused') return 'secondary';
  return 'outline';
}

// Widget embed code generators
function getWidgetUrl(): string {
  if (typeof window !== 'undefined') return window.location.origin;
  return 'YOUR_WIDGET_URL'; // Replace with your app URL, e.g. https://your-app.com
}

function generateFloatingSnippet(employeeId: string, settings: WidgetSettings = {}): string {
  const pos = settings.position || 'bottom-right';
  const colorHex = WIDGET_COLORS[settings.primaryColor || 'teal'] || WIDGET_COLORS.teal;
  const avatar = settings.avatar || '🤖';
  return `<!-- BusinessHub AI Employee - Floating Widget -->
<!-- Replace YOUR_WIDGET_URL with your app URL (e.g. https://your-app.com) -->
<div id="bh-widget-container"></div>
<script>
(function() {
  var WIDGET_URL = '${getWidgetUrl()}';
  var employeeId = '${employeeId}';
  var container = document.getElementById('bh-widget-container');

  // Create floating button
  var fab = document.createElement('div');
  fab.id = 'bh-widget-fab';
  fab.style.cssText = 'position:fixed;${pos === 'bottom-right' ? 'right:24px' : 'left:24px'};bottom:24px;width:60px;height:60px;border-radius:50%;background:${colorHex};color:white;font-size:28px;display:flex;align-items:center;justify-content:center;cursor:pointer;box-shadow:0 4px 20px rgba(0,0,0,0.2);z-index:99999;transition:transform 0.2s,box-shadow 0.2s;';
  fab.innerHTML = '${avatar}';
  fab.onmouseenter = function(){ fab.style.transform='scale(1.1)'; fab.style.boxShadow='0 6px 28px rgba(0,0,0,0.3)'; };
  fab.onmouseleave = function(){ fab.style.transform='scale(1)'; fab.style.boxShadow='0 4px 20px rgba(0,0,0,0.2)'; };
  container.appendChild(fab);

  // Create chat window
  var chatWin = document.createElement('div');
  chatWin.id = 'bh-widget-chat';
  chatWin.style.cssText = 'position:fixed;${pos === 'bottom-right' ? 'right:24px' : 'left:24px'};bottom:96px;width:380px;height:520px;border-radius:16px;overflow:hidden;box-shadow:0 12px 48px rgba(0,0,0,0.18);z-index:99999;opacity:0;pointer-events:none;transform:translateY(16px) scale(0.95);transition:opacity 0.25s,transform 0.25s,pointer-events 0s;';
  var iframe = document.createElement('iframe');
  iframe.src = WIDGET_URL + '/api/widget/' + employeeId;
  iframe.style.cssText = 'width:100%;height:100%;border:none;';
  iframe.setAttribute('allow', 'microphone');
  iframe.setAttribute('loading', 'lazy');
  chatWin.appendChild(iframe);
  container.appendChild(chatWin);

  var isOpen = false;
  fab.onclick = function() {
    isOpen = !isOpen;
    chatWin.style.opacity = isOpen ? '1' : '0';
    chatWin.style.pointerEvents = isOpen ? 'auto' : 'none';
    chatWin.style.transform = isOpen ? 'translateY(0) scale(1)' : 'translateY(16px) scale(0.95)';
  };
})();
<\/script>`;
}

function generateInlineSnippet(employeeId: string, settings: WidgetSettings = {}): string {
  return `<!-- BusinessHub AI Employee - Inline Widget -->
<!-- Replace YOUR_WIDGET_URL with your app URL (e.g. https://your-app.com) -->
<div id="bh-employee-root" style="width:100%;max-width:420px;height:560px;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.1);"></div>
<script>
(function() {
  var WIDGET_URL = '${getWidgetUrl()}';
  var employeeId = '${employeeId}';
  var root = document.getElementById('bh-employee-root');
  var iframe = document.createElement('iframe');
  iframe.src = WIDGET_URL + '/api/widget/' + employeeId;
  iframe.style.cssText = 'width:100%;height:100%;border:none;';
  iframe.setAttribute('allow', 'microphone');
  iframe.setAttribute('loading', 'lazy');
  root.appendChild(iframe);
})();
<\/script>`;
}

function generateIframeSnippet(employeeId: string, settings: WidgetSettings = {}): string {
  const pos = settings.position || 'bottom-right';
  return `<!-- BusinessHub AI Employee - iframe -->
<!-- Replace YOUR_WIDGET_URL with your app URL (e.g. https://your-app.com) -->
<iframe
  src="${getWidgetUrl()}/api/widget/${employeeId}"
  width="380" height="520"
  style="position:fixed; ${pos === 'bottom-right' ? 'right:20px;bottom:20px' : 'left:20px;bottom:20px'}; border:none; border-radius:12px; box-shadow:0 8px 32px rgba(0,0,0,0.12); z-index:99999;"
  title="AI Employee Chat"
  allow="microphone"
  loading="lazy"
/>`;
}

function generateHtmlSnippet(employeeId: string, settings: WidgetSettings = {}): string {
  const theme = settings.theme || 'light';
  const primaryColor = settings.primaryColor || 'teal';
  const colorHex = WIDGET_COLORS[primaryColor] || WIDGET_COLORS.teal;
  const avatar = settings.avatar || '🤖';
  const title = settings.title || 'Chat Assistant';
  const subtitle = settings.subtitle || 'We typically reply in minutes';
  const placeholder = settings.placeholder || 'Type your message...';
  return `<!-- BusinessHub AI Employee - Self-Contained HTML -->
<!-- Replace YOUR_WIDGET_URL with your app URL (e.g. https://your-app.com) -->
<div id="bh-chat-widget" style="position:fixed;${settings.position === 'bottom-left' ? 'left' : 'right'}:24px;bottom:24px;width:380px;height:520px;border-radius:16px;overflow:hidden;box-shadow:0 12px 40px rgba(0,0,0,0.15);z-index:99999;font-family:system-ui,-apple-system,sans-serif;background:${theme === 'dark' ? '#1a1a2e' : '#fff'};display:flex;flex-direction:column;">
  <div style="padding:14px 16px;background:${colorHex};color:white;display:flex;align-items:center;gap:10px;flex-shrink:0;">
    <span style="font-size:22px;">${avatar}</span>
    <div><div style="font-size:15px;font-weight:600;">${title}</div><div style="font-size:11px;opacity:0.85;">${subtitle}</div></div>
  </div>
  <div id="bh-chat-msgs" style="flex:1;overflow-y:auto;padding:16px;display:flex;flex-direction:column;gap:10px;"></div>
  <div style="padding:12px 16px;border-top:1px solid ${theme === 'dark' ? '#333' : '#e2e8f0'};display:flex;gap:8px;flex-shrink:0;">
    <input id="bh-chat-input" type="text" placeholder="${placeholder}" style="flex:1;padding:10px 14px;border-radius:12px;border:1px solid ${theme === 'dark' ? '#444' : '#e2e8f0'};background:${theme === 'dark' ? '#2a2a3e' : '#f8fafc'};color:${theme === 'dark' ? '#e2e8f0' : '#1e293b'};font-size:14px;outline:none;" />
    <button id="bh-chat-send" style="width:40px;height:40px;border-radius:12px;border:none;background:${colorHex};color:white;cursor:pointer;display:flex;align-items:center;justify-content:center;flex-shrink:0;">&#10148;</button>
  </div>
</div>
<script>
(function(){
  var API='${getWidgetUrl()}/api/widget/${employeeId}/chat',msgs=[],msgsEl=document.getElementById('bh-chat-msgs'),inputEl=document.getElementById('bh-chat-input'),sendBtn=document.getElementById('bh-chat-send'),sending=false;
  function addMsg(r,t){var d=document.createElement('div');d.style.cssText='max-width:85%;padding:10px 14px;border-radius:16px;font-size:14px;line-height:1.5;word-wrap:break-word;white-space:pre-wrap;'+(r==='user'?'align-self:flex-end;background:${colorHex};color:white;border-bottom-right-radius:4px;':'align-self:flex-start;background:${theme === 'dark' ? '#2a2a3e' : '#f1f5f9'};color:${theme === 'dark' ? '#e2e8f0' : '#1e293b'};border-bottom-left-radius:4px;');d.textContent=t;msgsEl.appendChild(d);msgsEl.scrollTop=msgsEl.scrollHeight;}
  function send(){var t=inputEl.value.trim();if(!t||sending)return;sending=true;sendBtn.disabled=true;inputEl.value='';addMsg('user',t);msgs.push({role:'user',content:t});var typing=document.createElement('div');typing.id='bh-typing';typing.style.cssText='align-self:flex-start;padding:10px 14px;border-radius:16px;background:${theme === 'dark' ? '#2a2a3e' : '#f1f5f9'};font-size:12px;color:${theme === 'dark' ? '#888' : '#94a3b8'};';typing.textContent='Typing...';msgsEl.appendChild(typing);msgsEl.scrollTop=msgsEl.scrollHeight;
    fetch(API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({messages:msgs})}).then(function(r){if(!r.ok)return r.json().then(function(e){addMsg('assistant',e.error||'Error');});var reader=r.body.getReader(),decoder=new TextDecoder(),buf='',full='';
      function read(){reader.read().then(function(res){if(res.done){var el=document.getElementById('bh-typing');if(el)el.remove();if(!full){addMsg('assistant','No response.');}return;}buf+=decoder.decode(res.value,{stream:true});var lines=buf.split('\\n');buf=lines.pop();for(var i=0;i<lines.length;i++){if(!lines[i].startsWith('data: '))continue;var data=lines[i].slice(6).trim();if(data==='[DONE]')continue;try{var p=JSON.parse(data);if(p.content){full+=p.content;var el=document.getElementById('bh-typing');if(el){el.textContent=full;}else{addMsg('assistant',full);}msgsEl.scrollTop=msgsEl.scrollHeight;}}catch(e){}}read();}).catch(function(){var el=document.getElementById('bh-typing');if(el)el.remove();addMsg('assistant','Network error.');});}
      read();
    }).catch(function(){var el=document.getElementById('bh-typing');if(el)el.remove();addMsg('assistant','Network error.');}).finally(function(){sending=false;sendBtn.disabled=false;inputEl.focus();});
  }
  sendBtn.onclick=send;inputEl.onkeydown=function(e){if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send();}};inputEl.focus();
})();
<\/script>`;
}

function generateReactSnippet(employeeId: string, settings: WidgetSettings = {}): string {
  return `// BusinessHub AI Employee - React Component
// Install: No extra dependencies needed (uses native fetch + SSE)

import { useEffect, useRef, useState, useCallback } from 'react';

interface WidgetProps {
  widgetUrl?: string; // e.g. 'https://your-app.com'
  employeeId: string;
  theme?: 'light' | 'dark';
  primaryColor?: string;
  position?: 'bottom-right' | 'bottom-left';
}

export function AIEmployeeWidget({
  widgetUrl = '${getWidgetUrl()}',
  employeeId,
  theme = '${settings.theme || 'light'}',
  primaryColor = '${settings.primaryColor || 'teal'}',
  position = '${settings.position || 'bottom-right'}',
}: WidgetProps) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Array<{ role: string; content: string }>>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = useCallback(async () => {
    const text = input.trim();
    if (!text || sending) return;
    const userMsg = { role: 'user', content: text };
    const all = [...messages, userMsg];
    setMessages(all);
    setInput('');
    setSending(true);

    try {
      const res = await fetch(\`\
        \${widgetUrl}/api/widget/\${employeeId}/chat\`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ messages: all }),
        }
      );
      if (!res.ok) {
        setMessages(prev => [...prev, { role: 'assistant', content: 'Error: ' + res.statusText }]);
        return;
      }
      const reader = res.body?.getReader();
      if (!reader) return;
      const decoder = new TextDecoder();
      let full = '';
      let buffer = '';
      setMessages(prev => [...prev, { role: 'assistant', content: '' }]);
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\\n');
        buffer = lines.pop() || '';
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const data = line.slice(6).trim();
          if (data === '[DONE]') continue;
          try {
            const p = JSON.parse(data);
            if (p.content) {
              full += p.content;
              setMessages(prev => {
                const next = [...prev];
                next[next.length - 1] = { role: 'assistant', content: full };
                return next;
              });
            }
          } catch {}
        }
      }
    } catch {
      setMessages(prev => [...prev, { role: 'assistant', content: 'Network error. Please try again.' }]);
    } finally {
      setSending(false);
    }
  }, [input, messages, sending, widgetUrl, employeeId]);

  const isLeft = position.includes('left');
  const chatStyle: React.CSSProperties = {
    position: 'fixed', [isLeft ? 'left' : 'right']: 24, bottom: 96,
    width: 380, height: 520, borderRadius: 16, overflow: 'hidden',
    boxShadow: '0 12px 48px rgba(0,0,0,0.18)', zIndex: 99999,
    background: theme === 'dark' ? '#1a1a2e' : '#fff', color: theme === 'dark' ? '#e2e8f0' : '#1e293b',
    display: 'flex', flexDirection: 'column', fontFamily: 'system-ui, sans-serif',
    opacity: open ? 1 : 0, pointerEvents: open ? 'auto' : 'none',
    transform: open ? 'translateY(0) scale(1)' : 'translateY(16px) scale(0.95)',
    transition: 'opacity 0.25s, transform 0.25s, pointer-events 0s',
  };

  return (
    <>
      {open && (
        <div style={chatStyle}>
          <div style={{ padding: '14px 16px', background: '${WIDGET_COLORS[settings.primaryColor || 'teal'] || WIDGET_COLORS.teal}', color: 'white', display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 22 }}>${settings.avatar || '🤖'}</span>
            <div>
              <div style={{ fontSize: 15, fontWeight: 600 }}>${settings.title || 'Chat Assistant'}</div>
              <div style={{ fontSize: 11, opacity: 0.85 }}>${settings.subtitle || 'We typically reply in minutes'}</div>
            </div>
          </div>
          <div style={{ flex: 1, overflowY: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
            {messages.map((m, i) => (
              <div key={i} style={{
                maxWidth: '85%', padding: '10px 14px', borderRadius: 16, fontSize: 14, lineHeight: 1.5, wordBreak: 'break-word', whiteSpace: 'pre-wrap',
                alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                background: m.role === 'user' ? '${WIDGET_COLORS[settings.primaryColor || 'teal'] || WIDGET_COLORS.teal}' : (theme === 'dark' ? '#2a2a3e' : '#f1f5f9'),
                color: m.role === 'user' ? 'white' : (theme === 'dark' ? '#e2e8f0' : '#1e293b'),
                borderBottomRightRadius: m.role === 'user' ? 4 : 16,
                borderBottomLeftRadius: m.role === 'assistant' ? 4 : 16,
              }}>{m.content || (sending && i === messages.length - 1 ? 'Thinking...' : '')}</div>
            ))}
            <div ref={endRef} />
          </div>
          <div style={{ padding: '12px 16px', borderTop: \`1px solid \${theme === 'dark' ? '#333' : '#e2e8f0'}\`, display: 'flex', gap: 8 }}>
            <input value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') sendMessage(); }}
              placeholder="${settings.placeholder || 'Type your message...'}" style={{ flex: 1, padding: '10px 14px', borderRadius: 12, border: \`1px solid \${theme === 'dark' ? '#444' : '#e2e8f0'}\`, background: theme === 'dark' ? '#2a2a3e' : '#f8fafc', color: theme === 'dark' ? '#e2e8f0' : '#1e293b', fontSize: 14, outline: 'none' }} />
            <button onClick={sendMessage} disabled={sending} style={{ width: 40, height: 40, borderRadius: 12, border: 'none', background: '${WIDGET_COLORS[settings.primaryColor || 'teal'] || WIDGET_COLORS.teal}', color: 'white', cursor: 'pointer' }}>\u2192</button>
          </div>
        </div>
      )}
      <button onClick={() => setOpen(o => !o)} style={{
        position: 'fixed', [isLeft ? 'left' : 'right']: 24, bottom: 24,
        width: 60, height: 60, borderRadius: '50%', border: 'none',
        background: '${WIDGET_COLORS[settings.primaryColor || 'teal'] || WIDGET_COLORS.teal}', color: 'white',
        fontSize: 28, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
        boxShadow: '0 4px 20px rgba(0,0,0,0.2)', zIndex: 99999,
      }}>${settings.avatar || '🤖'}</button>
    </>
  );
}`;
}

function generateNextjsSnippet(employeeId: string, settings: WidgetSettings = {}): string {
  return `// BusinessHub AI Employee - Next.js Component
// File: components/ai-employee-widget.tsx
'use client';

import { useEffect, useRef, useState, useCallback } from 'react';

interface WidgetProps {
  widgetUrl?: string;
  employeeId: string;
}

export function AIEmployeeWidget({ widgetUrl = '${getWidgetUrl()}', employeeId }: WidgetProps) {
  // Uses a self-contained iframe — zero client-side AI dependencies
  const [open, setOpen] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  return (
    <>
      {open && (
        <div
          className="fixed ${settings.position === 'bottom-left' ? 'left-6' : 'right-6'} bottom-24 z-[99999] w-[380px] h-[520px] rounded-2xl overflow-hidden shadow-2xl"
          style={{
            opacity: open ? 1 : 0,
            transform: open ? 'translateY(0) scale(1)' : 'translateY(16px) scale(0.95)',
            transition: 'opacity 0.25s, transform 0.25s',
          }}
        >
          <iframe
            ref={iframeRef}
            src={\`\${widgetUrl}/api/widget/\${employeeId}\`}
            className="w-full h-full border-none"
            allow="microphone"
            loading="lazy"
          />
        </div>
      )}
      <button
        onClick={() => setOpen(o => !o)}
        className="fixed ${settings.position === 'bottom-left' ? 'left-6' : 'right-6'} bottom-6 z-[99999] w-[60px] h-[60px] rounded-full border-none text-white text-3xl flex items-center justify-center shadow-lg cursor-pointer hover:scale-110 transition-transform"
        style={{ background: '${WIDGET_COLORS[settings.primaryColor || 'teal'] || WIDGET_COLORS.teal}' }}
      >
        ${settings.avatar || '🤖'}
      </button>
    </>
  );
}

// Usage in your page:
// import { AIEmployeeWidget } from '@/components/ai-employee-widget';
// <AIEmployeeWidget employeeId="${employeeId}" />`;
}

function getStatusColor(status: EmployeeStatus) {
  if (status === 'active') return 'bg-emerald-500 text-white';
  if (status === 'paused') return 'bg-amber-500 text-white';
  return 'bg-muted text-muted-foreground';
}

function renderStars(rating: number) {
  return (
    <span className="flex items-center gap-0.5">
      {Array.from({ length: 5 }).map((_, i) => (
        <Star
          key={i}
          className={cn('w-3 h-3', i < Math.round(rating) ? 'text-amber-400 fill-amber-400' : 'text-muted-foreground/30')}
        />
      ))}
    </span>
  );
}

function formatFileSize(bytes: number | null): string {
  if (!bytes) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

// ---------------------------------------------------------------------------
// Main Component
// ---------------------------------------------------------------------------

export function AssistantView() {
  // --- List mode state ---
  const [employees, setEmployees] = useState<Chatbot[]>([]);
  const [loading, setLoading] = useState(true);

  // --- View mode ---
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // --- Create dialog ---
  const [createOpen, setCreateOpen] = useState(false);
  const [createName, setCreateName] = useState('');
  const [createDesc, setCreateDesc] = useState('');
  const [createTemplate, setCreateTemplate] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  // --- Detail mode state ---
  const [activeTab, setActiveTab] = useState('instructions');
  const [instructions, setInstructions] = useState('');
  const [personality, setPersonality] = useState('');
  const [greeting, setGreeting] = useState('');
  const [businessContext, setBusinessContext] = useState<BusinessContextData>({});
  const [conversationRules, setConversationRules] = useState<ConversationRules>({});
  const [humanHandoff, setHumanHandoff] = useState<HumanHandoff>({});
  const [widgetSettings, setWidgetSettings] = useState<WidgetSettings>({});
  const [knowledgeIds, setKnowledgeIds] = useState<string[]>([]);

  // --- Knowledge bases ---
  const [allKnowledge, setAllKnowledge] = useState<KnowledgeBase[]>([]);
  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  const [linkSearch, setLinkSearch] = useState('');

  // --- Test playground ---
  const [testMessages, setTestMessages] = useState<Array<{ role: string; content: string }>>([]);
  const [testInput, setTestInput] = useState('');
  const [testSending, setTestSending] = useState(false);

  // --- Widget Conversations ---
  const [widgetConvs, setWidgetConvs] = useState<WidgetConvItem[]>([]);
  const [widgetConvsLoading, setWidgetConvsLoading] = useState(false);
  const [widgetConvsPage, setWidgetConvsPage] = useState(1);
  const [widgetConvsTotal, setWidgetConvsTotal] = useState(0);
  const [selectedConvId, setSelectedConvId] = useState<string | null>(null);
  const [convMessages, setConvMessages] = useState<WidgetMsgItem[]>([]);
  const [convMessagesLoading, setConvMessagesLoading] = useState(false);
  const [convSearch, setConvSearch] = useState('');

  // --- Auto-save ---
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // --- Available topic input ---
  const [topicInput, setTopicInput] = useState('');
  const [blockedInput, setBlockedInput] = useState('');

  // --- Ref for scroll to bottom in test ---
  const testScrollRef = useRef<HTMLDivElement>(null);

  // --- Ref for scroll to bottom in conv messages ---
  const convMsgEndRef = useRef<HTMLDivElement>(null);

  // =======================================================================
  // Data loading
  // =======================================================================

  const loadEmployees = useCallback(() => {
    setLoading(true);
    fetch('/api/chatbots', { headers: authHeaders() })
      .then((r) => r.json())
      .then((data) => setEmployees(Array.isArray(data) ? data : []))
      .catch(() => toast.error('Failed to load employees'))
      .finally(() => setLoading(false));
  }, []);

  const loadKnowledge = useCallback(() => {
    fetch('/api/knowledge', { headers: authHeaders() })
      .then((r) => r.json())
      .then((data) => setAllKnowledge(Array.isArray(data) ? data : []))
      .catch(() => {});
  }, []);

  useEffect(() => { loadEmployees(); loadKnowledge(); }, [loadEmployees, loadKnowledge]);

  // =======================================================================
  // Selected employee
  // =======================================================================

  const selectedEmployee = useMemo(
    () => employees.find((e) => e.id === selectedId) ?? null,
    [employees, selectedId],
  );

  // =======================================================================
  // Populate detail fields from selected employee
  // =======================================================================

  useEffect(() => {
    if (!selectedEmployee) return;
    setInstructions(selectedEmployee.instructions || '');
    setPersonality(selectedEmployee.personality || '');
    setGreeting(selectedEmployee.greeting || '');
    setBusinessContext(parseJSON<BusinessContextData>(selectedEmployee.businessContext, {}));
    setConversationRules(parseJSON<ConversationRules>(selectedEmployee.conversationRules, {}));
    setHumanHandoff(parseJSON<HumanHandoff>(selectedEmployee.humanHandoff, {}));
    setWidgetSettings(parseJSON<WidgetSettings>(selectedEmployee.widgetSettings, {}));
    setKnowledgeIds(parseJSON<string[]>(selectedEmployee.knowledgeIds, []));
    setTestMessages([]);
    setActiveTab('instructions');
  }, [selectedId]);

  // =======================================================================
  // Auto-save helper (debounced)
  // =======================================================================

  const autoSave = useCallback(
    (patch: Record<string, unknown>) => {
      if (!selectedId) return;
      setSaveStatus('saving');
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(async () => {
        try {
          const res = await fetch(`/api/chatbots/${selectedId}`, {
            method: 'PUT',
            headers: authHeaders(),
            body: JSON.stringify(patch),
          });
          if (res.ok) {
            setSaveStatus('saved');
            // Refresh employee list to keep in sync
            loadEmployees();
          } else {
            toast.error('Failed to save changes');
            setSaveStatus('idle');
          }
        } catch {
          toast.error('Failed to save changes');
          setSaveStatus('idle');
        }
      }, 1000);
    },
    [selectedId, loadEmployees],
  );

  // =======================================================================
  // Create Employee
  // =======================================================================

  const handleCreate = async () => {
    if (!createName.trim()) return;
    setCreating(true);
    const tpl = CHATBOT_TEMPLATES.find((t) => t.id === createTemplate);
    try {
      const res = await fetch('/api/chatbots', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          name: createName.trim(),
          description: createDesc.trim() || null,
          instructions: tpl?.instructions || '',
          status: 'draft',
        }),
      });
      if (!res.ok) { toast.error('Failed to create employee'); return; }
      toast.success('Employee created!');
      setCreateOpen(false);
      resetCreateDialog();
      loadEmployees();
    } catch {
      toast.error('Failed to create employee');
    } finally { setCreating(false); }
  };

  const resetCreateDialog = () => {
    setCreateName('');
    setCreateDesc('');
    setCreateTemplate(null);
  };

  // =======================================================================
  // Delete / Duplicate
  // =======================================================================

  const handleDelete = async (id: string) => {
    try {
      await fetch(`/api/chatbots/${id}`, { method: 'DELETE', headers: authHeaders() });
      toast.success('Employee deleted');
      if (selectedId === id) { setViewMode('list'); setSelectedId(null); }
      loadEmployees();
    } catch { toast.error('Failed to delete'); }
  };

  const handleDuplicate = async (emp: Chatbot) => {
    try {
      const res = await fetch('/api/chatbots', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          name: `${emp.name} (Copy)`,
          description: emp.description,
          instructions: emp.instructions,
          status: 'draft',
        }),
      });
      if (!res.ok) { toast.error('Failed to duplicate'); return; }
      toast.success('Employee duplicated');
      loadEmployees();
    } catch { toast.error('Failed to duplicate'); }
  };

  // =======================================================================
  // Status change
  // =======================================================================

  const handleStatusChange = (newStatus: EmployeeStatus) => {
    if (!selectedId) return;
    autoSave({ status: newStatus });
  };

  // =======================================================================
  // Knowledge linking / unlinking
  // =======================================================================

  const linkKnowledge = (kbId: string) => {
    const updated = [...knowledgeIds, kbId];
    setKnowledgeIds(updated);
    autoSave({ knowledgeIds: updated });
    toast.success('Knowledge base linked');
  };

  const unlinkKnowledge = (kbId: string) => {
    const updated = knowledgeIds.filter((id) => id !== kbId);
    setKnowledgeIds(updated);
    autoSave({ knowledgeIds: updated });
    toast.success('Knowledge base unlinked');
  };

  // =======================================================================
  // Tag input handlers
  // =======================================================================

  const addTopic = () => {
    const val = topicInput.trim();
    if (!val) return;
    const updated = [...(conversationRules.allowedTopics || []), val];
    setConversationRules((prev) => ({ ...prev, allowedTopics: updated }));
    setTopicInput('');
    autoSave({ conversationRules: { ...conversationRules, allowedTopics: updated } });
  };

  const removeTopic = (idx: number) => {
    const updated = (conversationRules.allowedTopics || []).filter((_, i) => i !== idx);
    setConversationRules((prev) => ({ ...prev, allowedTopics: updated }));
    autoSave({ conversationRules: { ...conversationRules, allowedTopics: updated } });
  };

  const addBlockedWord = () => {
    const val = blockedInput.trim();
    if (!val) return;
    const updated = [...(conversationRules.blockedWords || []), val];
    setConversationRules((prev) => ({ ...prev, blockedWords: updated }));
    setBlockedInput('');
    autoSave({ conversationRules: { ...conversationRules, blockedWords: updated } });
  };

  const removeBlockedWord = (idx: number) => {
    const updated = (conversationRules.blockedWords || []).filter((_, i) => i !== idx);
    setConversationRules((prev) => ({ ...prev, blockedWords: updated }));
    autoSave({ conversationRules: { ...conversationRules, blockedWords: updated } });
  };

  // =======================================================================
  // Test playground chat
  // =======================================================================

  // Load widget conversations when tab is active
  useEffect(() => {
    if (activeTab === 'conversations' && selectedEmployee) {
      loadWidgetConversations(1, convSearch);
      setSelectedConvId(null);
      setConvMessages([]);
    }
  }, [activeTab, selectedEmployee]);

  // Auto-scroll conv messages
  useEffect(() => {
    convMsgEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [convMessages]);

  useEffect(() => {
    if (testScrollRef.current) {
      testScrollRef.current.scrollTop = testScrollRef.current.scrollHeight;
    }
  }, [testMessages]);

  const handleTestSend = async () => {
    if (!testInput.trim() || !selectedEmployee || testSending) return;
    const userMsg = testInput.trim();
    setTestInput('');
    setTestMessages((prev) => [...prev, { role: 'user', content: userMsg }]);
    setTestSending(true);

    const systemParts: string[] = [];
    if (instructions) systemParts.push(instructions);
    if (personality) systemParts.push(`Personality: ${personality}`);
    if (selectedEmployee.businessContext) {
      const bc = parseJSON<BusinessContextData>(selectedEmployee.businessContext, {});
      if (bc.companyName) systemParts.push(`Company: ${bc.companyName}`);
      if (bc.industry) systemParts.push(`Industry: ${bc.industry}`);
      if (bc.companyDescription) systemParts.push(`About: ${bc.companyDescription}`);
      if (bc.products) systemParts.push(`Products: ${bc.products}`);
      if (bc.targetAudience) systemParts.push(`Target Audience: ${bc.targetAudience}`);
    }
    if (greeting) systemParts.push(`Greeting: ${greeting}`);
    const systemPrompt = systemParts.join('\n\n') || 'You are a helpful assistant.';

    const messages = [
      { role: 'system', content: systemPrompt },
      ...testMessages.map((m) => ({ role: m.role, content: m.content })),
      { role: 'user', content: userMsg },
    ];

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ messages }),
      });
      if (!res.ok || !res.body) {
        setTestMessages((prev) => [...prev, { role: 'assistant', content: 'Failed to get response.' }]);
        return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let fullContent = '';
      // Add an empty assistant message that we'll stream into
      setTestMessages((prev) => [...prev, { role: 'assistant', content: '' }]);
      let buffer = '';
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6);
            if (data === '[DONE]') continue;
            try {
              const parsed = JSON.parse(data);
              if (parsed.error) {
                fullContent += `Error: ${parsed.message}`;
              } else if (parsed.content) {
                fullContent += parsed.content;
              }
            } catch { /* ignore parse errors */ }
          }
        }
        // Update the last assistant message with accumulated content
        setTestMessages((prev) => {
          const updated = [...prev];
          updated[updated.length - 1] = { role: 'assistant', content: fullContent };
          return updated;
        });
      }
    } catch {
      setTestMessages((prev) => [...prev, { role: 'assistant', content: 'Failed to get response.' }]);
    } finally { setTestSending(false); }
  };

  // =======================================================================
  // Stats computation
  // =======================================================================

  const stats = useMemo(() => {
    const total = employees.length;
    const active = employees.filter((e) => e.status === 'active').length;
    const draft = employees.filter((e) => e.status === 'draft').length;
    return { total, active, draft };
  }, [employees]);

  // =======================================================================
  // Linked knowledge bases
  // =======================================================================

  const linkedKnowledge = useMemo(
    () => knowledgeIds.map((id) => allKnowledge.find((kb) => kb.id === id)).filter(Boolean) as KnowledgeBase[],
    [knowledgeIds, allKnowledge],
  );

  const availableKnowledge = useMemo(
    () => allKnowledge.filter((kb) => !knowledgeIds.includes(kb.id) && kb.name.toLowerCase().includes(linkSearch.toLowerCase())),
    [allKnowledge, knowledgeIds, linkSearch],
  );

  // =======================================================================
  // Save indicator
  // =======================================================================

  const SaveIndicator = () => (
    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
      {saveStatus === 'saving' && <><Loader2 className="w-3 h-3 animate-spin" /><span>Saving...</span></>}
      {saveStatus === 'saved' && <><Check className="w-3 h-3 text-emerald-500" /><span>Saved</span></>}
    </div>
  );

  // =======================================================================
  // List Mode
  // =======================================================================

  const renderListMode = () => (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-bold">AI Employees</h2>
          <p className="text-sm text-muted-foreground">Create and manage your AI-powered workforce.</p>
        </div>
        <Button className="bg-bh hover:bg-bh/90 text-bh-foreground" onClick={() => setCreateOpen(true)}>
          <Plus className="w-4 h-4 mr-2" />Create Employee
        </Button>
      </div>

      {/* Stats bar */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Total Employees', value: stats.total, icon: Users, color: 'text-bh' },
          { label: 'Active', value: stats.active, icon: Zap, color: 'text-emerald-500' },
          { label: 'Draft', value: stats.draft, icon: FileText, color: 'text-amber-500' },
        ].map((stat) => (
          <Card key={stat.label} className="border-border/50">
            <CardContent className="p-4 flex items-center gap-3">
              <div className={cn('w-9 h-9 rounded-lg flex items-center justify-center bg-muted', stat.color)}>
                <stat.icon className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{stat.label}</p>
                <p className="text-lg font-bold">{stat.value}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Loading skeleton */}
      {loading && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i} className="border-border/50">
              <CardContent className="p-4 space-y-3">
                <div className="flex items-start justify-between">
                  <Skeleton className="w-10 h-10 rounded-xl" />
                  <Skeleton className="w-8 h-5" />
                </div>
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-1/2" />
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Employee grid */}
      {!loading && employees.length === 0 && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="text-center py-16">
          <div className="w-16 h-16 rounded-2xl bg-bh/10 flex items-center justify-center mx-auto mb-4">
            <Bot className="w-8 h-8 text-bh" />
          </div>
          <h3 className="font-semibold text-lg mb-1">No AI Employees yet</h3>
          <p className="text-sm text-muted-foreground max-w-md mx-auto">
            Create your first AI employee to automate customer support, sales, and more.
          </p>
        </motion.div>
      )}

      {!loading && employees.length > 0 && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {employees.map((emp, i) => {
            const status = (emp.status || 'draft') as EmployeeStatus;
            return (
              <motion.div
                key={emp.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04, duration: 0.25 }}
              >
                <Card className="border-border/50 hover:border-bh/30 transition-colors group h-full flex flex-col">
                  <CardContent className="p-4 flex-1 flex flex-col">
                    {/* Top row: avatar + status + dropdown */}
                    <div className="flex items-start justify-between mb-3">
                      <div className="w-11 h-11 rounded-xl bg-bh/10 flex items-center justify-center shrink-0">
                        <Bot className="w-5 h-5 text-bh" />
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge className={cn('text-[10px] px-2 py-0.5', getStatusColor(status))}>
                          {status}
                        </Badge>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button
                              className="p-1 rounded hover:bg-accent opacity-0 group-hover:opacity-100 transition-opacity"
                              aria-label="Employee options"
                            >
                              <MoreHorizontal className="w-4 h-4" />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => { setSelectedId(emp.id); setViewMode('detail'); }}>
                              <Settings className="w-4 h-4 mr-2" />Configure
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => { setSelectedId(emp.id); setViewMode('detail'); setTimeout(() => setActiveTab('test'), 50); }}>
                              <Play className="w-4 h-4 mr-2" />Test
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleDuplicate(emp)}>
                              <Copy className="w-4 h-4 mr-2" />Duplicate
                            </DropdownMenuItem>
                            <DropdownMenuItem className="text-destructive" onClick={() => handleDelete(emp.id)}>
                              <Trash2 className="w-4 h-4 mr-2" />Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>

                    {/* Name + description */}
                    <h3 className="font-semibold text-sm mb-1 truncate">{emp.name}</h3>
                    {emp.description && (
                      <p className="text-xs text-muted-foreground line-clamp-2 mb-2">{emp.description}</p>
                    )}

                    {/* Greeting preview */}
                    {emp.greeting && (
                      <p className="text-xs text-muted-foreground/70 italic line-clamp-1 mb-2">
                        &ldquo;{emp.greeting}&rdquo;
                      </p>
                    )}

                    {/* Stats */}
                    <div className="flex items-center gap-3 text-[10px] text-muted-foreground mt-auto pt-2">
                      <span className="flex items-center gap-1">
                        <MessageSquare className="w-3 h-3" />
                        {emp.totalConversations || 0}
                      </span>
                      <span className="flex items-center gap-1">
                        <MessageCircle className="w-3 h-3" />
                        {emp.totalMessages || 0}
                      </span>
                      {emp.avgRating > 0 && renderStars(emp.avgRating)}
                      <span className="flex items-center gap-1 ml-auto">
                        <Clock className="w-3 h-3" />
                        {formatRelativeTime(emp.updatedAt)}
                      </span>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 mt-3 pt-3 border-t">
                      <Button
                        size="sm"
                        className="bg-bh hover:bg-bh/90 text-bh-foreground h-7 text-xs flex-1"
                        onClick={() => { setSelectedId(emp.id); setViewMode('detail'); }}
                      >
                        <Settings className="w-3 h-3 mr-1" />Configure
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs"
                        onClick={() => { setSelectedId(emp.id); setViewMode('detail'); setTimeout(() => setActiveTab('test'), 50); }}
                      >
                        <Play className="w-3 h-3 mr-1" />Test
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );

  // =======================================================================
  // Create Employee Dialog
  // =======================================================================

  const renderCreateDialog = () => (
    <Dialog open={createOpen} onOpenChange={(v) => { setCreateOpen(v); if (!v) resetCreateDialog(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Create AI Employee</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 mt-2">
          <div className="space-y-2">
            <Label>Name *</Label>
            <Input
              placeholder="e.g. Customer Support Agent"
              value={createName}
              onChange={(e) => setCreateName(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label>Description</Label>
            <Input
              placeholder="What this employee does"
              value={createDesc}
              onChange={(e) => setCreateDesc(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label>Quick Template</Label>
            <div className="grid grid-cols-2 gap-2">
              {CHATBOT_TEMPLATES.map((tpl) => (
                <motion.button
                  key={tpl.id}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className={cn(
                    'p-3 rounded-xl border text-left transition-all',
                    createTemplate === tpl.id
                      ? 'border-bh bg-bh/5'
                      : 'border-border/50 hover:border-bh/30',
                  )}
                  onClick={() => setCreateTemplate(createTemplate === tpl.id ? null : tpl.id)}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <div className="w-6 h-6 rounded-md flex items-center justify-center" style={{ backgroundColor: tpl.avatarColor + '15' }}>
                      <Sparkles className="w-3 h-3" style={{ color: tpl.avatarColor }} />
                    </div>
                    <span className="text-xs font-semibold truncate">{tpl.name}</span>
                  </div>
                  <p className="text-[10px] text-muted-foreground line-clamp-1">{tpl.description}</p>
                </motion.button>
              ))}
            </div>
          </div>
          <Button
            onClick={handleCreate}
            disabled={creating || !createName.trim()}
            className="w-full bg-bh hover:bg-bh/90 text-bh-foreground"
          >
            {creating ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Creating...</> : 'Create Employee'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );

  // =======================================================================
  // Detail Mode - Tab Components
  // =======================================================================

  // --- Tab 1: Instructions ---
  const renderInstructionsTab = () => (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label>System Instructions</Label>
        <p className="text-xs text-muted-foreground">Define what the AI employee should do, how it should behave, and what knowledge it should use.</p>
        <Textarea
          value={instructions}
          onChange={(e) => {
            setInstructions(e.target.value);
            autoSave({ instructions: e.target.value });
          }}
          rows={12}
          placeholder="You are a helpful customer support assistant..."
          className="min-h-[200px] resize-y"
        />
        <p className="text-xs text-muted-foreground text-right">{instructions.length} characters</p>
      </div>
      <div className="space-y-2">
        <Label>Quick Templates</Label>
        <div className="flex flex-wrap gap-2">
          {Object.entries(INSTRUCTION_TEMPLATES).map(([name, content]) => (
            <Button
              key={name}
              variant="outline"
              size="sm"
              className="text-xs"
              onClick={() => {
                setInstructions(content);
                autoSave({ instructions: content });
              }}
            >
              <Sparkles className="w-3 h-3 mr-1" />{name}
            </Button>
          ))}
        </div>
      </div>
      <Button
        size="sm"
        className="bg-bh hover:bg-bh/90 text-bh-foreground"
        onClick={() => autoSave({ instructions })}
      >
        <Save className="w-3 h-3 mr-1" />Save Instructions
      </Button>
    </div>
  );

  // --- Tab 2: Personality ---
  const renderPersonalityTab = () => {
    const currentTraits = personality
      ? personality.split(',').map((t) => t.trim()).filter(Boolean)
      : [];
    return (
      <div className="space-y-5">
        <div className="space-y-2">
          <Label>Personality Traits</Label>
          <p className="text-xs text-muted-foreground">Select traits that define how the employee communicates.</p>
          <div className="flex flex-wrap gap-2">
            {PERSONALITY_TRAITS.map((trait) => {
              const isSelected = currentTraits.includes(trait);
              return (
                <motion.button
                  key={trait}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className={cn(
                    'px-3 py-1.5 rounded-full text-xs font-medium border transition-all',
                    isSelected
                      ? 'bg-bh text-bh-foreground border-bh'
                      : 'bg-background border-border/50 hover:border-bh/40 text-muted-foreground',
                  )}
                  onClick={() => {
                    const updated = isSelected
                      ? currentTraits.filter((t) => t !== trait)
                      : [...currentTraits, trait];
                    const val = updated.join(', ');
                    setPersonality(val);
                    autoSave({ personality: val });
                  }}
                >
                  {isSelected && <Check className="w-3 h-3 mr-1 inline" />}
                  {trait}
                </motion.button>
              );
            })}
          </div>
        </div>
        <div className="space-y-2">
          <Label>Custom Personality Description</Label>
          <Textarea
            value={personality}
            onChange={(e) => {
              setPersonality(e.target.value);
              autoSave({ personality: e.target.value });
            }}
            rows={4}
            placeholder="Describe the personality in your own words..."
          />
        </div>
        <div className="space-y-2">
          <Label>Tone: {conversationRules.tonePreset || 'Balanced'}</Label>
          <div className="flex items-center gap-3">
            <span className="text-xs text-muted-foreground">Casual</span>
            <Slider
              value={[
                conversationRules.tonePreset === 'Helpful' ? 25
                  : conversationRules.tonePreset === 'Friendly' ? 0
                  : conversationRules.tonePreset === 'Professional' ? 75
                  : conversationRules.tonePreset === 'Concise' ? 100
                  : 50,
              ]}
              onValueChange={([v]) => {
                const tone = v < 25 ? 'Friendly' : v < 50 ? 'Helpful' : v < 75 ? 'Professional' : 'Concise';
                setConversationRules((prev) => ({ ...prev, tonePreset: tone }));
                autoSave({ conversationRules: { ...conversationRules, tonePreset: tone } });
              }}
              max={100}
              step={25}
              className="flex-1"
            />
            <span className="text-xs text-muted-foreground">Formal</span>
          </div>
        </div>
        <Button
          size="sm"
          className="bg-bh hover:bg-bh/90 text-bh-foreground"
          onClick={() => autoSave({ personality })}
        >
          <Save className="w-3 h-3 mr-1" />Save Personality
        </Button>
      </div>
    );
  };

  // --- Tab 3: Greeting ---
  const renderGreetingTab = () => (
    <div className="space-y-5">
      <div className="space-y-2">
        <Label>Welcome Message</Label>
        <p className="text-xs text-muted-foreground">What the employee says when a conversation starts.</p>
        <Textarea
          value={greeting}
          onChange={(e) => {
            setGreeting(e.target.value);
            autoSave({ greeting: e.target.value });
          }}
          rows={4}
          placeholder="Hi there! 👋 How can I help you today?"
        />
      </div>

      {/* Preview */}
      <div className="space-y-2">
        <Label>Preview</Label>
        <Card className="max-w-sm bg-muted/30">
          <CardContent className="p-4">
            <div className="flex gap-2">
              <div className="w-7 h-7 rounded-full bg-bh/10 flex items-center justify-center shrink-0">
                <Bot className="w-3.5 h-3.5 text-bh" />
              </div>
              <div className="bg-background rounded-xl rounded-tl-sm px-3 py-2 text-xs max-w-[80%]">
                {greeting || <span className="text-muted-foreground italic">No greeting set...</span>}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-2">
        <Label>Suggested Greetings</Label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {SUGGESTED_GREETINGS.map((g) => (
            <motion.button
              key={g}
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
              className={cn(
                'p-3 rounded-xl border text-left text-xs transition-all',
                greeting === g ? 'border-bh bg-bh/5' : 'border-border/50 hover:border-bh/30',
              )}
              onClick={() => {
                setGreeting(g);
                autoSave({ greeting: g });
              }}
            >
              <p className="line-clamp-2">{g}</p>
            </motion.button>
          ))}
        </div>
      </div>
      <Button
        size="sm"
        className="bg-bh hover:bg-bh/90 text-bh-foreground"
        onClick={() => autoSave({ greeting })}
      >
        <Save className="w-3 h-3 mr-1" />Save Greeting
      </Button>
    </div>
  );

  // --- Tab 4: Business Context ---
  const renderBusinessContextTab = () => (
    <div className="space-y-4">
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Company Name</Label>
          <Input
            value={businessContext.companyName || ''}
            onChange={(e) => {
              const updated = { ...businessContext, companyName: e.target.value };
              setBusinessContext(updated);
              autoSave({ businessContext: updated });
            }}
            placeholder="Acme Corp"
          />
        </div>
        <div className="space-y-2">
          <Label>Industry</Label>
          <Select
            value={businessContext.industry || ''}
            onValueChange={(v) => {
              const updated = { ...businessContext, industry: v };
              setBusinessContext(updated);
              autoSave({ businessContext: updated });
            }}
          >
            <SelectTrigger><SelectValue placeholder="Select industry" /></SelectTrigger>
            <SelectContent>
              {INDUSTRIES.map((ind) => (
                <SelectItem key={ind} value={ind}>{ind}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="space-y-2">
        <Label>Company Description</Label>
        <Textarea
          value={businessContext.companyDescription || ''}
          onChange={(e) => {
            const updated = { ...businessContext, companyDescription: e.target.value };
            setBusinessContext(updated);
            autoSave({ businessContext: updated });
          }}
          rows={3}
          placeholder="Brief description of your company..."
        />
      </div>
      <div className="space-y-2">
        <Label>Products / Services</Label>
        <Textarea
          value={businessContext.products || ''}
          onChange={(e) => {
            const updated = { ...businessContext, products: e.target.value };
            setBusinessContext(updated);
            autoSave({ businessContext: updated });
          }}
          rows={3}
          placeholder="List your main products or services..."
        />
      </div>
      <div className="space-y-2">
        <Label>Target Audience</Label>
        <Textarea
          value={businessContext.targetAudience || ''}
          onChange={(e) => {
            const updated = { ...businessContext, targetAudience: e.target.value };
            setBusinessContext(updated);
            autoSave({ businessContext: updated });
          }}
          rows={3}
          placeholder="Describe your target customers..."
        />
      </div>
      <Button
        size="sm"
        className="bg-bh hover:bg-bh/90 text-bh-foreground"
        onClick={() => autoSave({ businessContext })}
      >
        <Save className="w-3 h-3 mr-1" />Save Business Context
      </Button>
    </div>
  );

  // --- Tab 5: Knowledge ---
  const renderKnowledgeTab = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <Label>Linked Knowledge Bases</Label>
          <p className="text-xs text-muted-foreground">
            {linkedKnowledge.length} knowledge base{linkedKnowledge.length !== 1 ? 's' : ''} linked
          </p>
        </div>
        <Button size="sm" className="bg-bh hover:bg-bh/90 text-bh-foreground" onClick={() => setLinkDialogOpen(true)}>
          <Link2 className="w-3 h-3 mr-1" />Link Knowledge
        </Button>
      </div>

      {linkedKnowledge.length === 0 ? (
        <div className="text-center py-8 border rounded-xl border-dashed">
          <BookOpen className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
          <p className="text-sm text-muted-foreground">No knowledge bases linked yet.</p>
          <p className="text-xs text-muted-foreground">Link knowledge bases to give the employee access to your documents.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {linkedKnowledge.map((kb) => (
            <Card key={kb.id} className="border-border/50">
              <CardContent className="p-3 flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-950/30 flex items-center justify-center shrink-0">
                  <FileText className="w-4 h-4 text-blue-500" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{kb.name}</p>
                  <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                    <span>{kb.fileType || 'text'}</span>
                    <span>·</span>
                    <span>{formatFileSize(kb.fileSize)}</span>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs text-destructive hover:text-destructive"
                  onClick={() => unlinkKnowledge(kb.id)}
                >
                  <Unlink className="w-3 h-3 mr-1" />Unlink
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Link dialog */}
      <Dialog open={linkDialogOpen} onOpenChange={setLinkDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Link Knowledge Base</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 mt-2">
            <Input
              placeholder="Search knowledge bases..."
              value={linkSearch}
              onChange={(e) => setLinkSearch(e.target.value)}
            />
            <div className="max-h-64 overflow-y-auto">
              <div className="space-y-2">
                {availableKnowledge.length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-4">No available knowledge bases.</p>
                )}
                {availableKnowledge.map((kb) => (
                  <motion.button
                    key={kb.id}
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.99 }}
                    className="w-full p-3 rounded-xl border border-border/50 hover:border-bh/30 transition-colors text-left flex items-center gap-3"
                    onClick={() => {
                      linkKnowledge(kb.id);
                      setLinkDialogOpen(false);
                      setLinkSearch('');
                    }}
                  >
                    <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/30 flex items-center justify-center shrink-0">
                      <FileText className="w-4 h-4 text-blue-500" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{kb.name}</p>
                      <p className="text-[10px] text-muted-foreground">{kb.fileType} · {formatFileSize(kb.fileSize)}</p>
                    </div>
                  </motion.button>
                ))}
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );

  // --- Tab 6: Widget Appearance ---
  const renderWidgetTab = () => {
    const theme = widgetSettings.theme || 'light';
    const primaryColor = widgetSettings.primaryColor || 'teal';
    const position = widgetSettings.position || 'bottom-right';
    const colorHex = WIDGET_COLORS[primaryColor] || WIDGET_COLORS.teal;
    const avatar = widgetSettings.avatar || '🤖';

    return (
      <div className="space-y-6">
        <div className="grid sm:grid-cols-2 gap-6">
          <div className="space-y-4">
            {/* Theme */}
            <div className="space-y-2">
              <Label>Widget Theme</Label>
              <div className="flex gap-2">
                {(['light', 'dark', 'auto'] as const).map((t) => (
                  <button
                    key={t}
                    className={cn(
                      'flex-1 p-2 rounded-lg border text-xs font-medium transition-all capitalize',
                      theme === t ? 'border-bh bg-bh/5 text-bh' : 'border-border/50 hover:border-bh/30 text-muted-foreground',
                    )}
                    onClick={() => {
                      const updated = { ...widgetSettings, theme: t };
                      setWidgetSettings(updated);
                      autoSave({ widgetSettings: updated });
                    }}
                  >
                    {t === 'light' && <Sun className="w-3.5 h-3.5 mx-auto mb-1" />}
                    {t === 'dark' && <Moon className="w-3.5 h-3.5 mx-auto mb-1" />}
                    {t === 'auto' && <Monitor className="w-3.5 h-3.5 mx-auto mb-1" />}
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {/* Color */}
            <div className="space-y-2">
              <Label>Primary Color</Label>
              <div className="flex gap-2">
                {Object.entries(WIDGET_COLORS).map(([name, hex]) => (
                  <button
                    key={name}
                    className={cn(
                      'w-8 h-8 rounded-full border-2 transition-all',
                      primaryColor === name ? 'border-foreground scale-110' : 'border-transparent hover:scale-105',
                    )}
                    style={{ backgroundColor: hex }}
                    onClick={() => {
                      const updated = { ...widgetSettings, primaryColor: name };
                      setWidgetSettings(updated);
                      autoSave({ widgetSettings: updated });
                    }}
                    title={name}
                  />
                ))}
              </div>
            </div>

            {/* Position */}
            <div className="space-y-2">
              <Label>Position</Label>
              <div className="flex gap-2">
                {(['bottom-right', 'bottom-left'] as const).map((pos) => (
                  <button
                    key={pos}
                    className={cn(
                      'flex-1 p-3 rounded-lg border text-xs font-medium transition-all capitalize',
                      position === pos ? 'border-bh bg-bh/5 text-bh' : 'border-border/50 hover:border-bh/30 text-muted-foreground',
                    )}
                    onClick={() => {
                      const updated = { ...widgetSettings, position: pos };
                      setWidgetSettings(updated);
                      autoSave({ widgetSettings: updated });
                    }}
                  >
                    {pos === 'bottom-right' ? (
                      <><MousePointer className="w-3.5 h-3.5 mx-auto mb-1" />Bottom Right</>
                    ) : (
                      <><MousePointer className="w-3.5 h-3.5 mx-auto mb-1 rotate-180" />Bottom Left</>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Widget fields */}
            <div className="space-y-2">
              <Label>Widget Title</Label>
              <Input
                value={widgetSettings.title || ''}
                onChange={(e) => {
                  const updated = { ...widgetSettings, title: e.target.value };
                  setWidgetSettings(updated);
                  autoSave({ widgetSettings: updated });
                }}
                placeholder="Chat with us"
              />
            </div>
            <div className="space-y-2">
              <Label>Widget Subtitle</Label>
              <Input
                value={widgetSettings.subtitle || ''}
                onChange={(e) => {
                  const updated = { ...widgetSettings, subtitle: e.target.value };
                  setWidgetSettings(updated);
                  autoSave({ widgetSettings: updated });
                }}
                placeholder="We typically reply in minutes"
              />
            </div>
            <div className="space-y-2">
              <Label>Chat Placeholder</Label>
              <Input
                value={widgetSettings.placeholder || ''}
                onChange={(e) => {
                  const updated = { ...widgetSettings, placeholder: e.target.value };
                  setWidgetSettings(updated);
                  autoSave({ widgetSettings: updated });
                }}
                placeholder="Type your message..."
              />
            </div>

            {/* Avatar */}
            <div className="space-y-2">
              <Label>Widget Avatar</Label>
              <div className="flex gap-2">
                {WIDGET_AVATARS.map((emoji) => (
                  <button
                    key={emoji}
                    className={cn(
                      'w-10 h-10 rounded-xl text-lg flex items-center justify-center border-2 transition-all',
                      avatar === emoji ? 'border-bh scale-110' : 'border-border/50 hover:scale-105',
                    )}
                    onClick={() => {
                      const updated = { ...widgetSettings, avatar: emoji };
                      setWidgetSettings(updated);
                      autoSave({ widgetSettings: updated });
                    }}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>

            {/* Widget URL */}
            <div className="space-y-2">
              <Label>Widget Direct URL</Label>
              <div className="flex items-center gap-2">
                <div className="flex-1 flex items-center gap-2 rounded-md border bg-muted/50 px-3 py-2 text-xs text-muted-foreground font-mono truncate">
                  <Globe className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{typeof window !== 'undefined' ? `${window.location.origin}/api/widget/${selectedId}` : '/api/widget/...'}</span>
                </div>
                <Button
                  variant="outline" size="sm"
                  disabled={!selectedId}
                  onClick={() => {
                    const url = `${window.location.origin}/api/widget/${selectedId}`;
                    navigator.clipboard.writeText(url);
                    toast.success('Widget URL copied!');
                  }}
                >
                  <Copy className="w-3 h-3 mr-1" />Copy
                </Button>
              </div>
              <p className="text-[10px] text-muted-foreground">Use this URL to open the standalone chat widget, or embed via the code snippets below.</p>
            </div>

            <Button
              size="sm"
              className="bg-bh hover:bg-bh/90 text-bh-foreground"
              onClick={() => autoSave({ widgetSettings })}
            >
              <Save className="w-3 h-3 mr-1" />Save Widget Settings
            </Button>
          </div>

          {/* Live preview */}
          <div className="space-y-2">
            <Label>Live Preview</Label>
            <Card className="h-full min-h-[360px] relative overflow-hidden bg-muted/20">
              <CardContent className="p-0 h-full">
                <div className={cn('w-full h-full flex flex-col relative', theme === 'dark' && 'bg-gray-900')}>
                  {/* Mock page header */}
                  <div className={cn('h-8 flex items-center px-3', theme === 'dark' ? 'bg-gray-800' : 'bg-gray-100')}>
                    <div className="flex gap-1">
                      <div className="w-2 h-2 rounded-full bg-red-400" />
                      <div className="w-2 h-2 rounded-full bg-amber-400" />
                      <div className="w-2 h-2 rounded-full bg-emerald-400" />
                    </div>
                  </div>
                  {/* Mock content */}
                  <div className="flex-1 p-3 space-y-2">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className={cn('h-2 rounded', theme === 'dark' ? 'bg-gray-700' : 'bg-gray-200')} style={{ width: `${60 + i * 10}%` }} />
                    ))}
                    {[4, 5].map((i) => (
                      <div key={i} className={cn('h-2 rounded', theme === 'dark' ? 'bg-gray-700' : 'bg-gray-200')} style={{ width: `${40 + i * 5}%` }} />
                    ))}
                  </div>

                  {/* Chat bubble */}
                  <div className={cn(
                    'absolute bottom-4 flex items-end gap-2',
                    position === 'bottom-right' ? 'right-4' : 'left-4',
                  )}>
                    {/* Mini chat preview */}
                    <AnimatePresence>
                      <motion.div
                        initial={{ opacity: 0, scale: 0.9, y: 8 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        className={cn(
                          'w-48 rounded-xl shadow-lg overflow-hidden',
                          theme === 'dark' ? 'bg-gray-800 border border-gray-700' : 'bg-white border border-gray-100',
                        )}
                      >
                        <div className="p-2 flex items-center gap-2" style={{ backgroundColor: colorHex }}>
                          <span className="text-sm">{avatar}</span>
                          <span className="text-xs font-semibold text-white truncate">
                            {widgetSettings.title || 'Chat Assistant'}
                          </span>
                        </div>
                        <div className={cn('p-2', theme === 'dark' ? 'bg-gray-800' : 'bg-white')}>
                          <p className={cn('text-[10px] mb-1', theme === 'dark' ? 'text-gray-400' : 'text-muted-foreground')}>
                            {widgetSettings.subtitle || 'We typically reply in minutes'}
                          </p>
                          <div className={cn(
                            'rounded-lg px-2 py-1 text-[10px]',
                            theme === 'dark' ? 'bg-gray-700 text-gray-300' : 'bg-gray-50 text-muted-foreground',
                          )}>
                            {widgetSettings.placeholder || 'Type your message...'}
                          </div>
                        </div>
                      </motion.div>
                    </AnimatePresence>
                    {/* FAB button */}
                    <div
                      className="w-10 h-10 rounded-full flex items-center justify-center text-white shadow-lg cursor-pointer"
                      style={{ backgroundColor: colorHex }}
                    >
                      {avatar}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* ================================================================= */}
        {/* Embed Code Section — outside grid so it's full-width */}
        {/* ================================================================= */}
        <div className="space-y-4">
          <Separator />
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-bh/10 flex items-center justify-center">
              <Code className="w-4 h-4 text-bh" />
            </div>
            <div>
              <h3 className="text-sm font-semibold">Embed Code</h3>
              <p className="text-xs text-muted-foreground">Copy the snippet below and paste it into your website to embed this AI Employee.</p>
            </div>
          </div>

          <Tabs defaultValue="floating" className="w-full">
            <TabsList className="w-full grid grid-cols-3 lg:grid-cols-6">
              <TabsTrigger value="floating" className="text-xs">Floating</TabsTrigger>
              <TabsTrigger value="inline" className="text-xs">Inline</TabsTrigger>
              <TabsTrigger value="iframe" className="text-xs">iframe</TabsTrigger>
              <TabsTrigger value="html" className="text-xs">HTML</TabsTrigger>
              <TabsTrigger value="react" className="text-xs">React</TabsTrigger>
              <TabsTrigger value="nextjs" className="text-xs">Next.js</TabsTrigger>
            </TabsList>

              <TabsContent value="floating" className="mt-3">
                <div className="space-y-2">
                  <p className="text-xs text-muted-foreground">Add a floating chat bubble to any website. Paste this before the closing &lt;/body&gt; tag.</p>
                  <div className="relative">
                    <pre className="bg-muted rounded-lg p-3 text-xs overflow-x-auto max-h-48 overflow-y-auto font-mono leading-relaxed">
{selectedId ? generateFloatingSnippet(selectedId, widgetSettings) : '<!-- Save the employee first, then the embed code will appear here -->'}
                    </pre>
                    <Button
                      variant="ghost" size="icon" className="absolute top-2 right-2 h-6 w-6"
                      onClick={() => { if (selectedId) navigator.clipboard.writeText(generateFloatingSnippet(selectedId, widgetSettings)); toast.success('Copied!'); }}
                    >
                      <Copy className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="inline" className="mt-3">
                <div className="space-y-2">
                  <p className="text-xs text-muted-foreground">Embed the chat directly inside a specific area of your page.</p>
                  <div className="relative">
                    <pre className="bg-muted rounded-lg p-3 text-xs overflow-x-auto max-h-48 overflow-y-auto font-mono leading-relaxed">
{selectedId ? generateInlineSnippet(selectedId, widgetSettings) : '<!-- Save the employee first -->'}
                    </pre>
                    <Button
                      variant="ghost" size="icon" className="absolute top-2 right-2 h-6 w-6"
                      onClick={() => { if (selectedId) navigator.clipboard.writeText(generateInlineSnippet(selectedId, widgetSettings)); toast.success('Copied!'); }}
                    >
                      <Copy className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="iframe" className="mt-3">
                <div className="space-y-2">
                  <p className="text-xs text-muted-foreground">Embed via iframe for maximum compatibility and isolation.</p>
                  <div className="relative">
                    <pre className="bg-muted rounded-lg p-3 text-xs overflow-x-auto max-h-48 overflow-y-auto font-mono leading-relaxed">
{selectedId ? generateIframeSnippet(selectedId, widgetSettings) : '<!-- Save the employee first -->'}
                    </pre>
                    <Button
                      variant="ghost" size="icon" className="absolute top-2 right-2 h-6 w-6"
                      onClick={() => { if (selectedId) navigator.clipboard.writeText(generateIframeSnippet(selectedId, widgetSettings)); toast.success('Copied!'); }}
                    >
                      <Copy className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="html" className="mt-3">
                <div className="space-y-2">
                  <p className="text-xs text-muted-foreground">Plain HTML snippet for simple integration.</p>
                  <div className="relative">
                    <pre className="bg-muted rounded-lg p-3 text-xs overflow-x-auto max-h-48 overflow-y-auto font-mono leading-relaxed">
{selectedId ? generateHtmlSnippet(selectedId, widgetSettings) : '<!-- Save the employee first -->'}
                    </pre>
                    <Button
                      variant="ghost" size="icon" className="absolute top-2 right-2 h-6 w-6"
                      onClick={() => { if (selectedId) navigator.clipboard.writeText(generateHtmlSnippet(selectedId, widgetSettings)); toast.success('Copied!'); }}
                    >
                      <Copy className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="react" className="mt-3">
                <div className="space-y-2">
                  <p className="text-xs text-muted-foreground">React component for custom integration.</p>
                  <div className="relative">
                    <pre className="bg-muted rounded-lg p-3 text-xs overflow-x-auto max-h-48 overflow-y-auto font-mono leading-relaxed">
{selectedId ? generateReactSnippet(selectedId, widgetSettings) : '// Save the employee first'}
                    </pre>
                    <Button
                      variant="ghost" size="icon" className="absolute top-2 right-2 h-6 w-6"
                      onClick={() => { if (selectedId) navigator.clipboard.writeText(generateReactSnippet(selectedId, widgetSettings)); toast.success('Copied!'); }}
                    >
                      <Copy className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="nextjs" className="mt-3">
                <div className="space-y-2">
                  <p className="text-xs text-muted-foreground">Next.js component with &apos;use client&apos; directive.</p>
                  <div className="relative">
                    <pre className="bg-muted rounded-lg p-3 text-xs overflow-x-auto max-h-48 overflow-y-auto font-mono leading-relaxed">
{selectedId ? generateNextjsSnippet(selectedId, widgetSettings) : '// Save the employee first'}
                    </pre>
                    <Button
                      variant="ghost" size="icon" className="absolute top-2 right-2 h-6 w-6"
                      onClick={() => { if (selectedId) navigator.clipboard.writeText(generateNextjsSnippet(selectedId, widgetSettings)); toast.success('Copied!'); }}
                    >
                      <Copy className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
              </TabsContent>
            </Tabs>

            {/* Platform placeholders */}
            <div className="grid grid-cols-2 gap-3 pt-2">
              <Card className="border-dashed hover:border-bh/40 transition-colors cursor-pointer group" onClick={() => toast.info('WordPress plugin coming soon!')}>
                <CardContent className="p-4 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center">
                    <Globe className="w-5 h-5 text-blue-600" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">WordPress</p>
                    <p className="text-[10px] text-muted-foreground">Plugin coming soon</p>
                  </div>
                  <Badge variant="outline" className="ml-auto text-[9px] text-muted-foreground">Soon</Badge>
                </CardContent>
              </Card>
              <Card className="border-dashed hover:border-bh/40 transition-colors cursor-pointer group" onClick={() => toast.info('Shopify app coming soon!')}>
                <CardContent className="p-4 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-green-50 flex items-center justify-center">
                    <Zap className="w-5 h-5 text-green-600" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">Shopify</p>
                    <p className="text-[10px] text-muted-foreground">App coming soon</p>
                  </div>
                  <Badge variant="outline" className="ml-auto text-[9px] text-muted-foreground">Soon</Badge>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      );
  };

  // --- Tab 7: Conversation Rules ---
  const renderConversationRulesTab = () => (
    <div className="space-y-5">
      <div className="space-y-2">
        <Label>Max Messages Per Conversation</Label>
        <p className="text-xs text-muted-foreground">Set to 0 for unlimited.</p>
        <Input
          type="number"
          min={0}
          value={conversationRules.maxMessagesPerConversation ?? 0}
          onChange={(e) => {
            const val = parseInt(e.target.value, 10) || 0;
            const updated = { ...conversationRules, maxMessagesPerConversation: val };
            setConversationRules(updated);
            autoSave({ conversationRules: updated });
          }}
          className="w-32"
        />
      </div>

      {/* Allowed topics */}
      <div className="space-y-2">
        <Label>Allowed Topics</Label>
        <div className="flex gap-2">
          <Input
            value={topicInput}
            onChange={(e) => setTopicInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') { e.preventDefault(); addTopic(); }
            }}
            placeholder="Type a topic and press Enter"
            className="flex-1"
          />
          <Button size="sm" variant="outline" onClick={addTopic}>
            <Plus className="w-3 h-3" />
          </Button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(conversationRules.allowedTopics || []).map((topic, i) => (
            <Badge key={i} variant="secondary" className="text-xs gap-1">
              {topic}
              <button onClick={() => removeTopic(i)} className="hover:text-destructive">
                <X className="w-3 h-3" />
              </button>
            </Badge>
          ))}
        </div>
      </div>

      {/* Blocked words */}
      <div className="space-y-2">
        <Label>Blocked Words</Label>
        <div className="flex gap-2">
          <Input
            value={blockedInput}
            onChange={(e) => setBlockedInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') { e.preventDefault(); addBlockedWord(); }
            }}
            placeholder="Type a word and press Enter"
            className="flex-1"
          />
          <Button size="sm" variant="outline" onClick={addBlockedWord}>
            <Plus className="w-3 h-3" />
          </Button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(conversationRules.blockedWords || []).map((word, i) => (
            <Badge key={i} variant="destructive" className="text-xs gap-1">
              {word}
              <button onClick={() => removeBlockedWord(i)} className="hover:text-red-300">
                <X className="w-3 h-3" />
              </button>
            </Badge>
          ))}
        </div>
      </div>

      {/* Language */}
      <div className="space-y-2">
        <Label>Language</Label>
        <Select
          value={conversationRules.language || 'auto'}
          onValueChange={(v) => {
            const updated = { ...conversationRules, language: v };
            setConversationRules(updated);
            autoSave({ conversationRules: updated });
          }}
        >
          <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
          <SelectContent>
            {['English', 'Spanish', 'French', 'German', 'Portuguese', 'Chinese', 'Japanese', 'Auto-detect'].map((l) => (
              <SelectItem key={l} value={l.toLowerCase()}>{l}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Tone preset */}
      <div className="space-y-2">
        <Label>Tone Preset</Label>
        <Select
          value={conversationRules.tonePreset || 'helpful'}
          onValueChange={(v) => {
            const updated = { ...conversationRules, tonePreset: v };
            setConversationRules(updated);
            autoSave({ conversationRules: updated });
          }}
        >
          <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
          <SelectContent>
            {['Helpful', 'Professional', 'Friendly', 'Concise'].map((t) => (
              <SelectItem key={t.toLowerCase()} value={t.toLowerCase()}>{t}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Button
        size="sm"
        className="bg-bh hover:bg-bh/90 text-bh-foreground"
        onClick={() => autoSave({ conversationRules })}
      >
        <Save className="w-3 h-3 mr-1" />Save Rules
      </Button>
    </div>
  );

  // --- Tab 8: Human Handoff ---
  const renderHumanHandoffTab = () => {
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const scheduleDays = humanHandoff.scheduleDays || [];
    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <Label>Enable Human Handoff</Label>
            <p className="text-xs text-muted-foreground">Allow the AI to transfer conversations to a human agent.</p>
          </div>
          <Switch
            checked={humanHandoff.enabled ?? false}
            onCheckedChange={(checked) => {
              const updated = { ...humanHandoff, enabled: checked };
              setHumanHandoff(updated);
              autoSave({ humanHandoff: updated });
            }}
          />
        </div>

        {(humanHandoff.enabled || !('enabled' in humanHandoff)) && (
          <>
            <Separator />
            <div className="space-y-2">
              <Label>Handoff Trigger</Label>
              <Select
                value={humanHandoff.trigger || 'when-user-requests'}
                onValueChange={(v) => {
                  const updated = { ...humanHandoff, trigger: v };
                  setHumanHandoff(updated);
                  autoSave({ humanHandoff: updated });
                }}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[
                    { value: 'always', label: 'Always available' },
                    { value: 'after-3', label: 'After 3 messages' },
                    { value: 'after-5', label: 'After 5 messages' },
                    { value: 'when-user-requests', label: 'When user requests' },
                    { value: 'low-confidence', label: 'When confidence is low' },
                  ].map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Contact Email</Label>
                <Input
                  type="email"
                  value={humanHandoff.contactEmail || ''}
                  onChange={(e) => {
                    const updated = { ...humanHandoff, contactEmail: e.target.value };
                    setHumanHandoff(updated);
                    autoSave({ humanHandoff: updated });
                  }}
                  placeholder="support@company.com"
                />
              </div>
              <div className="space-y-2">
                <Label>Contact Phone (optional)</Label>
                <Input
                  value={humanHandoff.contactPhone || ''}
                  onChange={(e) => {
                    const updated = { ...humanHandoff, contactPhone: e.target.value };
                    setHumanHandoff(updated);
                    autoSave({ humanHandoff: updated });
                  }}
                  placeholder="+1 (555) 000-0000"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Offline Message</Label>
              <Textarea
                value={humanHandoff.offlineMessage || ''}
                onChange={(e) => {
                  const updated = { ...humanHandoff, offlineMessage: e.target.value };
                  setHumanHandoff(updated);
                  autoSave({ humanHandoff: updated });
                }}
                rows={3}
                placeholder="Our team is currently offline. Please leave a message and we'll get back to you soon."
              />
            </div>

            <Separator />

            {/* Schedule */}
            <div className="flex items-center justify-between">
              <div>
                <Label>Availability Schedule</Label>
                <p className="text-xs text-muted-foreground">Set working hours for human agents.</p>
              </div>
              <Switch
                checked={humanHandoff.scheduleEnabled ?? false}
                onCheckedChange={(checked) => {
                  const updated = { ...humanHandoff, scheduleEnabled: checked };
                  setHumanHandoff(updated);
                  autoSave({ humanHandoff: updated });
                }}
              />
            </div>

            {humanHandoff.scheduleEnabled && (
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Start Time</Label>
                  <Input
                    type="time"
                    value={humanHandoff.scheduleStart || '09:00'}
                    onChange={(e) => {
                      const updated = { ...humanHandoff, scheduleStart: e.target.value };
                      setHumanHandoff(updated);
                      autoSave({ humanHandoff: updated });
                    }}
                  />
                </div>
                <div className="space-y-2">
                  <Label>End Time</Label>
                  <Input
                    type="time"
                    value={humanHandoff.scheduleEnd || '17:00'}
                    onChange={(e) => {
                      const updated = { ...humanHandoff, scheduleEnd: e.target.value };
                      setHumanHandoff(updated);
                      autoSave({ humanHandoff: updated });
                    }}
                  />
                </div>
              </div>
            )}

            {humanHandoff.scheduleEnabled && (
              <div className="space-y-2">
                <Label>Active Days</Label>
                <div className="flex gap-2">
                  {days.map((day, i) => (
                    <label key={day} className="flex items-center gap-1.5 cursor-pointer">
                      <Checkbox
                        checked={scheduleDays.includes(i + 1)}
                        onCheckedChange={(checked) => {
                          const updated = checked
                            ? [...scheduleDays, i + 1]
                            : scheduleDays.filter((d) => d !== i + 1);
                          const hh = { ...humanHandoff, scheduleDays: updated };
                          setHumanHandoff(hh);
                          autoSave({ humanHandoff: hh });
                        }}
                      />
                      <span className="text-xs">{day}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        <Button
          size="sm"
          className="bg-bh hover:bg-bh/90 text-bh-foreground"
          onClick={() => autoSave({ humanHandoff })}
        >
          <Save className="w-3 h-3 mr-1" />Save Handoff Settings
        </Button>
      </div>
    );
  };

  // --- Tab: Widget Conversations ---
  const loadWidgetConversations = useCallback(async (page: number, search: string) => {
    if (!selectedEmployee) return;
    setWidgetConvsLoading(true);
    try {
      const headers = await authHeaders();
      const params = new URLSearchParams({ page: String(page), limit: '20' });
      if (search) params.set('search', search);
      const res = await fetch(`/api/chatbots/${selectedEmployee.id}/widget-conversations?${params}`, { headers });
      if (res.ok) {
        const data = await res.json();
        setWidgetConvs(data.conversations || []);
        setWidgetConvsTotal(data.pagination?.total || 0);
        setWidgetConvsPage(page);
      }
    } catch { /* ignore */ }
    setWidgetConvsLoading(false);
  }, [selectedEmployee]);

  const loadConvMessages = useCallback(async (convId: string) => {
    if (!selectedEmployee) return;
    setConvMessagesLoading(true);
    setSelectedConvId(convId);
    try {
      const headers = await authHeaders();
      const res = await fetch(`/api/chatbots/${selectedEmployee.id}/widget-conversations/${convId}/messages`, { headers });
      if (res.ok) {
        const data = await res.json();
        setConvMessages(data.messages || []);
      }
    } catch { /* ignore */ }
    setConvMessagesLoading(false);
  }, [selectedEmployee]);

  const renderConversationsTab = () => {
    const totalPages = Math.ceil(widgetConvsTotal / 20);

    return (
      <div className="flex flex-col lg:flex-row gap-4 h-[600px]">
        {/* Left: Conversation list */}
        <div className="w-full lg:w-[380px] flex flex-col border rounded-lg overflow-hidden shrink-0">
          {/* Search */}
          <div className="p-3 border-b">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
              <Input
                placeholder="Search visitors..."
                value={convSearch}
                onChange={(e) => { setConvSearch(e.target.value); }}
                onKeyDown={(e) => { if (e.key === 'Enter') loadWidgetConversations(1, convSearch); }}
                className="pl-8 h-8 text-xs"
              />
            </div>
          </div>

          {/* List */}
          <div className="flex-1 overflow-y-auto">
            {widgetConvsLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
              </div>
            ) : widgetConvs.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
                <MessageSquare className="w-8 h-8 text-muted-foreground/40 mb-2" />
                <p className="text-sm text-muted-foreground font-medium">No conversations yet</p>
                <p className="text-xs text-muted-foreground mt-1">
                  When visitors chat via your widget, their conversations will appear here.
                </p>
              </div>
            ) : (
              widgetConvs.map((conv) => (
                <button
                  key={conv.id}
                  onClick={() => loadConvMessages(conv.id)}
                  className={cn(
                    'w-full text-left px-3 py-3 border-b hover:bg-muted/50 transition-colors flex gap-3',
                    selectedConvId === conv.id && 'bg-bh/5 border-l-2 border-l-bh'
                  )}
                >
                  <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center shrink-0">
                    <UserCircle className="w-4 h-4 text-muted-foreground" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-semibold truncate">
                        {conv.visitorName || `Visitor ${conv.visitorId.slice(-6)}`}
                      </p>
                      <Badge
                        className={cn(
                          'text-[9px] px-1.5 py-0 h-4',
                          conv.status === 'active'
                            ? 'bg-emerald-500/10 text-emerald-600 border-0'
                            : 'bg-muted text-muted-foreground border-0'
                        )}
                      >
                        {conv.status}
                      </Badge>
                    </div>
                    {conv.lastMessage && (
                      <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                        {conv.lastMessage.role === 'user' ? '👤 ' : '🤖 '}
                        {conv.lastMessage.content}
                      </p>
                    )}
                    <div className="flex items-center gap-2 mt-1">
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
                disabled={widgetConvsPage <= 1}
                onClick={() => loadWidgetConversations(widgetConvsPage - 1, convSearch)}
              >
                <ChevronDown className="w-3 h-3 rotate-90" />
              </Button>
              <span className="text-[10px] text-muted-foreground">
                {widgetConvsPage} / {totalPages}
              </span>
              <Button
                variant="ghost" size="sm" className="h-7 text-xs"
                disabled={widgetConvsPage >= totalPages}
                onClick={() => loadWidgetConversations(widgetConvsPage + 1, convSearch)}
              >
                <ChevronDown className="w-3 h-3 -rotate-90" />
              </Button>
            </div>
          )}
        </div>

        {/* Right: Message detail */}
        <div className="flex-1 border rounded-lg overflow-hidden flex flex-col">
          {!selectedConvId ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center px-4">
              <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center mb-3">
                <MessageCircle className="w-6 h-6 text-muted-foreground/40" />
              </div>
              <p className="text-sm font-medium text-muted-foreground">Select a conversation</p>
              <p className="text-xs text-muted-foreground mt-1">
                Click on a conversation from the list to view the full message history.
              </p>
            </div>
          ) : convMessagesLoading ? (
            <div className="flex-1 flex items-center justify-center">
              <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <>
              {/* Conversation header */}
              <div className="px-4 py-3 border-b flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center">
                  <UserCircle className="w-4 h-4 text-muted-foreground" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold truncate">
                    {widgetConvs.find(c => c.id === selectedConvId)?.visitorName ||
                      `Visitor ${(widgetConvs.find(c => c.id === selectedConvId)?.visitorId || '').slice(-6)}`}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {convMessages.length} messages
                    {widgetConvs.find(c => c.id === selectedConvId)?.visitorEmail &&
                      ` · ${widgetConvs.find(c => c.id === selectedConvId)!.visitorEmail}`}
                  </p>
                </div>
                <Button
                  variant="ghost" size="sm" className="h-7 text-xs"
                  onClick={() => setSelectedConvId(null)}
                >
                  <X className="w-3.5 h-3.5" />
                </Button>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {convMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={cn(
                      'max-w-[80%] px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap break-words',
                      msg.role === 'user'
                        ? 'ml-auto bg-bh text-white rounded-br-md'
                        : 'mr-auto bg-muted rounded-bl-md'
                    )}
                  >
                    {msg.content}
                  </div>
                ))}
                <div ref={convMsgEndRef} />
              </div>

              {/* Footer with timestamp */}
              {convMessages.length > 0 && (
                <div className="px-4 py-2 border-t text-center">
                  <span className="text-[10px] text-muted-foreground">
                    Started {formatRelativeTime(convMessages[0]?.createdAt || '')}
                  </span>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    );
  };

  // --- Tab 9: Analytics ---
  const renderAnalyticsTab = () => {
    const totalConvos = selectedEmployee?.totalConversations || 0;
    const totalMsgs = selectedEmployee?.totalMessages || 0;
    const avgRating = selectedEmployee?.avgRating || 0;
    const maxCount = Math.max(...MOCK_WEEKLY_DATA.map((d) => d.count));
    return (
      <div className="space-y-6">
        {/* Stat cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Total Conversations', value: totalConvos, icon: MessageSquare, color: 'text-bh' },
            { label: 'Total Messages', value: totalMsgs, icon: MessageCircle, color: 'text-blue-500' },
            { label: 'Avg Rating', value: avgRating.toFixed(1), icon: Star, color: 'text-amber-500', extra: avgRating > 0 ? renderStars(avgRating) : null },
            { label: 'Resolution Rate', value: totalConvos > 0 ? '92%' : '—', icon: Target, color: 'text-emerald-500' },
          ].map((stat) => (
            <Card key={stat.label} className="border-border/50">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-1">
                  <stat.icon className={cn('w-4 h-4', stat.color)} />
                  <span className="text-xs text-muted-foreground">{stat.label}</span>
                </div>
                <p className="text-xl font-bold">{stat.value}</p>
                {stat.extra}
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Bar chart */}
        <div className="space-y-2">
          <Label>Conversations (Last 7 Days)</Label>
          <Card className="border-border/50">
            <CardContent className="p-4">
              <div className="flex items-end gap-2 h-40">
                {MOCK_WEEKLY_DATA.map((d) => (
                  <div key={d.day} className="flex-1 flex flex-col items-center gap-1">
                    <span className="text-[10px] text-muted-foreground font-medium">{d.count}</span>
                    <div
                      className="w-full rounded-t-md bg-bh/80 hover:bg-bh transition-colors min-h-[4px]"
                      style={{ height: `${maxCount > 0 ? (d.count / maxCount) * 100 : 0}%` }}
                    />
                    <span className="text-[10px] text-muted-foreground">{d.day}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          {/* Recent conversations */}
          <div className="space-y-2">
            <Label>Recent Conversations</Label>
            <Card className="border-border/50">
              <CardContent className="p-0 divide-y">
                {MOCK_CONVERSATIONS.map((conv) => (
                  <div key={conv.id} className="px-3 py-2.5 flex items-center gap-3">
                    <div className="w-7 h-7 rounded-full bg-muted flex items-center justify-center shrink-0">
                      <UserCircle className="w-4 h-4 text-muted-foreground" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium truncate">{conv.user}</p>
                      <p className="text-[10px] text-muted-foreground">{conv.topic}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {renderStars(conv.rating)}
                      <span className="text-[10px] text-muted-foreground">{conv.time}</span>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          {/* Top topics */}
          <div className="space-y-2">
            <Label>Top Topics</Label>
            <Card className="border-border/50">
              <CardContent className="p-0 divide-y">
                {MOCK_TOPICS.map((topic, i) => (
                  <div key={topic.name} className="px-3 py-2.5 flex items-center gap-3">
                    <span className="text-xs font-bold text-muted-foreground w-4">{i + 1}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium">{topic.name}</p>
                      <div className="h-1 bg-muted rounded-full mt-1 overflow-hidden">
                        <div
                          className="h-full bg-bh/60 rounded-full"
                          style={{ width: `${(topic.count / MOCK_TOPICS[0].count) * 100}%` }}
                        />
                      </div>
                    </div>
                    <span className="text-xs font-medium text-muted-foreground">{topic.count}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <AlertCircle className="w-3 h-3" />
          <span>Analytics data will be populated as conversations occur.</span>
        </div>
      </div>
    );
  };

  // --- Tab 10: Test Playground ---
  const renderTestTab = () => (
    <div className="flex flex-col h-full gap-4">
      {/* Info banner */}
      <div className="flex items-center gap-2 text-xs text-muted-foreground bg-amber-50 dark:bg-amber-950/20 text-amber-700 dark:text-amber-400 px-3 py-2 rounded-lg">
        <Zap className="w-3.5 h-3.5 shrink-0" />
        <span>This is a live test. Messages use your credits.</span>
      </div>

      {/* Chat messages */}
      <div ref={testScrollRef} className="flex-1 min-h-0 overflow-y-auto rounded-xl border bg-muted/20 p-3 space-y-3">
        {testMessages.length === 0 && (
          <div className="text-center py-12">
            <Bot className="w-10 h-10 text-muted-foreground/20 mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">Start testing your employee</p>
            <p className="text-xs text-muted-foreground">Send a message to see how it responds.</p>
          </div>
        )}
        {testMessages.map((m, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            className={cn('flex gap-2', m.role === 'user' ? 'flex-row-reverse' : '')}
          >
            <div className={cn(
              'w-6 h-6 rounded-full flex items-center justify-center shrink-0',
              m.role === 'user' ? 'bg-secondary' : 'bg-bh/10',
            )}>
              {m.role === 'user'
                ? <span className="text-[10px] font-medium">U</span>
                : <Bot className="w-3 h-3 text-bh" />}
            </div>
            <div className={cn(
              'rounded-xl px-3 py-2 text-xs max-w-[80%] whitespace-pre-wrap',
              m.role === 'user' ? 'bg-secondary' : 'bg-background border',
            )}>
              {m.content || <span className="text-muted-foreground italic">Thinking...</span>}
            </div>
          </motion.div>
        ))}
        {testSending && testMessages[testMessages.length - 1]?.role !== 'assistant' && (
          <div className="flex gap-2">
            <div className="w-6 h-6 rounded-full bg-bh/10 flex items-center justify-center shrink-0">
              <Bot className="w-3 h-3 text-bh" />
            </div>
            <div className="rounded-xl px-3 py-2 text-xs bg-background border">
              <Loader2 className="w-3 h-3 animate-spin" />
            </div>
          </div>
        )}
      </div>

      {/* Input area */}
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="sm"
          className="h-8 text-xs text-muted-foreground"
          onClick={() => setTestMessages([])}
          disabled={testMessages.length === 0}
        >
          <RotateCcw className="w-3 h-3 mr-1" />Clear
        </Button>
        <div className="flex-1 flex gap-2">
          <Input
            value={testInput}
            onChange={(e) => setTestInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleTestSend(); }
            }}
            placeholder="Test message..."
            disabled={testSending}
          />
          <Button
            size="icon"
            className="h-9 w-9 bg-bh hover:bg-bh/90 text-bh-foreground shrink-0"
            onClick={handleTestSend}
            disabled={testSending || !testInput.trim()}
          >
            {testSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </Button>
        </div>
      </div>
    </div>
  );

  // =======================================================================
  // Detail Mode
  // =======================================================================

  const renderDetailMode = () => {
    if (!selectedEmployee) return null;
    const status = (selectedEmployee.status || 'draft') as EmployeeStatus;

    const tabItems = [
      { value: 'instructions', label: 'Instructions', icon: FileText },
      { value: 'personality', label: 'Personality', icon: Palette },
      { value: 'greeting', label: 'Greeting', icon: MessageCircle },
      { value: 'business', label: 'Business Context', icon: Building2 },
      { value: 'knowledge', label: 'Knowledge', icon: BookOpen },
      { value: 'widget', label: 'Widget', icon: Layout },
      { value: 'conversations', label: 'Conversations', icon: MessageSquare },
      { value: 'rules', label: 'Rules', icon: Shield },
      { value: 'handoff', label: 'Handoff', icon: UserCircle },
      { value: 'analytics', label: 'Analytics', icon: BarChart3 },
      { value: 'test', label: 'Test', icon: Play },
    ];

    return (
      <div className="space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => setViewMode('list')}>
              <ArrowLeft className="w-4 h-4 mr-1" />Back
            </Button>
            <Separator orientation="vertical" className="h-6" />
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-bh/10 flex items-center justify-center">
                <Bot className="w-4 h-4 text-bh" />
              </div>
              <h2 className="text-lg font-bold">{selectedEmployee.name}</h2>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="cursor-pointer">
                    <Badge className={cn('text-[10px] px-2 py-0.5', getStatusColor(status))}>
                      {status} <ChevronDown className="w-3 h-3 ml-0.5" />
                    </Badge>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  {(['active', 'draft', 'paused'] as const).map((s) => (
                    <DropdownMenuItem key={s} onClick={() => handleStatusChange(s)}>
                      {s === status && <Check className="w-3 h-3 mr-2" />}
                      {s.charAt(0).toUpperCase() + s.slice(1)}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <SaveIndicator />
          </div>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="w-full justify-start gap-1 h-auto p-0.5 flex-wrap">
              {tabItems.map((tab) => (
                <TabsTrigger
                  key={tab.value}
                  value={tab.value}
                  className="text-xs gap-1.5 px-3 py-1.5 data-[state=active]:bg-bh data-[state=active]:text-bh-foreground"
                >
                  <tab.icon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{tab.label}</span>
                </TabsTrigger>
              ))}
            </TabsList>

          <div className="mt-4">
              {activeTab === 'instructions' && renderInstructionsTab()}
              {activeTab === 'personality' && renderPersonalityTab()}
              {activeTab === 'greeting' && renderGreetingTab()}
              {activeTab === 'business' && renderBusinessContextTab()}
              {activeTab === 'knowledge' && renderKnowledgeTab()}
              {activeTab === 'widget' && renderWidgetTab()}
              {activeTab === 'conversations' && renderConversationsTab()}
              {activeTab === 'rules' && renderConversationRulesTab()}
              {activeTab === 'handoff' && renderHumanHandoffTab()}
              {activeTab === 'analytics' && renderAnalyticsTab()}
              {activeTab === 'test' && renderTestTab()}
            </div>
          </Tabs>
      </div>
    );
  };

  // =======================================================================
  // Main Render
  // =======================================================================

  return (
    <div className="flex-1 min-h-0 overflow-y-auto">
      <div className="max-w-6xl mx-auto p-4 sm:p-6 pb-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={viewMode}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15 }}
          >
            {viewMode === 'list' ? renderListMode() : renderDetailMode()}
          </motion.div>
        </AnimatePresence>
      </div>
      {renderCreateDialog()}
    </div>
  );
}


